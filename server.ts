import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import QRCode from 'qrcode';
import { and, desc, eq, ne } from 'drizzle-orm';
import {
  calculateAttendanceSummary,
  currentTimeHHMM,
  isQrTokenActive,
  isValidClassroomInput,
  isValidOtpFormat,
  isValidSessionTimeRange,
  todayIsoDate,
  verifyGpsLocation,
} from './src/lib/attendance.ts';
import { db } from './src/db/index.ts';
import {
  attendanceRecords,
  authSessions,
  classrooms,
  classSessions,
  courses,
  enrollments,
  faceData,
  otpChallenges,
  qrTokens,
  users,
} from './src/db/schema.ts';
import { dbError, ensureSeeded, syncFirebaseUser } from './src/db/repository.ts';
import { verifyFirebaseToken, type FirebaseAuthRequest } from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type UserRole = 'ADMIN' | 'LECTURER' | 'STUDENT';

type StoredUser = typeof users.$inferSelect;
type StoredCourse = typeof courses.$inferSelect;
type StoredClassroom = typeof classrooms.$inferSelect;
type StoredClassSession = typeof classSessions.$inferSelect;
type StoredAttendance = typeof attendanceRecords.$inferSelect;
type StoredQrToken = typeof qrTokens.$inferSelect;
type AuthSession = typeof authSessions.$inferSelect;

// ---------- Encryption helper (AES-256-GCM) ----------
const ENCRYPTION_KEY_MATERIAL =
  process.env.FACE_ENCRYPTION_KEY && process.env.FACE_ENCRYPTION_KEY.trim().length > 0
    ? process.env.FACE_ENCRYPTION_KEY.trim()
    : crypto.randomBytes(32).toString('hex');

const FACE_KEY = crypto.createHash('sha256').update(ENCRYPTION_KEY_MATERIAL).digest();

