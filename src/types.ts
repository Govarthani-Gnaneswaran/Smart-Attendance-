export type UserRole = 'ADMIN' | 'LECTURER' | 'STUDENT';

export interface PublicUser {
  userId: number;
  name: string;
  email: string;
  role: UserRole;
  faceRegistered?: boolean;
  enrolledCourseIds?: number[];
}

export interface Course {
  courseId: number;
  courseName: string;
  description: string;
  lecturerId: number;
  lecturerName?: string;
  enrolledCount?: number;
}

export interface Classroom {
  classroomId: number;
  classroomName: string;
  latitude: number;
  longitude: number;
  allowedRadiusM: number;
}

export interface ClassSession {
  sessionId: number;
  courseId: number;
  courseName?: string;
  lecturerId: number;
  lecturerName?: string;
  classroomId: number;
  classroomName?: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  latitude: number;
  longitude: number;
  allowedRadiusM: number;
  hasActiveQr?: boolean;
  activeQrExpiresAt?: string | null;
}

export interface AttendanceRecord {
  attendanceId: number;
  sessionId: number;
  courseId?: number;
  courseName?: string;
  studentId: number;
  studentName?: string;
  classroomName?: string;
  attendanceDate: string;
  attendanceTime: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE';
  verificationMethod: 'FACE' | 'OTP' | 'FACE+GPS' | 'OTP+GPS';
  markedAt: string;
}

export interface AttendanceSummary {
  totalClasses: number;
  attended: number;
  absent: number;
  percentage: number;
}

export interface QrTokenPayload {
  sessionId: number;
  courseName: string;
  classroomName: string;
  token: string;
  scanUrl: string;
  qrImageDataUrl: string;
  createdAt: string;
  expiresAt: string;
  ttlSeconds: number;
}

export interface VerificationState {
  verifiedQrToken: string | null;
  verifiedQrSessionId: number | null;
  faceVerifiedSessionId: number | null;
  faceVerificationFailed: boolean;
  otpVerifiedSessionId: number | null;
  otpRequested: boolean;
  gpsVerifiedSessionId: number | null;
}

export interface SessionInfoResponse {
  sessionId: number;
  courseName: string;
  classroomName: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  classroomLatitude: number;
  classroomLongitude: number;
  allowedRadiusM: number;
  verification: VerificationState;
}
