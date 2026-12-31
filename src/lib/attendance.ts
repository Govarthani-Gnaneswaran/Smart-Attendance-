const EARTH_RADIUS_METERS = 6371000;

export function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function isValidCoordinate(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const latDiff = toRadians(lat2 - lat1);
  const lonDiff = toRadians(lon2 - lon1);

  const a =
    Math.sin(latDiff / 2) * Math.sin(latDiff / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(lonDiff / 2) *
      Math.sin(lonDiff / 2);

  const clamped = Math.min(1, Math.max(0, a));
  const c = 2 * Math.atan2(Math.sqrt(clamped), Math.sqrt(1 - clamped));
  return EARTH_RADIUS_METERS * c;
}

export function verifyGpsLocation(
  studentLatitude: number,
  studentLongitude: number,
  classroomLatitude: number | null | undefined,
  classroomLongitude: number | null | undefined,
  allowedRadiusMeters: number | null | undefined,
): { verified: boolean; distanceMeters: number | null } {
  if (!isValidCoordinate(studentLatitude, studentLongitude)) {
    return { verified: false, distanceMeters: null };
  }

  if (
    classroomLatitude == null ||
    classroomLongitude == null ||
    allowedRadiusMeters == null ||
    !Number.isFinite(allowedRadiusMeters) ||
    allowedRadiusMeters <= 0 ||
    !isValidCoordinate(classroomLatitude, classroomLongitude)
  ) {
    return { verified: false, distanceMeters: null };
  }

  const distance = calculateDistanceMeters(
    studentLatitude,
    studentLongitude,
    classroomLatitude,
    classroomLongitude,
  );

  return {
    verified: distance <= allowedRadiusMeters,
    distanceMeters: Math.round(distance * 10) / 10,
  };
}

export interface SummaryInput {
  enrolledCourseIds: number[];
  sessions: Array<{ sessionId: number; courseId: number; sessionDate: string }>;
  attendedSessionIds: number[];
  asOfDate: string;
}

export function calculateAttendanceSummary(input: SummaryInput): {
  totalClasses: number;
  attended: number;
  absent: number;
  percentage: number;
} {
  const courseSet = new Set(input.enrolledCourseIds);
  if (courseSet.size === 0) {
    return { totalClasses: 0, attended: 0, absent: 0, percentage: 0 };
  }

  const eligibleSessions = input.sessions.filter(
    (s) => courseSet.has(s.courseId) && s.sessionDate <= input.asOfDate,
  );

  const totalClasses = eligibleSessions.length;
  if (totalClasses === 0) {
    return { totalClasses: 0, attended: 0, absent: 0, percentage: 0 };
  }

  const eligibleIds = new Set(eligibleSessions.map((s) => s.sessionId));
  const uniqueAttended = new Set(
    input.attendedSessionIds.filter((id) => eligibleIds.has(id)),
  );

  const attended = uniqueAttended.size;
  const absent = Math.max(0, totalClasses - attended);
  const percentage = Math.round(((attended * 100) / totalClasses) * 100) / 100;

  return { totalClasses, attended, absent, percentage };
}

export function isQrTokenActive(expiresAtIso: string, nowMs: number = Date.now()): boolean {
  const expiresMs = Date.parse(expiresAtIso);
  if (!Number.isFinite(expiresMs)) return false;
  return expiresMs > nowMs;
}

export function remainingSeconds(expiresAtIso: string, nowMs: number = Date.now()): number {
  const expiresMs = Date.parse(expiresAtIso);
  if (!Number.isFinite(expiresMs)) return 0;
  return Math.max(0, Math.ceil((expiresMs - nowMs) / 1000));
}

export function isValidOtpFormat(otp: string): boolean {
  return /^\d{6}$/.test(otp.trim());
}

export function isValidClassroomInput(input: {
  classroomName: string;
  latitude: number;
  longitude: number;
  allowedRadiusM: number;
}): { valid: boolean; error?: string } {
  if (!input.classroomName || input.classroomName.trim().length === 0) {
    return { valid: false, error: 'Classroom name is required.' };
  }
  if (!isValidCoordinate(input.latitude, input.longitude)) {
    return { valid: false, error: 'Latitude must be -90 to 90 and longitude -180 to 180.' };
  }
  if (
    !Number.isFinite(input.allowedRadiusM) ||
    input.allowedRadiusM <= 0 ||
    input.allowedRadiusM > 5000
  ) {
    return { valid: false, error: 'Allowed radius must be between 1 and 5000 meters.' };
  }
  return { valid: true };
}

export function isValidSessionTimeRange(startTime: string, endTime: string): boolean {
  const timeRe = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
  if (!timeRe.test(startTime) || !timeRe.test(endTime)) return false;
  return endTime.slice(0, 5) > startTime.slice(0, 5);
}

export function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'SA';
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}

export function formatReadableDate(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