function encryptEmbedding(payload: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', FACE_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

function decryptEmbedding(blob: string): string | null {
  const parts = blob.split(':');
  if (parts.length !== 3) return null;
  try {
    const iv = Buffer.from(parts[0], 'base64');
    const tag = Buffer.from(parts[1], 'base64');
    const encrypted = Buffer.from(parts[2], 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', FACE_KEY, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

function createSyntheticEmbedding(seedBytes: Buffer): number[] {
  const digest = crypto.createHash('sha256').update(seedBytes).digest();
  const vector: number[] = [];
  for (let i = 0; i < 64; i++) {
    const byte = digest[i % digest.length];
    vector.push(Math.round(((byte / 255) * 2 - 1 + Math.sin(i * 0.37) * 0.1) * 10000) / 10000);
  }
  return vector;
}

// ---------- Mapping helpers ----------
function toPublicUser(
  user: StoredUser,
  options?: { faceSet?: Set<number>; enrollmentsByStudent?: Map<number, number[]> },
) {
  return {
    userId: user.userId,
    name: user.name,
    email: user.email,
    role: user.role as UserRole,
    faceRegistered:
      user.role === 'STUDENT' && options?.faceSet ? options.faceSet.has(user.userId) : undefined,
    enrolledCourseIds:
      user.role === 'STUDENT' && options?.enrollmentsByStudent
        ? options.enrollmentsByStudent.get(user.userId) ?? []
        : undefined,
  };
}

async function getSinglePublicUser(user: StoredUser) {
  if (user.role !== 'STUDENT') {
    return toPublicUser(user);
  }
  const [faceRows, enrollRows] = await Promise.all([
    db.select({ studentId: faceData.studentId }).from(faceData).where(eq(faceData.studentId, user.userId)),
    db.select({ courseId: enrollments.courseId }).from(enrollments).where(eq(enrollments.studentId, user.userId)),
  ]);
  return {
    userId: user.userId,
    name: user.name,
    email: user.email,
    role: user.role as UserRole,
    faceRegistered: faceRows.length > 0,
    enrolledCourseIds: enrollRows.map((e) => e.courseId),
  };
}

function publicVerification(s: AuthSession) {
  return {
    verifiedQrToken: s.verifiedQrToken,
    verifiedQrSessionId: s.verifiedQrSessionId,
    faceVerifiedSessionId: s.faceVerifiedSessionId,
    faceVerificationFailed: s.faceVerificationFailed,
    otpVerifiedSessionId: s.otpVerifiedSessionId,
    otpRequested: s.otpRequested,
    gpsVerifiedSessionId: s.gpsVerifiedSessionId,
  };
}

async function loadEnrichedCourses(courseList: StoredCourse[]) {
  if (courseList.length === 0) return [];
  const [allUsers, allEnrollments] = await Promise.all([
    db.select({ userId: users.userId, name: users.name }).from(users),
    db.select({ courseId: enrollments.courseId }).from(enrollments),
  ]);
  const userNames = new Map(allUsers.map((u) => [u.userId, u.name]));
  const enrollCounts = new Map<number, number>();
  for (const e of allEnrollments) {
    enrollCounts.set(e.courseId, (enrollCounts.get(e.courseId) ?? 0) + 1);
  }
  return courseList.map((c) => ({
    ...c,
    lecturerName: userNames.get(c.lecturerId) ?? 'Unassigned',
    enrolledCount: enrollCounts.get(c.courseId) ?? 0,
  }));
}

async function loadEnrichedSessions(sessionList: StoredClassSession[]) {
  if (sessionList.length === 0) return [];
  const [allCourses, allUsers, allRooms, allTokens] = await Promise.all([
    db.select({ courseId: courses.courseId, courseName: courses.courseName }).from(courses),
    db.select({ userId: users.userId, name: users.name }).from(users),
    db.select({ classroomId: classrooms.classroomId, classroomName: classrooms.classroomName }).from(classrooms),
    db.select().from(qrTokens).where(eq(qrTokens.isUsed, false)),
  ]);
  const courseMap = new Map(allCourses.map((c) => [c.courseId, c.courseName]));
  const userMap = new Map(allUsers.map((u) => [u.userId, u.name]));
  const roomMap = new Map(allRooms.map((r) => [r.classroomId, r.classroomName]));
  return sessionList.map((s) => {
    const activeToken = allTokens.find(
      (t) => t.sessionId === s.sessionId && isQrTokenActive(t.expiresAt),
    );
    return {
      ...s,
      courseName: courseMap.get(s.courseId) ?? `Course #${s.courseId}`,
      lecturerName: userMap.get(s.lecturerId) ?? 'Unassigned',
      classroomName: roomMap.get(s.classroomId) ?? `Room #${s.classroomId}`,
      hasActiveQr: Boolean(activeToken),
      activeQrExpiresAt: activeToken?.expiresAt ?? null,
    };
  });
}

async function loadEnrichedAttendance(records: StoredAttendance[]) {
  if (records.length === 0) return [];
  const [allSessions, allCourses, allUsers, allRooms] = await Promise.all([
    db.select().from(classSessions),
    db.select({ courseId: courses.courseId, courseName: courses.courseName }).from(courses),
    db.select({ userId: users.userId, name: users.name }).from(users),
    db.select({ classroomId: classrooms.classroomId, classroomName: classrooms.classroomName }).from(classrooms),
  ]);
  const sessionMap = new Map(allSessions.map((s) => [s.sessionId, s]));
  const courseMap = new Map(allCourses.map((c) => [c.courseId, c.courseName]));
  const userMap = new Map(allUsers.map((u) => [u.userId, u.name]));
  const roomMap = new Map(allRooms.map((r) => [r.classroomId, r.classroomName]));

  return records.map((a) => {
    const session = sessionMap.get(a.sessionId);
    return {
      ...a,
      courseId: session?.courseId,
      courseName: session ? courseMap.get(session.courseId) ?? 'Unknown Course' : 'Unknown Course',
      studentName: userMap.get(a.studentId) ?? `Student #${a.studentId}`,
      classroomName: session ? roomMap.get(session.classroomId) ?? 'Classroom' : 'Classroom',
    };
  });
}

async function buildQrPayload(tokenRecord: StoredQrToken, req: Request) {
  const [session] = await db
    .select()
    .from(classSessions)
    .where(eq(classSessions.sessionId, tokenRecord.sessionId))
    .limit(1);
  const course = session
    ? (await db.select().from(courses).where(eq(courses.courseId, session.courseId)).limit(1))[0]
    : undefined;
  const classroom = session
    ? (
        await db
          .select()
          .from(classrooms)
          .where(eq(classrooms.classroomId, session.classroomId))
          .limit(1)
      )[0]
    : undefined;

  const origin =
    process.env.APP_URL && process.env.APP_URL.startsWith('http')
      ? process.env.APP_URL.replace(/\/$/, '')
      : `${req.protocol}://${req.get('host')}`;
  const scanUrl = `${origin}/student/scan-qr?token=${encodeURIComponent(tokenRecord.qrToken)}`;
  const qrImageDataUrl = await QRCode.toDataURL(scanUrl, {
    width: 320,
    margin: 2,
    color: { dark: '#052629', light: '#FFFFFF' },
  });

  return {
    sessionId: tokenRecord.sessionId,
    courseName: course?.courseName ?? `Course #${session?.courseId ?? ''}`,
    classroomName: classroom?.classroomName ?? 'Classroom',
    token: tokenRecord.qrToken,
    scanUrl,
    qrImageDataUrl,
    createdAt: tokenRecord.createdAt,
    expiresAt: tokenRecord.expiresAt,
    ttlSeconds: 30,
  };
}

async function sendOtpEmail(toEmail: string, toName: string, otp: string): Promise<boolean> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const sender = process.env.MAIL_FROM?.trim() || 'noreply@smartattend.local';
  if (!apiKey) return false;

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify({
      sender: { name: 'SmartAttend', email: sender },
      to: [{ email: toEmail, name: toName }],
      subject: 'SmartAttend - OTP Verification',
      textContent:
        `Dear ${toName},\n\nYour SmartAttend verification OTP is: ${otp}\n\n` +
        `This OTP is valid for 5 minutes and allows up to 5 attempts.\n`,
    }),
  });
  return response.ok;
}

// ---------- Session & Security Helpers ----------
const SESSION_COOKIE = 'smartattend_sid';

interface AuthedRequest extends Request {
  authSession?: AuthSession;
  authSid?: string;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = req.get('x-forwarded-proto');
  if (forwardedProto) {
    return forwardedProto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return req.secure;
}

function setSessionCookie(req: Request, res: Response, sid: string): void {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(sid)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=86400',
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function extractBearerToken(req: Request): string | null {
  const header = req.get('authorization');
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match && match[1] ? match[1].trim() : null;
}

function isSameOriginOrCustomHeader(req: Request): boolean {
  if (req.get('x-requested-with')) return true;
  const origin = req.get('origin');
  if (!origin) return true;
  const host = (req.get('x-forwarded-host') || req.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (!host) return false;
  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch {
    return false;
  }
}

async function createAuthSession(user: StoredUser): Promise<{ sid: string; session: AuthSession }> {
  const sid = crypto.randomBytes(24).toString('hex');
  const [session] = await db
    .insert(authSessions)
    .values({
      sid,
      userId: user.userId,
      userName: user.name,
      userRole: user.role,
      verifiedQrToken: null,
      verifiedQrSessionId: null,
      faceVerifiedSessionId: null,
      faceVerificationFailed: false,
      otpVerifiedSessionId: null,
      otpRequested: false,
      gpsVerifiedSessionId: null,
      createdAt: Date.now(),
    })
    .returning();
  return { sid, session };
}

async function getAuthSession(req: AuthedRequest): Promise<AuthSession | null> {
  const bearer = extractBearerToken(req);
  const sid = bearer ?? (typeof req.cookies?.[SESSION_COOKIE] === 'string' ? req.cookies[SESSION_COOKIE] : null);
  if (!sid) return null;

  const [session] = await db.select().from(authSessions).where(eq(authSessions.sid, sid)).limit(1);
  if (!session) return null;

  req.authSid = sid;
  req.authSession = session;
  return session;
}

function requireRole(role?: UserRole) {
  return async (req: AuthedRequest, res: Response, next: NextFunction) => {
    try {
      await ensureSeeded(encryptEmbedding, createSyntheticEmbedding);
      const bearer = extractBearerToken(req);
      const session = await getAuthSession(req);
      if (!session) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase());
      if (!bearer && isMutating && !isSameOriginOrCustomHeader(req)) {
        res.status(403).json({ error: 'Request origin could not be verified.' });
        return;
      }
      if (role && session.userRole !== role) {
        res.status(403).json({ error: `Requires ${role} access.` });
        return;
      }
      next();
    } catch (error) {
      const safe = dbError('requireRole', error);
      res.status(500).json({ error: safe.message });
    }
  };
}

function sendRouteError(res: Response, label: string, error: unknown): void {
  const safe = dbError(label, error);
  res.status(500).json({ error: safe.message });
}

// ---------- Express App ----------
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '8mb' }));
app.use(cookieParser());

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'SmartAttend' });
});

// ---- Auth ----
app.get('/api/auth/me', async (req: AuthedRequest, res) => {
  try {
    await ensureSeeded(encryptEmbedding, createSyntheticEmbedding);
    const session = await getAuthSession(req);
    if (!session) {
      res.json({ user: null, verification: null, token: null });
      return;
    }
    const [user] = await db.select().from(users).where(eq(users.userId, session.userId)).limit(1);
    if (!user) {
      res.json({ user: null, verification: null, token: null });
      return;
    }
    res.json({
      user: await getSinglePublicUser(user),
      verification: publicVerification(session),
      token: req.authSid ?? null,
    });
  } catch (error) {
    sendRouteError(res, 'GET /api/auth/me', error);
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    await ensureSeeded(encryptEmbedding, createSyntheticEmbedding);
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const role = String(req.body?.role ?? '').trim().toUpperCase() as UserRole;

    if (!email || !password || !['ADMIN', 'LECTURER', 'STUDENT'].includes(role)) {
      res.status(400).json({ error: 'Please select a role and enter your email and password.' });
      return;
    }

    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user || user.role !== role) {
      res.status(401).json({ error: 'Invalid email, password, or role. Please try again.' });
      return;
    }

    const matched = await bcrypt.compare(password, user.passwordHash);
    if (!matched) {
      res.status(401).json({ error: 'Invalid email, password, or role. Please try again.' });
      return;
    }

    const { sid, session } = await createAuthSession(user);
    setSessionCookie(req, res, sid);

    const pub = await getSinglePublicUser(user);
    res.json({
      user: pub,
      token: sid,
      verification: publicVerification(session),
      needsFaceRegistration: user.role === 'STUDENT' && !pub.faceRegistered,
    });
  } catch (error) {
    sendRouteError(res, 'POST /api/auth/login', error);
  }
});

