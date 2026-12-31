import bcrypt from 'bcryptjs';
import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  attendanceRecords,
  classrooms,
  classSessions,
  courses,
  enrollments,
  faceData,
  users,
} from './schema.ts';
import { todayIsoDate } from '../lib/attendance.ts';

function wrapDbError(label: string, error: unknown): Error {
  console.error(`Database error (${label}):`, error);
  return new Error('Database query failed. Please try again later.', { cause: error });
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

let seedPromise: Promise<void> | null = null;
let seededDone = false;

export async function ensureSeeded(
  encryptEmbedding: (payload: string) => string,
  createSyntheticEmbedding: (seedBytes: Buffer) => number[],
): Promise<void> {
  if (seededDone) return;
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const [{ total }] = await db.select({ total: count() }).from(users);
        if (Number(total) > 0) {
          seededDone = true;
          return;
        }

        const hash = (pw: string) => bcrypt.hashSync(pw, 10);

        const insertedUsers = await db
          .insert(users)
          .values([
            { name: 'Admin', email: 'admin@gmail.com', passwordHash: hash('Admin123'), role: 'ADMIN' },
            { name: 'Lecturer', email: 'lecturer@gmail.com', passwordHash: hash('Lecturer123'), role: 'LECTURER' },
            { name: 'Student', email: 'student@gmail.com', passwordHash: hash('Student123'), role: 'STUDENT' },
            { name: 'Dr. Aravind Kumar', email: 'dr.kumar@university.edu', passwordHash: hash('Lecturer123'), role: 'LECTURER' },
            { name: 'Maya Patel', email: 'maya.patel@university.edu', passwordHash: hash('Student123'), role: 'STUDENT' },
            { name: 'Liam OConnor', email: 'liam.oconnor@university.edu', passwordHash: hash('Student123'), role: 'STUDENT' },
          ])
          .onConflictDoNothing()
          .returning();

        const allUsers = insertedUsers.length === 6 ? insertedUsers : await db.select().from(users);
        const byEmail = new Map(allUsers.map((u) => [u.email, u]));
        const lecturer1 = byEmail.get('lecturer@gmail.com')!;
        const lecturer2 = byEmail.get('dr.kumar@university.edu')!;
        const student1 = byEmail.get('student@gmail.com')!;
        const student2 = byEmail.get('maya.patel@university.edu')!;
        const student3 = byEmail.get('liam.oconnor@university.edu')!;

        const [lab1, hallA] = await db
          .insert(classrooms)
          .values([
            {
              classroomName: 'Lab 1 — Turing Wing',
              latitude: 12.9716,
              longitude: 77.5946,
              allowedRadiusM: 120,
            },
            {
              classroomName: 'Lecture Hall A',
              latitude: 12.9721,
              longitude: 77.5952,
              allowedRadiusM: 150,
            },
          ])
          .onConflictDoNothing()
          .returning();

        const allRooms = lab1 && hallA ? [lab1, hallA] : await db.select().from(classrooms);
        const room1 = allRooms[0];
        const room2 = allRooms[1] ?? allRooms[0];

        const [cs301, cs304, ai402] = await db
          .insert(courses)
          .values([
            {
              courseName: 'CS301 — Software Engineering',
              description:
                'Agile development, system architecture, testing strategies, and deployment pipelines.',
              lecturerId: lecturer1.userId,
            },
            {
              courseName: 'CS304 — Database Systems',
              description:
                'Relational modeling, SQL optimization, indexing, and transaction isolation.',
              lecturerId: lecturer1.userId,
            },
            {
              courseName: 'AI402 — Computer Vision',
              description:
                'Feature extraction, convolutional networks, and biometric recognition pipelines.',
              lecturerId: lecturer2.userId,
            },
          ])
          .returning();

        await db
          .insert(enrollments)
          .values([
            { studentId: student1.userId, courseId: cs301.courseId },
            { studentId: student1.userId, courseId: cs304.courseId },
            { studentId: student2.userId, courseId: cs301.courseId },
            { studentId: student2.userId, courseId: ai402.courseId },
            { studentId: student3.userId, courseId: cs304.courseId },
            { studentId: student3.userId, courseId: ai402.courseId },
          ])
          .onConflictDoNothing();

        await db
          .insert(faceData)
          .values([
            {
              studentId: student1.userId,
              encryptedEmbedding: encryptEmbedding(
                JSON.stringify(createSyntheticEmbedding(Buffer.from('seed-student-1-face'))),
              ),
              registeredAt: new Date(Date.now() - 86400000 * 14).toISOString(),
            },
            {
              studentId: student2.userId,
              encryptedEmbedding: encryptEmbedding(
                JSON.stringify(createSyntheticEmbedding(Buffer.from('seed-student-2-face'))),
              ),
              registeredAt: new Date(Date.now() - 86400000 * 10).toISOString(),
            },
          ])
          .onConflictDoNothing();

        const today = todayIsoDate();
        const [s1, s2, s3, _s4, s5] = await db
          .insert(classSessions)
          .values([
            {
              courseId: cs301.courseId,
              lecturerId: lecturer1.userId,
              classroomId: room1.classroomId,
              sessionDate: daysAgo(7),
              startTime: '09:00',
              endTime: '10:30',
              latitude: room1.latitude,
              longitude: room1.longitude,
              allowedRadiusM: room1.allowedRadiusM,
            },
            {
              courseId: cs304.courseId,
              lecturerId: lecturer1.userId,
              classroomId: room2.classroomId,
              sessionDate: daysAgo(4),
              startTime: '11:00',
              endTime: '12:30',
              latitude: room2.latitude,
              longitude: room2.longitude,
              allowedRadiusM: room2.allowedRadiusM,
            },
            {
              courseId: cs301.courseId,
              lecturerId: lecturer1.userId,
              classroomId: room1.classroomId,
              sessionDate: daysAgo(2),
              startTime: '09:00',
              endTime: '10:30',
              latitude: room1.latitude,
              longitude: room1.longitude,
              allowedRadiusM: room1.allowedRadiusM,
            },
            {
              courseId: cs301.courseId,
              lecturerId: lecturer1.userId,
              classroomId: room1.classroomId,
              sessionDate: today,
              startTime: '10:00',
              endTime: '11:30',
              latitude: room1.latitude,
              longitude: room1.longitude,
              allowedRadiusM: room1.allowedRadiusM,
            },
            {
              courseId: ai402.courseId,
              lecturerId: lecturer2.userId,
              classroomId: room2.classroomId,
              sessionDate: daysAgo(1),
              startTime: '14:00',
              endTime: '15:30',
              latitude: room2.latitude,
              longitude: room2.longitude,
              allowedRadiusM: room2.allowedRadiusM,
            },
          ])
          .returning();

        await db
          .insert(attendanceRecords)
          .values([
            {
              sessionId: s1.sessionId,
              studentId: student1.userId,
              attendanceDate: s1.sessionDate,
              attendanceTime: '09:04',
              status: 'PRESENT',
              verificationMethod: 'FACE',
              markedAt: `${s1.sessionDate}T09:04:12.000Z`,
            },
            {
              sessionId: s2.sessionId,
              studentId: student1.userId,
              attendanceDate: s2.sessionDate,
              attendanceTime: '11:08',
              status: 'PRESENT',
              verificationMethod: 'OTP',
              markedAt: `${s2.sessionDate}T11:08:45.000Z`,
            },
            {
              sessionId: s1.sessionId,
              studentId: student2.userId,
              attendanceDate: s1.sessionDate,
              attendanceTime: '09:02',
              status: 'PRESENT',
              verificationMethod: 'FACE',
              markedAt: `${s1.sessionDate}T09:02:19.000Z`,
            },
            {
              sessionId: s3.sessionId,
              studentId: student2.userId,
              attendanceDate: s3.sessionDate,
              attendanceTime: '09:05',
              status: 'PRESENT',
              verificationMethod: 'FACE',
              markedAt: `${s3.sessionDate}T09:05:31.000Z`,
            },
            {
              sessionId: s5.sessionId,
              studentId: student2.userId,
              attendanceDate: s5.sessionDate,
              attendanceTime: '14:03',
              status: 'PRESENT',
              verificationMethod: 'FACE',
              markedAt: `${s5.sessionDate}T14:03:22.000Z`,
            },
            {
              sessionId: s2.sessionId,
              studentId: student3.userId,
              attendanceDate: s2.sessionDate,
              attendanceTime: '11:11',
              status: 'PRESENT',
              verificationMethod: 'OTP',
              markedAt: `${s2.sessionDate}T11:11:04.000Z`,
            },
          ])
          .onConflictDoNothing();

        seededDone = true;
      } catch (error) {
        seedPromise = null;
        throw wrapDbError('ensureSeeded', error);
      }
    })();
  }
  await seedPromise;
}

