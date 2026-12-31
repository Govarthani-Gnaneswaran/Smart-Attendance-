import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAttendanceSummary,
  calculateDistanceMeters,
  getInitials,
  isQrTokenActive,
  isValidClassroomInput,
  isValidOtpFormat,
  isValidSessionTimeRange,
  remainingSeconds,
  verifyGpsLocation,
} from './attendance';

test('calculateDistanceMeters returns 0 for identical coordinates', () => {
  assert.equal(calculateDistanceMeters(12.9716, 77.5946, 12.9716, 77.5946), 0);
});

test('calculateDistanceMeters approximates known short distance', () => {
  // ~111 meters per 0.001 degree latitude
  const d = calculateDistanceMeters(12.9716, 77.5946, 12.9726, 77.5946);
  assert.ok(d > 105 && d < 118, `Expected ~111m, got ${d}`);
});

test('verifyGpsLocation checks radius boundary and rejects invalid coords', () => {
  const inside = verifyGpsLocation(12.9718, 77.5946, 12.9716, 77.5946, 100);
  assert.equal(inside.verified, true);
  assert.ok(inside.distanceMeters !== null && inside.distanceMeters < 50);

  const outside = verifyGpsLocation(12.9816, 77.5946, 12.9716, 77.5946, 100);
  assert.equal(outside.verified, false);
  assert.ok(outside.distanceMeters !== null && outside.distanceMeters > 1000);

  const invalid = verifyGpsLocation(999, 77.5946, 12.9716, 77.5946, 100);
  assert.equal(invalid.verified, false);
  assert.equal(invalid.distanceMeters, null);
});

test('calculateAttendanceSummary computes attended, absent, and rounded percentage', () => {
  const summary = calculateAttendanceSummary({
    enrolledCourseIds: [1, 2],
    sessions: [
      { sessionId: 10, courseId: 1, sessionDate: '2026-12-01' },
      { sessionId: 11, courseId: 1, sessionDate: '2026-12-02' },
      { sessionId: 12, courseId: 2, sessionDate: '2026-12-03' },
      { sessionId: 13, courseId: 2, sessionDate: '2027-01-10' }, // future
      { sessionId: 14, courseId: 3, sessionDate: '2026-12-01' }, // unenrolled
    ],
    attendedSessionIds: [10, 11, 11, 14], // duplicate & unenrolled ignored
    asOfDate: '2026-12-30',
  });

  assert.deepEqual(summary, {
    totalClasses: 3,
    attended: 2,
    absent: 1,
    percentage: 66.67,
  });
});

test('calculateAttendanceSummary handles zero enrollments or sessions', () => {
  assert.deepEqual(
    calculateAttendanceSummary({
      enrolledCourseIds: [],
      sessions: [{ sessionId: 1, courseId: 1, sessionDate: '2026-12-01' }],
      attendedSessionIds: [1],
      asOfDate: '2026-12-30',
    }),
    { totalClasses: 0, attended: 0, absent: 0, percentage: 0 },
  );
});

test('QR expiry helpers handle active and expired timestamps', () => {
  const now = 1700000000000;
  const active = new Date(now + 25000).toISOString();
  const expired = new Date(now - 5000).toISOString();

  assert.equal(isQrTokenActive(active, now), true);
  assert.equal(remainingSeconds(active, now), 25);
  assert.equal(isQrTokenActive(expired, now), false);
  assert.equal(remainingSeconds(expired, now), 0);
});

test('validation helpers verify OTP, classroom, and session time ranges', () => {
  assert.equal(isValidOtpFormat('123456'), true);
  assert.equal(isValidOtpFormat('12345'), false);
  assert.equal(isValidOtpFormat('abcdef'), false);

  assert.equal(
    isValidClassroomInput({
      classroomName: 'Lab 1',
      latitude: 12.9716,
      longitude: 77.5946,
      allowedRadiusM: 100,
    }).valid,
    true,
  );
  assert.equal(
    isValidClassroomInput({
      classroomName: 'Bad Lab',
      latitude: 120,
      longitude: 77.5946,
      allowedRadiusM: 100,
    }).valid,
    false,
  );
  assert.equal(
    isValidClassroomInput({
      classroomName: 'Huge Lab',
      latitude: 12,
      longitude: 77,
      allowedRadiusM: 6000,
    }).valid,
    false,
  );

  assert.equal(isValidSessionTimeRange('09:00', '10:30'), true);
  assert.equal(isValidSessionTimeRange('10:30', '09:00'), false);
  assert.equal(isValidSessionTimeRange('09:00', '09:00'), false);
  assert.equal(getInitials('Maya Patel'), 'MP');
  assert.equal(getInitials('Admin'), 'AD');
});