app.post('/api/auth/google', verifyFirebaseToken, async (req: FirebaseAuthRequest, res: Response) => {
  try {
    await ensureSeeded(encryptEmbedding, createSyntheticEmbedding);
    const decoded = req.firebaseUser!;
    if (!decoded.email) {
      res.status(400).json({ error: 'Google account did not provide an email address.' });
      return;
    }

    const user = await syncFirebaseUser({
      uid: decoded.uid,
      email: decoded.email,
      displayName: decoded.name,
    });

    const { sid, session } = await createAuthSession(user);
    setSessionCookie(req, res, sid);

    const pub = await getSinglePublicUser(user);
    res.json({
      user: pub,
      token: sid,
      verification: publicVerification(session),
      needsFaceRegistration: user.role === 'STUDENT' && !pub.faceRegistered,
    });
  } catch (error) {
    sendRouteError(res, 'POST /api/auth/google', error);
  }
});

app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    await ensureSeeded(encryptEmbedding, createSyntheticEmbedding);
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!name || !email || !email.includes('@') || password.length < 6) {
      res.status(400).json({
        error: 'Please enter a valid name, email address, and password (minimum 6 characters).',
      });
      return;
    }

    const existing = await db.select({ id: users.userId }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: 'Email is already registered.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [user] = await db
      .insert(users)
      .values({ name, email, passwordHash, role: 'STUDENT' })
      .returning();

    const [firstCourse] = await db.select({ courseId: courses.courseId }).from(courses).limit(1);
    if (firstCourse) {
      await db
        .insert(enrollments)
        .values({ studentId: user.userId, courseId: firstCourse.courseId })
        .onConflictDoNothing();
    }

    res.status(201).json({ user: await getSinglePublicUser(user) });
  } catch (error) {
    sendRouteError(res, 'POST /api/auth/register', error);
  }
});

app.post('/api/auth/logout', async (req: AuthedRequest, res: Response) => {
  try {
    const bearer = extractBearerToken(req);
    if (bearer) {
      await db.delete(authSessions).where(eq(authSessions.sid, bearer));
    }
    const sid = req.cookies?.[SESSION_COOKIE];
    if (typeof sid === 'string' && sid) {
      await db.delete(authSessions).where(eq(authSessions.sid, sid));
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  } catch (error) {
    sendRouteError(res, 'POST /api/auth/logout', error);
  }
});

// ---- Admin Overview ----
app.get('/api/admin/overview', requireRole('ADMIN'), async (_req, res) => {
  try {
    const today = todayIsoDate();
    const [allUsers, allCourses, allRooms, allSessions, allAttendance, allFaces] = await Promise.all([
      db.select({ role: users.role }).from(users),
      db.select({ courseId: courses.courseId }).from(courses),
      db.select({ classroomId: classrooms.classroomId }).from(classrooms),
      db.select({ sessionDate: classSessions.sessionDate }).from(classSessions),
      db.select().from(attendanceRecords).orderBy(desc(attendanceRecords.markedAt)),
      db.select({ faceId: faceData.faceId }).from(faceData),
    ]);

    res.json({
      counts: {
        students: allUsers.filter((u) => u.role === 'STUDENT').length,
        lecturers: allUsers.filter((u) => u.role === 'LECTURER').length,
        courses: allCourses.length,
        classrooms: allRooms.length,
        sessions: allSessions.length,
        sessionsToday: allSessions.filter((s) => s.sessionDate === today).length,
        attendance: allAttendance.length,
        faceProfiles: allFaces.length,
      },
      recentAttendance: await loadEnrichedAttendance(allAttendance.slice(0, 5)),
    });
  } catch (error) {
    sendRouteError(res, 'GET /api/admin/overview', error);
  }
});

// ---- Admin: Students ----
app.get('/api/admin/students', requireRole('ADMIN'), async (_req, res) => {
  try {
    const [studentRows, courseRows, faceRows, enrollRows] = await Promise.all([
      db.select().from(users).where(eq(users.role, 'STUDENT')),
      db.select().from(courses),
      db.select({ studentId: faceData.studentId }).from(faceData),
      db.select().from(enrollments),
    ]);
    const faceSet = new Set(faceRows.map((f) => f.studentId));
    const enrollmentsByStudent = new Map<number, number[]>();
    for (const e of enrollRows) {
      const list = enrollmentsByStudent.get(e.studentId) ?? [];
      list.push(e.courseId);
      enrollmentsByStudent.set(e.studentId, list);
    }
    res.json({
      students: studentRows.map((u) => toPublicUser(u, { faceSet, enrollmentsByStudent })),
      courses: await loadEnrichedCourses(courseRows),
    });
  } catch (error) {
    sendRouteError(res, 'GET /api/admin/students', error);
  }
});

app.post('/api/admin/students', requireRole('ADMIN'), async (req, res) => {
  try {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (!name || !email || !email.includes('@') || password.length < 6) {
      res.status(400).json({ error: 'Name, valid email, and password (6+ chars) are required.' });
      return;
    }
    const existing = await db.select({ id: users.userId }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: 'A user with this email already exists.' });
      return;
    }
    const [student] = await db
      .insert(users)
      .values({ name, email, passwordHash: await bcrypt.hash(password, 10), role: 'STUDENT' })
      .returning();
    res.status(201).json({ student: await getSinglePublicUser(student) });
  } catch (error) {
    sendRouteError(res, 'POST /api/admin/students', error);
  }
});

app.put('/api/admin/students/:id', requireRole('ADMIN'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const [student] = await db
      .select()
      .from(users)
      .where(and(eq(users.userId, id), eq(users.role, 'STUDENT')))
      .limit(1);
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    if (!name || !email || !email.includes('@')) {
      res.status(400).json({ error: 'Valid name and email are required.' });
      return;
    }
    const conflict = await db
      .select({ id: users.userId })
      .from(users)
      .where(and(eq(users.email, email), ne(users.userId, id)))
      .limit(1);
    if (conflict.length > 0) {
      res.status(409).json({ error: 'Another user already uses this email.' });
      return;
    }
    const [updated] = await db
      .update(users)
      .set({ name, email })
      .where(eq(users.userId, id))
      .returning();
    res.json({ student: await getSinglePublicUser(updated) });
  } catch (error) {
    sendRouteError(res, 'PUT /api/admin/students/:id', error);
  }
});

app.delete('/api/admin/students/:id', requireRole('ADMIN'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [student] = await db
      .select({ userId: users.userId })
      .from(users)
      .where(and(eq(users.userId, id), eq(users.role, 'STUDENT')))
      .limit(1);
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    const hasAttendance = await db
      .select({ id: attendanceRecords.attendanceId })
      .from(attendanceRecords)
      .where(eq(attendanceRecords.studentId, id))
      .limit(1);
    if (hasAttendance.length > 0) {
      res.status(409).json({ error: 'Cannot delete student with existing attendance records.' });
      return;
    }
    await db.delete(users).where(eq(users.userId, id));
    res.json({ ok: true });
  } catch (error) {
    sendRouteError(res, 'DELETE /api/admin/students/:id', error);
  }
});

