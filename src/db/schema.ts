import {
  bigint,
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  userId: serial('user_id').primaryKey(),
  uid: text('uid').unique(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull(), // 'ADMIN' | 'LECTURER' | 'STUDENT'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const classrooms = pgTable('classrooms', {
  classroomId: serial('classroom_id').primaryKey(),
  classroomName: text('classroom_name').notNull().unique(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  allowedRadiusM: integer('allowed_radius_m').notNull().default(100),
});

export const courses = pgTable('courses', {
  courseId: serial('course_id').primaryKey(),
  courseName: text('course_name').notNull(),
  description: text('description').notNull().default('University course module.'),
  lecturerId: integer('lecturer_id')
    .references(() => users.userId)
    .notNull(),
});

export const classSessions = pgTable('class_sessions', {
  sessionId: serial('session_id').primaryKey(),
  courseId: integer('course_id')
    .references(() => courses.courseId)
    .notNull(),
  lecturerId: integer('lecturer_id')
    .references(() => users.userId)
    .notNull(),
  classroomId: integer('classroom_id')
    .references(() => classrooms.classroomId)
    .notNull(),
  sessionDate: text('session_date').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  allowedRadiusM: integer('allowed_radius_m').notNull(),
});

export const enrollments = pgTable(
  'enrollments',
  {
    enrollmentId: serial('enrollment_id').primaryKey(),
    studentId: integer('student_id')
      .references(() => users.userId, { onDelete: 'cascade' })
      .notNull(),
    courseId: integer('course_id')
      .references(() => courses.courseId, { onDelete: 'cascade' })
      .notNull(),
  },
  (table) => [uniqueIndex('enrollments_student_course_idx').on(table.studentId, table.courseId)],
);

export const attendanceRecords = pgTable(
  'attendance_records',
  {
    attendanceId: serial('attendance_id').primaryKey(),
    sessionId: integer('session_id')
      .references(() => classSessions.sessionId)
      .notNull(),
    studentId: integer('student_id')
      .references(() => users.userId)
      .notNull(),
    attendanceDate: text('attendance_date').notNull(),
    attendanceTime: text('attendance_time').notNull(),
    status: text('status').notNull(), // 'PRESENT' | 'ABSENT' | 'LATE'
    verificationMethod: text('verification_method').notNull(), // 'FACE' | 'OTP'
    markedAt: text('marked_at').notNull(),
  },
  (table) => [uniqueIndex('attendance_session_student_idx').on(table.sessionId, table.studentId)],
);

export const faceData = pgTable('face_data', {
  faceId: serial('face_id').primaryKey(),
  studentId: integer('student_id')
    .references(() => users.userId, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  encryptedEmbedding: text('encrypted_embedding').notNull(),
  registeredAt: text('registered_at').notNull(),
});

export const qrTokens = pgTable('qr_tokens', {
  qrId: serial('qr_id').primaryKey(),
  sessionId: integer('session_id')
    .references(() => classSessions.sessionId, { onDelete: 'cascade' })
    .notNull(),
  qrToken: text('qr_token').notNull().unique(),
  createdAt: text('created_at').notNull(),
  expiresAt: text('expires_at').notNull(),
  isUsed: boolean('is_used').notNull().default(false),
});

export const otpChallenges = pgTable(
  'otp_challenges',
  {
    otpId: serial('otp_id').primaryKey(),
    studentId: integer('student_id')
      .references(() => users.userId, { onDelete: 'cascade' })
      .notNull(),
    sessionId: integer('session_id')
      .references(() => classSessions.sessionId, { onDelete: 'cascade' })
      .notNull(),
    otpHash: text('otp_hash').notNull(),
    createdAt: text('created_at').notNull(),
    expiresAt: text('expires_at').notNull(),
    isUsed: boolean('is_used').notNull().default(false),
    attemptCount: integer('attempt_count').notNull().default(0),
  },
  (table) => [uniqueIndex('otp_student_session_idx').on(table.studentId, table.sessionId)],
);

export const authSessions = pgTable('auth_sessions', {
  sid: text('sid').primaryKey(),
  userId: integer('user_id')
    .references(() => users.userId, { onDelete: 'cascade' })
    .notNull(),
  userName: text('user_name').notNull(),
  userRole: text('user_role').notNull(),
  verifiedQrToken: text('verified_qr_token'),
  verifiedQrSessionId: integer('verified_qr_session_id'),
  faceVerifiedSessionId: integer('face_verified_session_id'),
  faceVerificationFailed: boolean('face_verification_failed').notNull().default(false),
  otpVerifiedSessionId: integer('otp_verified_session_id'),
  otpRequested: boolean('otp_requested').notNull().default(false),
  gpsVerifiedSessionId: integer('gps_verified_session_id'),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});