export async function syncFirebaseUser(params: {
  uid: string;
  email: string;
  displayName?: string;
}) {
  try {
    const emailNormalized = params.email.trim().toLowerCase();
    const fallbackName =
      params.displayName?.trim() || emailNormalized.split('@')[0] || 'Student';

    const existingByUid = await db
      .select()
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);
    if (existingByUid[0]) {
      const [updated] = await db
        .update(users)
        .set({ email: emailNormalized })
        .where(eq(users.userId, existingByUid[0].userId))
        .returning();
      return updated;
    }

    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, emailNormalized))
      .limit(1);
    if (existingByEmail[0]) {
      const [linked] = await db
        .update(users)
        .set({ uid: params.uid })
        .where(eq(users.userId, existingByEmail[0].userId))
        .returning();
      return linked;
    }

    const randomPlaceholderHash = await bcrypt.hash(
      `${params.uid}:${Date.now()}`,
      10,
    );
    const [created] = await db
      .insert(users)
      .values({
        uid: params.uid,
        name: fallbackName,
        email: emailNormalized,
        passwordHash: randomPlaceholderHash,
        role: 'STUDENT',
      })
      .onConflictDoUpdate({
        target: users.email,
        set: { uid: params.uid },
      })
      .returning();

    const firstCourse = await db.select().from(courses).limit(1);
    if (firstCourse[0] && created.role === 'STUDENT') {
      await db
        .insert(enrollments)
        .values({ studentId: created.userId, courseId: firstCourse[0].courseId })
        .onConflictDoNothing();
    }

    return created;
  } catch (error) {
    throw wrapDbError('syncFirebaseUser', error);
  }
}

export function dbError(label: string, error: unknown): Error {
  return wrapDbError(label, error);
}