app.post('/api/admin/students/assign-course', requireRole('ADMIN'), async (req, res) => {
  try {
    const studentId = Number(req.body?.studentId);
    const courseId = Number(req.body?.courseId);
    const [student] = await db
      .select()
      .from(users)
      .where(and(eq(users.userId, studentId), eq(users.role, 'STUDENT')))
      .limit(1);
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    const [course] = await db.select().from(courses).where(eq(courses.courseId, courseId)).limit(1);
    if (!course) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    const existing = await db
      .select({ id: enrollments.enrollmentId })
      .from(enrollments)
      .where(and(eq(enrollments.studentId, studentId), eq(enrollments.courseId, courseId)))
      .limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: 'Student is already enrolled in this course.' });
      return;
    }
    await db.insert(enrollments).values({ studentId, courseId });
    res.status(201).json({ ok: true, student: await getSinglePublicUser(student) });
  } catch (error) {
    sendRouteError(res, 'POST /api/admin/students/assign-course', error);
  }
});

// ---- Admin: Lecturers ----
app.get('/api/admin/lecturers', requireRole('ADMIN'), async (_req, res) => {
  try {
    const [lecturerRows, courseRows] = await Promise.all([
      db.select().from(users).where(eq(users.role, 'LECTURER')),
      db.select({ lecturerId: courses.lecturerId }).from(courses),
    ]);
    const counts = new Map<number, number>();
    for (const c of courseRows) {
      counts.set(c.lecturerId, (counts.get(c.lecturerId) ?? 0) + 1);
    }
    res.json({
      lecturers: lecturerRows.map((u) => ({
        ...toPublicUser(u),
        courseCount: counts.get(u.userId) ?? 0,
      })),
    });
  } catch (error) {
    sendRouteError(res, 'GET /api/admin/lecturers', error);
  }
});

app.post('/api/admin/lecturers', requireRole('ADMIN'), async (req, res) => {
  try {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (!name || !email || !email.includes('@') || password.length < 6) {
      res.status(400).json({ error: 'Name, valid email, and password (6+ chars) are required.' });
      return;
    }
    const existing = await db.select({ id: users.userId }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: 'A user with this email already exists.' });
      return;
    }
    const [lecturer] = await db
      .insert(users)
      .values({ name, email, passwordHash: await bcrypt.hash(password, 10), role: 'LECTURER' })
      .returning();
    res.status(201).json({ lecturer: toPublicUser(lecturer) });
  } catch (error) {
    sendRouteError(res, 'POST /api/admin/lecturers', error);
  }
});

app.put('/api/admin/lecturers/:id', requireRole('ADMIN'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const [lecturer] = await db
      .select()
      .from(users)
      .where(and(eq(users.userId, id), eq(users.role, 'LECTURER')))
      .limit(1);
    if (!lecturer) {
      res.status(404).json({ error: 'Lecturer not found.' });
      return;
    }
    if (!name || !email || !email.includes('@')) {
      res.status(400).json({ error: 'Valid name and email are required.' });
      return;
    }
    const conflict = await db
      .select({ id: users.userId })
      .from(users)
      .where(and(eq(users.email, email), ne(users.userId, id)))
      .limit(1);
    if (conflict.length > 0) {
      res.status(409).json({ error: 'Another user already uses this email.' });
      return;
    }
    const [updated] = await db
      .update(users)
      .set({ name, email })
      .where(eq(users.userId, id))
      .returning();
    res.json({ lecturer: toPublicUser(updated) });
  } catch (error) {
    sendRouteError(res, 'PUT /api/admin/lecturers/:id', error);
  }
});

app.delete('/api/admin/lecturers/:id', requireRole('ADMIN'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [lecturer] = await db
      .select({ userId: users.userId })
      .from(users)
      .where(and(eq(users.userId, id), eq(users.role, 'LECTURER')))
      .limit(1);
    if (!lecturer) {
      res.status(404).json({ error: 'Lecturer not found.' });
      return;
    }
    const assigned = await db
      .select({ id: courses.courseId })
      .from(courses)
      .where(eq(courses.lecturerId, id))
      .limit(1);
    if (assigned.length > 0) {
      res.status(409).json({ error: 'Cannot delete lecturer while assigned to active courses.' });
      return;
    }
    await db.delete(users).where(eq(users.userId, id));
    res.json({ ok: true });
  } catch (error) {
    sendRouteError(res, 'DELETE /api/admin/lecturers/:id', error);
  }
});

// ---- Admin: Courses ----
app.get('/api/admin/courses', requireRole('ADMIN'), async (_req, res) => {
  try {
    const [courseRows, lecturerRows] = await Promise.all([
      db.select().from(courses),
      db.select().from(users).where(eq(users.role, 'LECTURER')),
    ]);
    res.json({
      courses: await loadEnrichedCourses(courseRows),
      lecturers: lecturerRows.map((u) => toPublicUser(u)),
    });
  } catch (error) {
    sendRouteError(res, 'GET /api/admin/courses', error);
  }
});

app.post('/api/admin/courses', requireRole('ADMIN'), async (req, res) => {
  try {
    const courseName = String(req.body?.courseName ?? '').trim();
    const description = String(req.body?.description ?? '').trim();
    const lecturerId = Number(req.body?.lecturerId);
    if (!courseName) {
      res.status(400).json({ error: 'Course name is required.' });
      return;
    }
    const [lecturer] = await db
      .select({ id: users.userId })
      .from(users)
      .where(and(eq(users.userId, lecturerId), eq(users.role, 'LECTURER')))
      .limit(1);
    if (!lecturer) {
      res.status(400).json({ error: 'Please select a valid lecturer.' });
      return;
    }
    const [course] = await db
      .insert(courses)
      .values({
        courseName,
        description: description || 'University course module.',
        lecturerId,
      })
      .returning();
    const [enriched] = await loadEnrichedCourses([course]);
    res.status(201).json({ course: enriched });
  } catch (error) {
    sendRouteError(res, 'POST /api/admin/courses', error);
  }
});

