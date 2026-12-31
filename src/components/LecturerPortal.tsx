import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Printer,
  QrCode,
  RefreshCw,
  Search,
} from 'lucide-react';
import type {
  AttendanceRecord,
  ClassSession,
  Course,
  PublicUser,
  QrTokenPayload,
} from '../types';
import { apiRequest } from '../lib/api';
import { formatReadableDate, remainingSeconds } from '../lib/attendance';
import { AlertBanner } from './AlertBanner';

interface LecturerPortalProps {
  path: string;
  user: PublicUser;
  onNavigate: (href: string) => void;
}

export function LecturerPortal({ path, user, onNavigate }: LecturerPortalProps) {
  if (path.startsWith('/lecturer/attendance')) {
    return <LecturerAttendanceView />;
  }
  const courseMatch = path.match(/^\/lecturer\/course\/(\d+)/);
  if (courseMatch) {
    return (
      <LecturerSessionsView
        courseId={Number(courseMatch[1])}
        onNavigate={onNavigate}
      />
    );
  }
  if (path.startsWith('/lecturer/sessions')) {
    return <LecturerSessionsView courseId={null} onNavigate={onNavigate} />;
  }
  return <LecturerDashboardView user={user} onNavigate={onNavigate} />;
}

function LecturerDashboardView({
  user,
  onNavigate,
}: {
  user: PublicUser;
  onNavigate: (href: string) => void;
}) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [stats, setStats] = useState({
    courses: 0,
    sessions: 0,
    sessionsToday: 0,
    attendanceCount: 0,
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ courses: Course[]; stats: typeof stats }>('/api/lecturer/dashboard')
      .then((res) => {
        setCourses(res.courses);
        setStats(res.stats);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard.'));
  }, []);

  return (
    <div className="space-y-6">
      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#052629] via-[#0f4e54] to-[#1b7e86] p-7 text-white sm:p-8">
        <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-[#c5e5ee]">Faculty Workspace</p>
            <h2 className="mt-1 font-[var(--font-display)] text-2xl font-extrabold text-white sm:text-3xl">
              Welcome, {user.name}
            </h2>
            <p className="mt-2 text-sm text-[#e2f2f7]/90">
              Manage your assigned courses, generate 30-second QR codes for live sessions, and
              review verified student attendance.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('/lecturer/sessions')}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#0a3b40] hover:bg-[#e2f2f7]"
            >
              <QrCode className="h-4 w-4" aria-hidden="true" />
              <span>Sessions &amp; QR</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/lecturer/attendance')}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-[#e2f2f7]/40 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
            >
              Attendance Records
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Assigned Courses', value: stats.courses },
          { label: 'Scheduled Sessions', value: stats.sessions },
          { label: 'Sessions Today', value: stats.sessionsToday },
          { label: 'Check-Ins Logged', value: stats.attendanceCount },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-[#d8e7eb] bg-white p-5">
            <div className="text-xs font-medium text-[#4e6d73]">{kpi.label}</div>
            <div className="mt-1.5 font-[var(--font-display)] text-3xl font-extrabold text-[#052629] tabular-nums">
              {kpi.value}
            </div>
          </div>
        ))}
      </section>

      <section>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-[var(--font-display)] text-lg font-extrabold text-[#052629]">
            My Courses
          </h2>
          <span className="text-xs font-medium text-[#4e6d73] tabular-nums">
            {courses.length} {courses.length === 1 ? 'course' : 'courses'}
          </span>
        </div>

        {courses.length === 0 ? (
          <div className="rounded-2xl border border-[#d8e7eb] bg-white p-10 text-center">
            <h3 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
              No courses assigned
            </h3>
            <p className="mt-1 text-sm text-[#4e6d73]">
              Contact your administrator to be assigned to a university course.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {courses.map((course) => (
              <article
                key={course.courseId}
                className="flex flex-col rounded-2xl border border-[#d8e7eb] bg-white p-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e2f2f7] text-[#0f4e54]">
                    <BookOpen className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="font-[var(--font-mono)] text-xs font-medium text-[#4e6d73] tabular-nums">
                    ID #{course.courseId} · {course.enrolledCount ?? 0} students
                  </span>
                </div>
                <h3 className="mt-4 font-[var(--font-display)] text-base font-bold text-[#052629]">
                  {course.courseName}
                </h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-[#4e6d73]">
                  {course.description}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate(`/lecturer/course/${course.courseId}`)}
                  className="mt-5 flex w-full items-center justify-between rounded-xl border border-[#c5e5ee] bg-[#f2f9fb] px-4 py-2.5 text-sm font-semibold text-[#0f4e54] transition-colors hover:bg-[#0f4e54] hover:text-white"
                >
                  <span>View Sessions &amp; QR</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function LecturerSessionsView({
  courseId,
  onNavigate,
}: {
  courseId: number | null;
  onNavigate: (href: string) => void;
}) {
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [activeQr, setActiveQr] = useState<QrTokenPayload | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [copied, setCopied] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [generatingId, setGeneratingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    const query = courseId ? `?courseId=${courseId}` : '';
    const res = await apiRequest<{ sessions: ClassSession[]; courses: Course[] }>(
      `/api/lecturer/sessions${query}`,
    );
    setSessions(res.sessions);
    setCourses(res.courses);
  }, [courseId]);

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : 'Failed to load sessions.'));
  }, [load]);

  useEffect(() => {
    if (!activeQr) return;
    const tick = () => {
      setSecondsLeft(remainingSeconds(activeQr.expiresAt));
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [activeQr]);

  async function generateQr(sessionId: number) {
    setError(null);
    setCopied(false);
    setGeneratingId(sessionId);
    try {
      const res = await apiRequest<{ qr: QrTokenPayload }>('/api/lecturer/generate-qr', {
        method: 'POST',
        body: { sessionId },
      });
      setActiveQr(res.qr);
      setSecondsLeft(remainingSeconds(res.qr.expiresAt));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate QR code.');
    } finally {
      setGeneratingId(null);
    }
  }

  async function copyToken() {
    if (!activeQr) return;
    try {
      await navigator.clipboard.writeText(activeQr.token);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback if clipboard blocked
    }
  }

  const courseName = courseId
    ? courses.find((c) => c.courseId === courseId)?.courseName ?? `Course #${courseId}`
    : null;

  const filtered = sessions.filter((s) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      (s.courseName ?? '').toLowerCase().includes(q) ||
      (s.classroomName ?? '').toLowerCase().includes(q) ||
      s.sessionDate.includes(q)
    );
  });

  const isExpired = activeQr !== null && secondsLeft <= 0;
  const pct = activeQr ? Math.min(100, Math.max(0, (secondsLeft / activeQr.ttlSeconds) * 100)) : 0;

  return (
    <div className="space-y-6">
      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {activeQr && (
        <section className="mx-auto max-w-xl rounded-2xl border-2 border-[#c5e5ee] bg-white p-7 text-center shadow-sm">
          <div className="text-xs font-semibold text-[#0f4e54]">
            Session #{activeQr.sessionId} · {activeQr.courseName}
          </div>
          <h2 className="mt-1 font-[var(--font-display)] text-2xl font-extrabold text-[#052629]">
            Attendance QR Code
          </h2>
          <p className="mt-1 text-sm text-[#4e6d73]">
            Students scan this code immediately to begin Face/OTP and GPS verification in{' '}
            {activeQr.classroomName}.
          </p>

          <div className="relative mx-auto my-5 inline-flex items-center justify-center rounded-2xl border-2 border-dashed border-[#99d1e0] bg-white p-4">
            <img
              src={activeQr.qrImageDataUrl}
              alt={`Attendance QR code for session ${activeQr.sessionId}`}
              className={`h-56 w-56 rounded-lg transition-opacity ${
                isExpired ? 'opacity-20 grayscale' : 'opacity-100'
              }`}
            />
            {isExpired && (
              <div className="absolute inset-3 flex flex-col items-center justify-center gap-1 rounded-xl bg-[#fdedf0]/95 px-4 text-[#b42336]">
                <span className="font-[var(--font-display)] text-base font-extrabold">
                  QR Code Expired
                </span>
                <span className="text-xs font-medium">Generate a new 30-second token below.</span>
              </div>
            )}
          </div>

          <div className="mx-auto max-w-xs">
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
              <span className="text-[#0a3b40]">Token Validity</span>
              <span
                className={`tabular-nums ${
                  isExpired || secondsLeft <= 10 ? 'text-[#b42336]' : 'text-[#0f4e54]'
                }`}
              >
                {isExpired ? 'Expired' : `${secondsLeft}s remaining`}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#e2f2f7]">
              <div
                className={`h-full rounded-full transition-[width] duration-200 ${
                  isExpired || secondsLeft <= 10 ? 'bg-[#b42336]' : 'bg-[#1b7e86]'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-[#e2f2f7] bg-[#f7fbfc] px-3 py-2 text-left">
            <div className="text-[0.72rem] font-medium text-[#4e6d73]">Active Token ID</div>
            <div className="mt-0.5 flex items-center justify-between gap-2">
              <code className="truncate font-[var(--font-mono)] text-xs text-[#052629]">
                {activeQr.token}
              </code>
              <button
                type="button"
                onClick={copyToken}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#c5e5ee] bg-white px-2.5 py-1 text-xs font-semibold text-[#0a3b40] hover:bg-[#e2f2f7]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#0b7a5d]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => generateQr(activeQr.sessionId)}
              disabled={generatingId === activeQr.sessionId}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0f4e54] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0a3b40]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Regenerate QR Code</span>
            </button>
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-[#d8e7eb] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d8e7eb] px-6 py-4">
          <div>
            <h2 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
              {courseName ? `${courseName} — Sessions` : 'My Assigned Class Sessions'}
            </h2>
            <p className="text-xs text-[#4e6d73]">
              Issue a fresh 30-second expiring QR token for any session below.
            </p>
          </div>
          <div className="relative w-full sm:w-60">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#749096]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search sessions..."
              aria-label="Search sessions"
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] py-2 pl-9 pr-3 text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e2f2f7] bg-[#f2f9fb] text-xs font-semibold text-[#0a3b40]">
                <th className="px-6 py-3">Session</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Classroom</th>
                <th className="px-4 py-3">Schedule</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf4f6]">
              {filtered.map((s) => (
                <tr key={s.sessionId} className="hover:bg-[#f7fbfc]">
                  <td className="px-6 py-3 font-[var(--font-mono)] text-xs font-semibold text-[#0f4e54] tabular-nums">
                    #{s.sessionId}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#052629]">{s.courseName}</td>
                  <td className="px-4 py-3 text-[#4e6d73]">
                    {s.classroomName} · {s.allowedRadiusM} m
                  </td>
                  <td className="px-4 py-3 font-[var(--font-mono)] text-xs text-[#4e6d73] tabular-nums">
                    {formatReadableDate(s.sessionDate)} · {s.startTime}–{s.endTime}
                  </td>
                  <td className="px-6 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => generateQr(s.sessionId)}
                      disabled={generatingId === s.sessionId}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0b7a5d] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#08614a] disabled:opacity-60"
                    >
                      <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{generatingId === s.sessionId ? 'Generating...' : 'Generate QR'}</span>
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-sm text-[#4e6d73]">
                    No class sessions assigned yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <button
        type="button"
        onClick={() => onNavigate('/lecturer')}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#b8d3da] bg-white px-4 py-2 text-sm font-semibold text-[#0a3b40] hover:bg-[#f2f9fb]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Dashboard</span>
      </button>
    </div>
  );
}

function LecturerAttendanceView() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ attendance: AttendanceRecord[] }>('/api/lecturer/attendance')
      .then((res) => setRecords(res.attendance))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load attendance.'));
  }, []);

  const filtered = records.filter((r) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      (r.studentName ?? '').toLowerCase().includes(q) ||
      (r.courseName ?? '').toLowerCase().includes(q) ||
      r.verificationMethod.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <section className="overflow-hidden rounded-2xl border border-[#d8e7eb] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d8e7eb] px-6 py-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
              Student Attendance Records
            </h2>
            <span className="text-xs font-medium text-[#4e6d73] tabular-nums">
              {filtered.length} records
            </span>
          </div>
          <div className="no-print flex items-center gap-2">
            <div className="relative w-52">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#749096]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter records..."
                aria-label="Filter attendance records"
                className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] py-2 pl-9 pr-3 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#b8d3da] bg-white px-3 py-2 text-xs font-semibold text-[#0a3b40]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e2f2f7] bg-[#f2f9fb] text-xs font-semibold text-[#0a3b40]">
                <th className="px-6 py-3">ID</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-6 py-3">Method</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf4f6]">
              {filtered.map((r) => (
                <tr key={r.attendanceId} className="hover:bg-[#f7fbfc]">
                  <td className="px-6 py-3 font-[var(--font-mono)] text-xs font-semibold text-[#0f4e54] tabular-nums">
                    #{r.attendanceId}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#052629]">{r.studentName}</td>
                  <td className="px-4 py-3 text-[#4e6d73]">{r.courseName}</td>
                  <td className="px-4 py-3 font-[var(--font-mono)] text-xs text-[#4e6d73] tabular-nums">
                    {r.attendanceDate} · {r.attendanceTime}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#0b7a5d]">{r.status}</td>
                  <td className="px-6 py-3 text-xs font-medium text-[#0c6280]">
                    {r.verificationMethod}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-[#4e6d73]">
                    No attendance records found for your courses.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