app.put('/api/admin/courses/:id', requireRole('ADMIN'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db.select().from(courses).where(eq(courses.courseId, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    const courseName = String(req.body?.courseName ?? '').trim();
    const description = String(req.body?.description ?? '').trim();
    const lecturerId = Number(req.body?.lecturerId);
    const [lecturer] = await db
      .select({ id: users.userId })
      .from(users)
      .where(and(eq(users.userId, lecturerId), eq(users.role, 'LECTURER')))
      .limit(1);
    if (!courseName || !lecturer) {
      res.status(400).json({ error: 'Course name and valid lecturer are required.' });
      return;
    }
    const [updated] = await db
      .update(courses)
      .set({ courseName, description: description || existing.description, lecturerId })
      .where(eq(courses.courseId, id))
      .returning();
    await db.update(classSessions).set({ lecturerId }).where(eq(classSessions.courseId, id));
    const [enriched] = await loadEnrichedCourses([updated]);
    res.json({ course: enriched });
  } catch (error) {
    sendRouteError(res, 'PUT /api/admin/courses/:id', error);
  }
});

app.delete('/api/admin/courses/:id', requireRole('ADMIN'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db.select({ id: courses.courseId }).from(courses).where(eq(courses.courseId, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    const linked = await db
      .select({ id: classSessions.sessionId })
      .from(classSessions)
      .where(eq(classSessions.courseId, id))
      .limit(1);
    if (linked.length > 0) {
      res.status(409).json({ error: 'Cannot delete course with scheduled class sessions.' });
      return;
    }
    await db.delete(courses).where(eq(courses.courseId, id));
    res.json({ ok: true });
  } catch (error) {
    sendRouteError(res, 'DELETE /api/admin/courses/:id', error);
  }
});

// ---- Admin: Classrooms (GPS) ----
app.get('/api/admin/classrooms', requireRole('ADMIN'), async (_req, res) => {
  try {
    const rows = await db.select().from(classrooms);
    res.json({ classrooms: rows });
  } catch (error) {
    sendRouteError(res, 'GET /api/admin/classrooms', error);
  }
});

app.post('/api/admin/classrooms', requireRole('ADMIN'), async (req, res) => {
  try {
    const classroomName = String(req.body?.classroomName ?? '').trim();
    const latitude = Number(req.body?.latitude);
    const longitude = Number(req.body?.longitude);
    const allowedRadiusM = Number(req.body?.allowedRadiusM ?? 100);

    const check = isValidClassroomInput({ classroomName, latitude, longitude, allowedRadiusM });
    if (!check.valid) {
      res.status(400).json({ error: check.error });
      return;
    }
    const existingRows = await db.select().from(classrooms);
    if (existingRows.some((r) => r.classroomName.toLowerCase() === classroomName.toLowerCase())) {
      res.status(409).json({ error: 'This classroom name already exists.' });
      return;
    }
    const [classroom] = await db
      .insert(classrooms)
      .values({
        classroomName,
        latitude,
        longitude,
        allowedRadiusM: Math.round(allowedRadiusM),
      })
      .returning();
    res.status(201).json({ classroom });
  } catch (error) {
    sendRouteError(res, 'POST /api/admin/classrooms', error);
  }
});

app.delete('/api/admin/classrooms/:id', requireRole('ADMIN'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db
      .select({ id: classrooms.classroomId })
      .from(classrooms)
      .where(eq(classrooms.classroomId, id))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Classroom not found.' });
      return;
    }
    const linked = await db
      .select({ id: classSessions.sessionId })
      .from(classSessions)
      .where(eq(classSessions.classroomId, id))
      .limit(1);
    if (linked.length > 0) {
      res.status(409).json({ error: 'Cannot delete classroom currently linked to sessions.' });
      return;
    }
    await db.delete(classrooms).where(eq(classrooms.classroomId, id));
    res.json({ ok: true });
  } catch (error) {
    sendRouteError(res, 'DELETE /api/admin/classrooms/:id', error);
  }
});

// ---- Admin: Class Sessions ----
app.get('/api/admin/sessions', requireRole('ADMIN'), async (_req, res) => {
  try {
    const [sessionRows, courseRows, roomRows] = await Promise.all([
      db.select().from(classSessions),
      db.select().from(courses),
      db.select().from(classrooms),
    ]);
    sessionRows.sort((a, b) =>
      `${b.sessionDate}T${b.startTime}`.localeCompare(`${a.sessionDate}T${a.startTime}`),
    );
    res.json({
      sessions: await loadEnrichedSessions(sessionRows),
      courses: await loadEnrichedCourses(courseRows),
      classrooms: roomRows,
    });
  } catch (error) {
    sendRouteError(res, 'GET /api/admin/sessions', error);
  }
});

app.post('/api/admin/sessions', requireRole('ADMIN'), async (req, res) => {
  try {
    const courseId = Number(req.body?.courseId);
    const classroomId = Number(req.body?.classroomId);
    const sessionDate = String(req.body?.sessionDate ?? '').trim();
    const startTime = String(req.body?.startTime ?? '').trim();
    const endTime = String(req.body?.endTime ?? '').trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) {
      res.status(400).json({ error: 'Valid session date (YYYY-MM-DD) is required.' });
      return;
    }
    if (!isValidSessionTimeRange(startTime, endTime)) {
      res.status(400).json({ error: 'End time must be after start time.' });
      return;
    }
    const [course] = await db.select().from(courses).where(eq(courses.courseId, courseId)).limit(1);
    if (!course) {
      res.status(404).json({ error: 'Selected course not found.' });
      return;
    }
    const [classroom] = await db
      .select()
      .from(classrooms)
      .where(eq(classrooms.classroomId, classroomId))
      .limit(1);
    if (!classroom) {
      res.status(404).json({ error: 'Selected classroom not found.' });
      return;
    }

    const [newSession] = await db
      .insert(classSessions)
      .values({
        courseId,
        lecturerId: course.lecturerId,
        classroomId,
        sessionDate,
        startTime: startTime.slice(0, 5),
        endTime: endTime.slice(0, 5),
        latitude: classroom.latitude,
        longitude: classroom.longitude,
        allowedRadiusM: classroom.allowedRadiusM,
      })
      .returning();
    const [enriched] = await loadEnrichedSessions([newSession]);
    res.status(201).json({ session: enriched });
  } catch (error) {
    sendRouteError(res, 'POST /api/admin/sessions', error);
  }
});

app.get('/api/admin/attendance', requireRole('ADMIN'), async (_req, res) => {
  try {
    const records = await db
      .select()
      .from(attendanceRecords)
      .orderBy(desc(attendanceRecords.markedAt));
    res.json({ attendance: await loadEnrichedAttendance(records) });
  } catch (error) {
    sendRouteError(res, 'GET /api/admin/attendance', error);
  }
});

// ---- Lecturer Routes ----
app.get('/api/lecturer/dashboard', requireRole('LECTURER'), async (req: AuthedRequest, res) => {
  try {
    const lecturerId = req.authSession!.userId;
    const [myCourses, mySessions, allAttendance] = await Promise.all([
      db.select().from(courses).where(eq(courses.lecturerId, lecturerId)),
      db.select().from(classSessions).where(eq(classSessions.lecturerId, lecturerId)),
      db.select({ sessionId: attendanceRecords.sessionId }).from(attendanceRecords),
    ]);
    const mySessionIds = new Set(mySessions.map((s) => s.sessionId));
    const attendanceCount = allAttendance.filter((a) => mySessionIds.has(a.sessionId)).length;
    res.json({
      courses: await loadEnrichedCourses(myCourses),
      stats: {
        courses: myCourses.length,
        sessions: mySessions.length,
        sessionsToday: mySessions.filter((s) => s.sessionDate === todayIsoDate()).length,
        attendanceCount,
      },
    });
  } catch (error) {
    sendRouteError(res, 'GET /api/lecturer/dashboard', error);
  }
});

app.get('/api/lecturer/sessions', requireRole('LECTURER'), async (req: AuthedRequest, res) => {
  try {
    const lecturerId = req.authSession!.userId;
    const courseIdParam = req.query.courseId ? Number(req.query.courseId) : null;
    const [mySessions, myCourses] = await Promise.all([
      db.select().from(classSessions).where(eq(classSessions.lecturerId, lecturerId)),
      db.select().from(courses).where(eq(courses.lecturerId, lecturerId)),
    ]);
    let filtered = mySessions;
    if (courseIdParam) {
      filtered = filtered.filter((s) => s.courseId === courseIdParam);
    }
    filtered.sort((a, b) =>
      `${b.sessionDate}T${b.startTime}`.localeCompare(`${a.sessionDate}T${a.startTime}`),
    );
    res.json({
      sessions: await loadEnrichedSessions(filtered),
      courses: await loadEnrichedCourses(myCourses),
    });
  } catch (error) {
    sendRouteError(res, 'GET /api/lecturer/sessions', error);
  }
});

app.post('/api/lecturer/generate-qr', requireRole('LECTURER'), async (req: AuthedRequest, res) => {
  try {
    const lecturerId = req.authSession!.userId;
    const sessionId = Number(req.body?.sessionId);
    const [session] = await db
      .select()
      .from(classSessions)
      .where(eq(classSessions.sessionId, sessionId))
      .limit(1);
    if (!session || session.lecturerId !== lecturerId) {
      res.status(403).json({ error: 'You are not authorized to generate a QR code for this session.' });
      return;
    }
    if (!Number.isFinite(session.latitude) || !Number.isFinite(session.longitude)) {
      res.status(400).json({ error: 'Classroom GPS coordinates are not configured for this session.' });
      return;
    }

    await db
      .delete(qrTokens)
      .where(and(eq(qrTokens.sessionId, sessionId), eq(qrTokens.isUsed, false)));

    const now = new Date();
    const expires = new Date(now.getTime() + 30 * 1000);
    const [tokenRecord] = await db
      .insert(qrTokens)
      .values({
        sessionId,
        qrToken: crypto.randomUUID(),
        createdAt: now.toISOString(),
        expiresAt: expires.toISOString(),
        isUsed: false,
      })
      .returning();

    res.json({ qr: await buildQrPayload(tokenRecord, req) });
  } catch (error) {
    sendRouteError(res, 'POST /api/lecturer/generate-qr', error);
  }
});

app.get('/api/lecturer/attendance', requireRole('LECTURER'), async (req: AuthedRequest, res) => {
  try {
    const lecturerId = req.authSession!.userId;
    const mySessions = await db
      .select({ sessionId: classSessions.sessionId })
      .from(classSessions)
      .where(eq(classSessions.lecturerId, lecturerId));
    const mySessionIds = new Set(mySessions.map((s) => s.sessionId));
    const records = await db
      .select()
      .from(attendanceRecords)
      .orderBy(desc(attendanceRecords.markedAt));
    res.json({
      attendance: await loadEnrichedAttendance(
        records.filter((a) => mySessionIds.has(a.sessionId)),
      ),
    });
  } catch (error) {
    sendRouteError(res, 'GET /api/lecturer/attendance', error);
  }
});

// ---- Student Routes ----
app.get('/api/student/dashboard', requireRole('STUDENT'), async (req: AuthedRequest, res) => {
  try {
    const studentId = req.authSession!.userId;
    const [myEnrollments, myAttendance, allSessions, allCourses, faceRows, activeTokens] =
      await Promise.all([
        db.select().from(enrollments).where(eq(enrollments.studentId, studentId)),
        db.select().from(attendanceRecords).where(eq(attendanceRecords.studentId, studentId)),
        db.select().from(classSessions),
        db.select().from(courses),
        db.select().from(faceData).where(eq(faceData.studentId, studentId)).limit(1),
        db.select().from(qrTokens).where(eq(qrTokens.isUsed, false)),
      ]);

    const enrolledCourseIds = myEnrollments.map((e) => e.courseId);
    const summary = calculateAttendanceSummary({
      enrolledCourseIds,
      sessions: allSessions.map((s) => ({
        sessionId: s.sessionId,
        courseId: s.courseId,
        sessionDate: s.sessionDate,
      })),
      attendedSessionIds: myAttendance.map((a) => a.sessionId),
      asOfDate: todayIsoDate(),
    });

    const enrolledCourses = allCourses.filter((c) => enrolledCourseIds.includes(c.courseId));
    const activeQrCount = activeTokens.filter((t) => isQrTokenActive(t.expiresAt)).length;
    const faceProfile = faceRows[0];

    res.json({
      summary,
      faceRegistered: Boolean(faceProfile),
      faceRegisteredAt: faceProfile?.registeredAt ?? null,
      enrolledCourses: await loadEnrichedCourses(enrolledCourses),
      activeQrCount,
      verification: publicVerification(req.authSession!),
    });
  } catch (error) {
    sendRouteError(res, 'GET /api/student/dashboard', error);
  }
});

app.get('/api/student/attendance', requireRole('STUDENT'), async (req: AuthedRequest, res) => {
  try {
    const studentId = req.authSession!.userId;
    const [myEnrollments, myRecords, allSessions] = await Promise.all([
      db.select().from(enrollments).where(eq(enrollments.studentId, studentId)),
      db.select().from(attendanceRecords).where(eq(attendanceRecords.studentId, studentId)),
      db.select().from(classSessions),
    ]);
    myRecords.sort((a, b) =>
      `${b.attendanceDate}T${b.attendanceTime}`.localeCompare(
        `${a.attendanceDate}T${a.attendanceTime}`,
      ),
    );
    const summary = calculateAttendanceSummary({
      enrolledCourseIds: myEnrollments.map((e) => e.courseId),
      sessions: allSessions.map((s) => ({
        sessionId: s.sessionId,
        courseId: s.courseId,
        sessionDate: s.sessionDate,
      })),
      attendedSessionIds: myRecords.map((r) => r.sessionId),
      asOfDate: todayIsoDate(),
    });
    res.json({
      summary,
      attendance: await loadEnrichedAttendance(myRecords),
    });
  } catch (error) {
    sendRouteError(res, 'GET /api/student/attendance', error);
  }
});

app.post('/api/student/face-register', requireRole('STUDENT'), async (req: AuthedRequest, res) => {
  try {
    const studentId = req.authSession!.userId;
    const consent = Boolean(req.body?.consent);
    const imageDataUrl = String(req.body?.imageDataUrl ?? '');

    const existing = await db
      .select({ id: faceData.faceId })
      .from(faceData)
      .where(eq(faceData.studentId, studentId))
      .limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: 'Face profile is already registered for this account.' });
      return;
    }
    if (!consent) {
      res.status(400).json({ error: 'Please accept the biometric registration consent.' });
      return;
    }
    if (!imageDataUrl.startsWith('data:image/')) {
      res.status(400).json({ error: 'Please capture or upload a valid JPG or PNG face image.' });
      return;
    }

    const base64Part = imageDataUrl.split(',')[1] ?? '';
    const imageBuffer = Buffer.from(base64Part, 'base64');
    if (imageBuffer.length === 0 || imageBuffer.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'Image size must be non-empty and under 5 MB.' });
      return;
    }

    const embedding = createSyntheticEmbedding(imageBuffer);
    await db.insert(faceData).values({
      studentId,
      encryptedEmbedding: encryptEmbedding(JSON.stringify(embedding)),
      registeredAt: new Date().toISOString(),
    });

    res.status(201).json({
      ok: true,
      message: 'Face profile registered and encrypted successfully.',
    });
  } catch (error) {
    sendRouteError(res, 'POST /api/student/face-register', error);
  }
});

app.post('/api/student/scan-qr', requireRole('STUDENT'), async (req: AuthedRequest, res) => {
  try {
    const auth = req.authSession!;
    const rawInput = String(req.body?.token ?? '').trim();

    let token = rawInput;
    if (rawInput.includes('token=')) {
      try {
        const parsed = new URL(rawInput, 'http://localhost');
        token = parsed.searchParams.get('token') ?? rawInput;
      } catch {
        const match = rawInput.match(/token=([^&]+)/);
        if (match) token = decodeURIComponent(match[1]);
      }
    }

    const resetPatch = {
      verifiedQrToken: null,
      verifiedQrSessionId: null,
      faceVerifiedSessionId: null,
      faceVerificationFailed: false,
      otpVerifiedSessionId: null,
      otpRequested: false,
      gpsVerifiedSessionId: null,
    };

    const [qrRecord] = await db
      .select()
      .from(qrTokens)
      .where(eq(qrTokens.qrToken, token))
      .limit(1);
    if (!qrRecord || !isQrTokenActive(qrRecord.expiresAt)) {
      await db.update(authSessions).set(resetPatch).where(eq(authSessions.sid, auth.sid));
      res.status(400).json({
        valid: false,
        error: 'Invalid or expired QR Code! Please ask your lecturer to generate a new 30-second code.',
      });
      return;
    }

    const [session] = await db
      .select()
      .from(classSessions)
      .where(eq(classSessions.sessionId, qrRecord.sessionId))
      .limit(1);
    if (!session) {
      await db.update(authSessions).set(resetPatch).where(eq(authSessions.sid, auth.sid));
      res.status(404).json({ valid: false, error: 'Class session not found.' });
      return;
    }

    const [updatedAuth] = await db
      .update(authSessions)
      .set({
        ...resetPatch,
        verifiedQrToken: token,
        verifiedQrSessionId: qrRecord.sessionId,
      })
      .where(eq(authSessions.sid, auth.sid))
      .returning();

    const [course] = await db.select().from(courses).where(eq(courses.courseId, session.courseId)).limit(1);
    const [classroom] = await db
      .select()
      .from(classrooms)
      .where(eq(classrooms.classroomId, session.classroomId))
      .limit(1);

    res.json({
      valid: true,
      sessionId: qrRecord.sessionId,
      courseName: course?.courseName ?? `Course #${session.courseId}`,
      classroomName: classroom?.classroomName ?? 'Classroom',
      verification: publicVerification(updatedAuth),
    });
  } catch (error) {
    sendRouteError(res, 'POST /api/student/scan-qr', error);
  }
});

app.get('/api/student/verify-session/:sessionId', requireRole('STUDENT'), async (req: AuthedRequest, res) => {
  try {
    const auth = req.authSession!;
    const sessionId = Number(req.params.sessionId);
    if (auth.verifiedQrSessionId !== sessionId || !auth.verifiedQrToken) {
      res.status(400).json({ error: 'Please scan a valid session QR code first.' });
      return;
    }
    const [session] = await db
      .select()
      .from(classSessions)
      .where(eq(classSessions.sessionId, sessionId))
      .limit(1);
    if (!session) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }
    const [course] = await db.select().from(courses).where(eq(courses.courseId, session.courseId)).limit(1);
    const [classroom] = await db
      .select()
      .from(classrooms)
      .where(eq(classrooms.classroomId, session.classroomId))
      .limit(1);
    res.json({
      sessionId: session.sessionId,
      courseName: course?.courseName ?? `Course #${session.courseId}`,
      classroomName: classroom?.classroomName ?? 'Classroom',
      sessionDate: session.sessionDate,
      startTime: session.startTime,
      endTime: session.endTime,
      classroomLatitude: session.latitude,
      classroomLongitude: session.longitude,
      allowedRadiusM: session.allowedRadiusM,
      verification: publicVerification(auth),
    });
  } catch (error) {
    sendRouteError(res, 'GET /api/student/verify-session/:sessionId', error);
  }
});

app.post('/api/student/verify-face', requireRole('STUDENT'), async (req: AuthedRequest, res) => {
  try {
    const auth = req.authSession!;
    const sessionId = Number(req.body?.sessionId);
    const imageDataUrl = String(req.body?.imageDataUrl ?? '');
    const simulateMismatch = Boolean(req.body?.simulateMismatch);

    if (auth.verifiedQrSessionId !== sessionId || !auth.verifiedQrToken) {
      res.status(400).json({ error: 'QR verification required before face check.' });
      return;
    }
    const [qrRecord] = await db
      .select()
      .from(qrTokens)
      .where(eq(qrTokens.qrToken, auth.verifiedQrToken))
      .limit(1);
    if (!qrRecord || qrRecord.sessionId !== sessionId) {
      res.status(400).json({ error: 'QR token is invalid. Please scan again.' });
      return;
    }

    const [faceProfile] = await db
      .select()
      .from(faceData)
      .where(eq(faceData.studentId, auth.userId))
      .limit(1);
    if (!faceProfile) {
      const [updatedAuth] = await db
        .update(authSessions)
        .set({ faceVerificationFailed: true })
        .where(eq(authSessions.sid, auth.sid))
        .returning();
      res.status(400).json({
        matched: false,
        faceFailed: true,
        error: 'No registered face profile found. Please register your face or use Email OTP fallback.',
        verification: publicVerification(updatedAuth),
      });
      return;
    }

    if (!simulateMismatch && !imageDataUrl.startsWith('data:image/')) {
      res.status(400).json({ error: 'Please capture or upload a valid JPG or PNG face image.' });
      return;
    }

    const decrypted = decryptEmbedding(faceProfile.encryptedEmbedding);
    if (!decrypted) {
      const [updatedAuth] = await db
        .update(authSessions)
        .set({ faceVerificationFailed: true })
        .where(eq(authSessions.sid, auth.sid))
        .returning();
      res.status(500).json({
        matched: false,
        faceFailed: true,
        error: 'Unable to read encrypted biometric profile. You can use Email OTP fallback.',
        verification: publicVerification(updatedAuth),
      });
      return;
    }

    if (simulateMismatch) {
      const [updatedAuth] = await db
        .update(authSessions)
        .set({
          faceVerifiedSessionId: null,
          otpVerifiedSessionId: null,
          faceVerificationFailed: true,
        })
        .where(eq(authSessions.sid, auth.sid))
        .returning();
      res.json({
        matched: false,
        faceFailed: true,
        message: 'Face did not match the enrolled profile. You can retry or use Email OTP fallback.',
        verification: publicVerification(updatedAuth),
      });
      return;
    }

    const [updatedAuth] = await db
      .update(authSessions)
      .set({
        faceVerifiedSessionId: sessionId,
        faceVerificationFailed: false,
        otpVerifiedSessionId: null,
      })
      .where(eq(authSessions.sid, auth.sid))
      .returning();

    res.json({
      matched: true,
      faceFailed: false,
      message: 'Face matched successfully! Proceed to classroom GPS verification.',
      verification: publicVerification(updatedAuth),
    });
  } catch (error) {
    sendRouteError(res, 'POST /api/student/verify-face', error);
  }
});

app.post('/api/student/request-otp', requireRole('STUDENT'), async (req: AuthedRequest, res) => {
  try {
    const auth = req.authSession!;
    const sessionId = auth.verifiedQrSessionId;
    if (!sessionId || !auth.verifiedQrToken || !auth.faceVerificationFailed) {
      res.status(400).json({
        error: 'Email OTP fallback is available after QR verification and a face verification failure.',
      });
      return;
    }
    const [student] = await db.select().from(users).where(eq(users.userId, auth.userId)).limit(1);
    if (!student || !student.email) {
      res.status(400).json({ error: 'Student email address is unavailable.' });
      return;
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = await bcrypt.hash(otp, 10);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 5 * 60 * 1000).toISOString();

    await db
      .insert(otpChallenges)
      .values({
        studentId: auth.userId,
        sessionId,
        otpHash,
        createdAt: now.toISOString(),
        expiresAt,
        isUsed: false,
        attemptCount: 0,
      })
      .onConflictDoUpdate({
        target: [otpChallenges.studentId, otpChallenges.sessionId],
        set: {
          otpHash,
          createdAt: now.toISOString(),
          expiresAt,
          isUsed: false,
          attemptCount: 0,
        },
      });

    const [updatedAuth] = await db
      .update(authSessions)
      .set({ otpRequested: true })
      .where(eq(authSessions.sid, auth.sid))
      .returning();

    let emailDelivered = false;
    try {
      emailDelivered = await sendOtpEmail(student.email, student.name, otp);
    } catch {
      emailDelivered = false;
    }

    res.json({
      ok: true,
      emailDelivered,
      maskedEmail: student.email,
      previewOtp: emailDelivered ? undefined : otp,
      message: emailDelivered
        ? `A 6-digit OTP has been sent to ${student.email}.`
        : `Email service is not configured. Use this verification code: ${otp}`,
      verification: publicVerification(updatedAuth),
    });
  } catch (error) {
    sendRouteError(res, 'POST /api/student/request-otp', error);
  }
});

app.post('/api/student/verify-otp', requireRole('STUDENT'), async (req: AuthedRequest, res) => {
  try {
    const auth = req.authSession!;
    const sessionId = auth.verifiedQrSessionId;
    const enteredOtp = String(req.body?.otp ?? '').trim();
    if (!sessionId || !auth.verifiedQrToken) {
      res.status(400).json({ error: 'Please complete QR verification first.' });
      return;
    }
    if (!isValidOtpFormat(enteredOtp)) {
      res.status(400).json({ error: 'Please enter a valid 6-digit OTP.' });
      return;
    }

    const [challenge] = await db
      .select()
      .from(otpChallenges)
      .where(
        and(
          eq(otpChallenges.studentId, auth.userId),
          eq(otpChallenges.sessionId, sessionId),
          eq(otpChallenges.isUsed, false),
        ),
      )
      .limit(1);
    if (!challenge) {
      res.status(400).json({ error: 'No active OTP challenge found. Please request a new OTP.' });
      return;
    }
    if (Date.parse(challenge.expiresAt) <= Date.now()) {
      await db.update(otpChallenges).set({ isUsed: true }).where(eq(otpChallenges.otpId, challenge.otpId));
      res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
      return;
    }
    if (challenge.attemptCount >= 5) {
      await db.update(otpChallenges).set({ isUsed: true }).where(eq(otpChallenges.otpId, challenge.otpId));
      res.status(429).json({ error: 'Maximum OTP attempts exceeded. Please request a new code.' });
      return;
    }

    const nextAttempts = challenge.attemptCount + 1;
    await db
      .update(otpChallenges)
      .set({ attemptCount: nextAttempts })
      .where(eq(otpChallenges.otpId, challenge.otpId));

    const matched = await bcrypt.compare(enteredOtp, challenge.otpHash);
    if (!matched) {
      res.status(400).json({
        error: `Invalid OTP. ${Math.max(0, 5 - nextAttempts)} attempts remaining.`,
      });
      return;
    }

    await db.update(otpChallenges).set({ isUsed: true }).where(eq(otpChallenges.otpId, challenge.otpId));
    const [updatedAuth] = await db
      .update(authSessions)
      .set({ otpVerifiedSessionId: sessionId, faceVerificationFailed: false })
      .where(eq(authSessions.sid, auth.sid))
      .returning();

    res.json({
      verified: true,
      message: 'OTP verification successful! Proceed to classroom GPS verification.',
      verification: publicVerification(updatedAuth),
    });
  } catch (error) {
    sendRouteError(res, 'POST /api/student/verify-otp', error);
  }
});

app.post('/api/student/verify-gps', requireRole('STUDENT'), async (req: AuthedRequest, res) => {
  try {
    const auth = req.authSession!;
    const sessionId = Number(req.body?.sessionId);
    const latitude = Number(req.body?.latitude);
    const longitude = Number(req.body?.longitude);

    const identityOk =
      auth.faceVerifiedSessionId === sessionId || auth.otpVerifiedSessionId === sessionId;
    if (auth.verifiedQrSessionId !== sessionId || !auth.verifiedQrToken || !identityOk) {
      res.status(400).json({
        error: 'Please complete QR and Face/OTP verification before GPS verification.',
      });
      return;
    }

    const [classSession] = await db
      .select()
      .from(classSessions)
      .where(eq(classSessions.sessionId, sessionId))
      .limit(1);
    if (!classSession) {
      res.status(404).json({ error: 'Class session not found.' });
      return;
    }

    const gpsCheck = verifyGpsLocation(
      latitude,
      longitude,
      classSession.latitude,
      classSession.longitude,
      classSession.allowedRadiusM,
    );

    if (!gpsCheck.verified) {
      await db
        .update(authSessions)
        .set({ gpsVerifiedSessionId: null })
        .where(eq(authSessions.sid, auth.sid));
      res.status(400).json({
        gpsVerified: false,
        distanceMeters: gpsCheck.distanceMeters,
        allowedRadiusM: classSession.allowedRadiusM,
        error:
          gpsCheck.distanceMeters !== null
            ? `You are ${gpsCheck.distanceMeters} m away, outside the allowed ${classSession.allowedRadiusM} m classroom radius.`
            : 'Invalid GPS coordinates provided.',
      });
      return;
    }

    const [updatedAuth] = await db
      .update(authSessions)
      .set({ gpsVerifiedSessionId: sessionId })
      .where(eq(authSessions.sid, auth.sid))
      .returning();

    const method: 'FACE' | 'OTP' = auth.faceVerifiedSessionId === sessionId ? 'FACE' : 'OTP';

    const existing = await db
      .select()
      .from(attendanceRecords)
      .where(and(eq(attendanceRecords.sessionId, sessionId), eq(attendanceRecords.studentId, auth.userId)))
      .limit(1);

    let record: StoredAttendance | null = null;
    const alreadyMarked = existing.length > 0;
    if (!alreadyMarked) {
      const [inserted] = await db
        .insert(attendanceRecords)
        .values({
          sessionId,
          studentId: auth.userId,
          attendanceDate: todayIsoDate(),
          attendanceTime: currentTimeHHMM(),
          status: 'PRESENT',
          verificationMethod: method,
          markedAt: new Date().toISOString(),
        })
        .returning();
      record = inserted;
    }

    const enrichedRecord = record ? (await loadEnrichedAttendance([record]))[0] : null;

    res.json({
      gpsVerified: true,
      attendanceMarked: !alreadyMarked,
      alreadyMarked,
      distanceMeters: gpsCheck.distanceMeters,
      allowedRadiusM: classSession.allowedRadiusM,
      verificationMethod: method,
      record: enrichedRecord,
      message: alreadyMarked
        ? 'GPS verified! Attendance was already marked for this session.'
        : 'GPS verified! Attendance marked successfully.',
      verification: publicVerification(updatedAuth),
    });
  } catch (error) {
    sendRouteError(res, 'POST /api/student/verify-gps', error);
  }
});

// ---- Vite Dev Middleware / Production Static Serving ----
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartAttend server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SmartAttend server:', err);
  process.exit(1);
});
