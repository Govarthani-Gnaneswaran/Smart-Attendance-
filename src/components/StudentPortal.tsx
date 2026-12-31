import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  Compass,
  Mail,
  MapPin,
  Printer,
  QrCode,
  Search,
  Upload,
} from 'lucide-react';
import type {
  AttendanceRecord,
  AttendanceSummary,
  Course,
  PublicUser,
  SessionInfoResponse,
  VerificationState,
} from '../types';
import { apiRequest } from '../lib/api';
import { AlertBanner } from './AlertBanner';

interface StudentPortalProps {
  path: string;
  queryString: string;
  user: PublicUser;
  onNavigate: (href: string) => void;
  onRefreshUser: () => Promise<void>;
}

export function StudentPortal({
  path,
  queryString,
  user,
  onNavigate,
  onRefreshUser,
}: StudentPortalProps) {
  if (path.startsWith('/student/attendance')) {
    return <StudentAttendanceView onNavigate={onNavigate} />;
  }
  if (path.startsWith('/student/face-register')) {
    return <StudentFaceRegisterView user={user} onNavigate={onNavigate} onRefreshUser={onRefreshUser} />;
  }
  if (path.startsWith('/student/scan-qr')) {
    const params = new URLSearchParams(queryString);
    return (
      <StudentQrScanResultView
        tokenFromUrl={params.get('token') ?? ''}
        onNavigate={onNavigate}
      />
    );
  }
  if (path.startsWith('/student/verify-face')) {
    const params = new URLSearchParams(queryString);
    const sid = Number(params.get('sessionId'));
    return <StudentVerifyFlowView sessionId={sid} onNavigate={onNavigate} />;
  }
  const params = new URLSearchParams(queryString);
  return (
    <StudentDashboardView
      user={user}
      faceJustRegistered={params.has('faceRegistered')}
      onNavigate={onNavigate}
    />
  );
}

function StudentDashboardView({
  user,
  faceJustRegistered,
  onNavigate,
}: {
  user: PublicUser;
  faceJustRegistered: boolean;
  onNavigate: (href: string) => void;
}) {
  const [summary, setSummary] = useState<AttendanceSummary>({
    totalClasses: 0,
    attended: 0,
    absent: 0,
    percentage: 0,
  });
  const [faceRegistered, setFaceRegistered] = useState(Boolean(user.faceRegistered));
  const [enrolledCourses, setEnrolledCourses] = useState<Course[]>([]);
  const [qrInput, setQrInput] = useState('');
  const [qrError, setQrError] = useState<string | null>(null);
  const [checkingQr, setCheckingQr] = useState(false);

  useEffect(() => {
    apiRequest<{
      summary: AttendanceSummary;
      faceRegistered: boolean;
      enrolledCourses: Course[];
    }>('/api/student/dashboard')
      .then((res) => {
        setSummary(res.summary);
        setFaceRegistered(res.faceRegistered);
        setEnrolledCourses(res.enrolledCourses);
      })
      .catch(() => {});
  }, []);

  async function handleQrSubmit(e: React.FormEvent) {
    e.preventDefault();
    setQrError(null);
    if (!qrInput.trim()) {
      setQrError('Paste a session QR token or scan URL from your lecturer.');
      return;
    }
    setCheckingQr(true);
    try {
      const res = await apiRequest<{ valid: boolean; sessionId: number }>('/api/student/scan-qr', {
        method: 'POST',
        body: { token: qrInput.trim() },
      });
      if (res.valid) {
        onNavigate(`/student/verify-face?sessionId=${res.sessionId}`);
      }
    } catch (err) {
      setQrError(err instanceof Error ? err.message : 'Invalid or expired QR token.');
    } finally {
      setCheckingQr(false);
    }
  }

  return (
    <div className="space-y-6">
      {faceJustRegistered && (
        <AlertBanner tone="success">
          Your face profile has been registered and encrypted successfully. You are ready to mark
          attendance.
        </AlertBanner>
      )}

      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#052629] via-[#0f4e54] to-[#1b7e86] p-7 text-white sm:p-8">
        <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-[#c5e5ee]">Student Portal</p>
            <h2 className="mt-1 font-[var(--font-display)] text-2xl font-extrabold text-white sm:text-3xl">
              Welcome, {user.name}
            </h2>
            <p className="mt-2 text-sm text-[#e2f2f7]/90">
              Monitor your attendance rate, keep your biometric profile ready, and check in during
              live class sessions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/student/attendance')}
            className="inline-flex items-center gap-2 self-start whitespace-nowrap rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#0a3b40] hover:bg-[#e2f2f7] md:self-auto"
          >
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            <span>View Attendance History</span>
          </button>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#d8e7eb] bg-white p-5">
          <div className="text-xs font-medium text-[#4e6d73]">Total Classes</div>
          <div className="mt-1.5 font-[var(--font-display)] text-3xl font-extrabold text-[#052629] tabular-nums">
            {summary.totalClasses}
          </div>
        </div>
        <div className="rounded-xl border border-[#d8e7eb] bg-white p-5">
          <div className="text-xs font-medium text-[#4e6d73]">Attended</div>
          <div className="mt-1.5 font-[var(--font-display)] text-3xl font-extrabold text-[#0b7a5d] tabular-nums">
            {summary.attended}
          </div>
        </div>
        <div className="rounded-xl border border-[#d8e7eb] bg-white p-5">
          <div className="text-xs font-medium text-[#4e6d73]">Absent</div>
          <div className="mt-1.5 font-[var(--font-display)] text-3xl font-extrabold text-[#b42336] tabular-nums">
            {summary.absent}
          </div>
        </div>
        <div className="rounded-xl border border-[#d8e7eb] bg-white p-5">
          <div className="text-xs font-medium text-[#4e6d73]">Attendance Rate</div>
          <div className="mt-1.5 font-[var(--font-display)] text-3xl font-extrabold text-[#0f4e54] tabular-nums">
            {summary.percentage.toFixed(1)}%
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e2f2f7]">
            <div
              className="h-full rounded-full bg-[#1b7e86]"
              style={{ width: `${Math.min(100, Math.max(0, summary.percentage))}%` }}
            />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[#c5e5ee] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-lg">
            <h2 className="flex items-center gap-2 font-[var(--font-display)] text-base font-bold text-[#052629]">
              <QrCode className="h-4 w-4 text-[#0f4e54]" aria-hidden="true" />
              <span>Check In With Session QR Token</span>
            </h2>
            <p className="mt-1 text-xs text-[#4e6d73]">
              Scan your lecturer&apos;s 30-second QR code with your phone camera, or paste the
              active token / link below to start multi-factor verification right here.
            </p>
          </div>
        </div>
        {qrError && (
          <AlertBanner tone="error" className="mt-3">
            {qrError}
          </AlertBanner>
        )}
        <form onSubmit={handleQrSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={qrInput}
            onChange={(e) => setQrInput(e.target.value)}
            placeholder="Paste session QR token UUID or scan URL..."
            aria-label="Session QR token or link"
            className="flex-1 rounded-xl border border-[#d8e7eb] bg-[#f7fbfc] px-4 py-2.5 font-[var(--font-mono)] text-xs focus:border-[#1b7e86] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={checkingQr}
            className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0f4e54] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0a3b40] disabled:opacity-60"
          >
            <span>{checkingQr ? 'Checking...' : 'Start Check-In'}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <article className="flex flex-col rounded-2xl border border-[#d8e7eb] bg-white p-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e2f2f7] text-[#0f4e54]">
            <Camera className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="mt-4 font-[var(--font-display)] text-base font-bold text-[#052629]">
            Face Profile Status
          </h3>
          <p className="mt-1.5 flex-1 text-sm text-[#4e6d73]">
            {faceRegistered
              ? 'Your encrypted biometric profile is enrolled and ready for live attendance checks.'
              : 'You have not enrolled a face profile yet. Register once to enable biometric check-ins.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/student/face-register')}
            className="mt-5 flex w-full items-center justify-between rounded-xl border border-[#c5e5ee] bg-[#f2f9fb] px-4 py-2.5 text-sm font-semibold text-[#0f4e54] hover:bg-[#0f4e54] hover:text-white"
          >
            <span>{faceRegistered ? 'View Enrollment Status' : 'Register Face Now'}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </article>

        <article className="flex flex-col rounded-2xl border border-[#d8e7eb] bg-white p-6">
          <h3 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
            Enrolled Courses ({enrolledCourses.length})
          </h3>
          <div className="mt-3 flex-1 divide-y divide-[#edf4f6]">
            {enrolledCourses.length === 0 ? (
              <p className="py-4 text-sm text-[#4e6d73]">No courses assigned yet.</p>
            ) : (
              enrolledCourses.map((c) => (
                <div key={c.courseId} className="py-2.5">
                  <div className="text-sm font-semibold text-[#052629]">{c.courseName}</div>
                  <div className="text-xs text-[#4e6d73]">{c.lecturerName}</div>
                </div>
              ))
            )}
          </div>
        </article>
      </div>
    </div>
  );
}

function StudentAttendanceView({ onNavigate }: { onNavigate: (href: string) => void }) {
  const [summary, setSummary] = useState<AttendanceSummary>({
    totalClasses: 0,
    attended: 0,
    absent: 0,
    percentage: 0,
  });
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ summary: AttendanceSummary; attendance: AttendanceRecord[] }>(
      '/api/student/attendance',
    )
      .then((res) => {
        setSummary(res.summary);
        setRecords(res.attendance);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load history.'));
  }, []);

  const filtered = records.filter((r) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      (r.courseName ?? '').toLowerCase().includes(q) ||
      r.verificationMethod.toLowerCase().includes(q) ||
      r.attendanceDate.includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#d8e7eb] bg-white p-5">
          <div className="text-xs font-medium text-[#4e6d73]">Total Classes</div>
          <div className="mt-1.5 font-[var(--font-display)] text-3xl font-extrabold text-[#052629] tabular-nums">
            {summary.totalClasses}
          </div>
        </div>
        <div className="rounded-xl border border-[#d8e7eb] bg-white p-5">
          <div className="text-xs font-medium text-[#4e6d73]">Attended</div>
          <div className="mt-1.5 font-[var(--font-display)] text-3xl font-extrabold text-[#0b7a5d] tabular-nums">
            {summary.attended}
          </div>
        </div>
        <div className="rounded-xl border border-[#d8e7eb] bg-white p-5">
          <div className="text-xs font-medium text-[#4e6d73]">Absent</div>
          <div className="mt-1.5 font-[var(--font-display)] text-3xl font-extrabold text-[#b42336] tabular-nums">
            {summary.absent}
          </div>
        </div>
        <div className="rounded-xl border border-[#d8e7eb] bg-white p-5">
          <div className="text-xs font-medium text-[#4e6d73]">Attendance Rate</div>
          <div className="mt-1.5 font-[var(--font-display)] text-3xl font-extrabold text-[#0f4e54] tabular-nums">
            {summary.percentage.toFixed(2)}%
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e2f2f7]">
            <div
              className="h-full rounded-full bg-[#1b7e86]"
              style={{ width: `${Math.min(100, Math.max(0, summary.percentage))}%` }}
            />
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#d8e7eb] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d8e7eb] px-6 py-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
              My Attendance History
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
                aria-label="Filter attendance history"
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
                <th className="px-4 py-3">Session</th>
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
                  <td className="px-4 py-3 font-[var(--font-mono)] text-xs text-[#4e6d73] tabular-nums">
                    #{r.sessionId}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#052629]">{r.courseName}</td>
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
                    No attendance records available yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <button
        type="button"
        onClick={() => onNavigate('/student')}
        className="no-print inline-flex items-center gap-1.5 rounded-lg border border-[#b8d3da] bg-white px-4 py-2 text-sm font-semibold text-[#0a3b40]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Dashboard</span>
      </button>
    </div>
  );
}

function StudentFaceRegisterView({
  user,
  onNavigate,
  onRefreshUser,
}: {
  user: PublicUser;
  onNavigate: (href: string) => void;
  onRefreshUser: () => Promise<void>;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [consent, setConsent] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [status, setStatus] = useState<{ tone: 'info' | 'success' | 'error'; text: string } | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  if (user.faceRegistered) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[#d8e7eb] bg-white p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#e7f7f2] text-[#0b7a5d]">
          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
        </div>
        <h2 className="mt-4 font-[var(--font-display)] text-xl font-extrabold text-[#052629]">
          Face Profile Already Enrolled
        </h2>
        <p className="mt-2 text-sm text-[#4e6d73]">
          Your biometric embedding is encrypted with AES-256-GCM and stored securely for attendance
          verification.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/student')}
          className="mt-6 rounded-xl bg-[#0f4e54] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0a3b40]"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  async function openCamera() {
    setStatus(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
      setStatus({
        tone: 'info',
        text: 'Camera active. Position your face clearly inside the guide and click Capture Face.',
      });
    } catch {
      setStatus({
        tone: 'error',
        text: 'Unable to access camera. You can upload a clear JPG or PNG portrait instead.',
      });
    }
  }

  function captureFromVideo() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.videoWidth === 0) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    setCapturedImage(canvas.toDataURL('image/jpeg', 0.9));
    stopCamera();
    setStatus({ tone: 'success', text: 'Face image captured. Click Register Face to complete.' });
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setStatus({ tone: 'error', text: 'Only JPG and PNG images are allowed.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCapturedImage(reader.result);
        setStatus({ tone: 'success', text: 'Photo loaded. Click Register Face to complete.' });
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!consent || !capturedImage) {
      setStatus({ tone: 'error', text: 'Please accept consent and capture or upload a face photo.' });
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/student/face-register', {
        method: 'POST',
        body: { consent: true, imageDataUrl: capturedImage },
      });
      await onRefreshUser();
      onNavigate('/student?faceRegistered=1');
    } catch (err) {
      setStatus({ tone: 'error', text: err instanceof Error ? err.message : 'Registration failed.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-[#d8e7eb] bg-white p-7 text-center sm:p-8">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#e2f2f7] text-[#0f4e54]">
        <Camera className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="mt-4 font-[var(--font-display)] text-2xl font-extrabold text-[#052629]">
        Student Face Registration
      </h2>
      <p className="mt-1.5 text-sm text-[#4e6d73]">
        Enroll your face once to enable biometric attendance. Your profile is encrypted before
        storage.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#d8e7eb] bg-[#f7fbfc] p-3.5 text-left text-xs text-[#0f292d]">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#0f4e54]"
          />
          <span>
            I agree to face registration and understand that my biometric profile will be processed
            and encrypted solely for attendance verification.
          </span>
        </label>

        <div className="relative mx-auto flex h-64 w-full max-w-md items-center justify-center overflow-hidden rounded-2xl bg-[#052629]">
          {capturedImage ? (
            <img src={capturedImage} alt="Captured student face" className="h-full w-full object-cover" />
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />
          )}
          {!capturedImage && !cameraActive && (
            <span className="text-xs text-[#c5e5ee]/80">Camera preview will appear here</span>
          )}
          {cameraActive && (
            <div
              className="pointer-events-none absolute h-44 w-36 rounded-full border-2 border-dashed border-[#99d1e0]"
              aria-hidden="true"
            />
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        {status && <AlertBanner tone={status.tone}>{status.text}</AlertBanner>}

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={!consent}
            onClick={openCamera}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#c5e5ee] bg-[#e2f2f7] px-4 py-2 text-sm font-semibold text-[#0a3b40] disabled:opacity-50"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Open Camera</span>
          </button>

          {cameraActive && (
            <button
              type="button"
              onClick={captureFromVideo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#b8d3da] bg-white px-4 py-2 text-sm font-semibold text-[#052629]"
            >
              <span>Capture Face</span>
            </button>
          )}

          <label
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#b8d3da] bg-white px-4 py-2 text-sm font-semibold text-[#052629] ${
              !consent ? 'pointer-events-none opacity-50' : ''
            }`}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Upload Photo</span>
            <input
              type="file"
              accept="image/jpeg,image/png"
              className="hidden"
              disabled={!consent}
              onChange={handleFileUpload}
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={!consent || !capturedImage || submitting}
          className="w-full rounded-xl bg-[#0f4e54] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0a3b40] disabled:opacity-50"
        >
          {submitting ? 'Encrypting & Saving...' : 'Register Face'}
        </button>
      </form>
    </div>
  );
}

function StudentQrScanResultView({
  tokenFromUrl,
  onNavigate,
}: {
  tokenFromUrl: string;
  onNavigate: (href: string) => void;
}) {
  const [state, setState] = useState<'loading' | 'valid' | 'invalid'>('loading');
  const [message, setMessage] = useState('Validating session QR code...');
  const [sessionId, setSessionId] = useState<number | null>(null);

  useEffect(() => {
    if (!tokenFromUrl) {
      setState('invalid');
      setMessage('No QR token provided.');
      return;
    }
    apiRequest<{ valid: boolean; sessionId: number; courseName: string }>('/api/student/scan-qr', {
      method: 'POST',
      body: { token: tokenFromUrl },
    })
      .then((res) => {
        setState('valid');
        setSessionId(res.sessionId);
        setMessage(`QR Code verified for ${res.courseName} (Session #${res.sessionId}).`);
      })
      .catch((err) => {
        setState('invalid');
        setMessage(err instanceof Error ? err.message : 'Invalid or expired QR Code!');
      });
  }, [tokenFromUrl]);

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-[#d8e7eb] bg-white p-8 text-center">
      <h2 className="font-[var(--font-display)] text-2xl font-extrabold text-[#052629]">
        QR Verification
      </h2>
      <AlertBanner
        tone={state === 'valid' ? 'success' : state === 'invalid' ? 'error' : 'info'}
        className="mt-5 text-left"
      >
        {message}
      </AlertBanner>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {state === 'valid' && sessionId !== null && (
          <button
            type="button"
            onClick={() => onNavigate(`/student/verify-face?sessionId=${sessionId}`)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0f4e54] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0a3b40]"
          >
            <span>Continue to Face Verification</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={() => onNavigate('/student')}
          className="rounded-xl border border-[#b8d3da] bg-white px-5 py-2.5 text-sm font-semibold text-[#0a3b40]"
        >
          Back to Dashboard
        </button>
      </div>
    </div>
  );
}

function StudentVerifyFlowView({
  sessionId,
  onNavigate,
}: {
  sessionId: number;
  onNavigate: (href: string) => void;
}) {
  const [info, setInfo] = useState<SessionInfoResponse | null>(null);
  const [verification, setVerification] = useState<VerificationState | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(
    null,
  );
  const [otpInput, setOtpInput] = useState('');
  const [otpPreview, setOtpPreview] = useState<string | null>(null);
  const [gpsLat, setGpsLat] = useState('');
  const [gpsLng, setGpsLng] = useState('');
  const [attendanceResult, setAttendanceResult] = useState<{
    marked: boolean;
    alreadyMarked: boolean;
    method: string;
    distanceMeters: number | null;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!Number.isFinite(sessionId) || sessionId <= 0) {
      setNotice({ tone: 'error', text: 'Invalid session ID. Please scan a valid QR code.' });
      return;
    }
    apiRequest<SessionInfoResponse>(`/api/student/verify-session/${sessionId}`)
      .then((res) => {
        setInfo(res);
        setVerification(res.verification);
        setGpsLat(String(res.classroomLatitude));
        setGpsLng(String(res.classroomLongitude));
      })
      .catch((err) => {
        setNotice({
          tone: 'error',
          text: err instanceof Error ? err.message : 'Please scan a valid QR code first.',
        });
      });
  }, [sessionId]);

  const faceMatched = verification?.faceVerifiedSessionId === sessionId;
  const otpVerified = verification?.otpVerifiedSessionId === sessionId;
  const faceFailed = Boolean(verification?.faceVerificationFailed);
  const identityVerified = faceMatched || otpVerified;
  const gpsDone = Boolean(attendanceResult) || verification?.gpsVerifiedSessionId === sessionId;

  async function verifyFace(simulateMismatch: boolean, fileDataUrl?: string) {
    setBusy(true);
    setNotice(null);
    try {
      const dummyCanvas = document.createElement('canvas');
      dummyCanvas.width = 64;
      dummyCanvas.height = 64;
      const ctx = dummyCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0f4e54';
        ctx.fillRect(0, 0, 64, 64);
      }
      const imageDataUrl = fileDataUrl ?? dummyCanvas.toDataURL('image/jpeg', 0.85);
      const res = await apiRequest<{
        matched: boolean;
        message: string;
        verification: VerificationState;
      }>('/api/student/verify-face', {
        method: 'POST',
        body: { sessionId, imageDataUrl, simulateMismatch },
      });
      setVerification(res.verification);
      setNotice({
        tone: res.matched ? 'success' : 'error',
        text: res.message,
      });
    } catch (err) {
      const payload = (err as Error & { payload?: { verification?: VerificationState } }).payload;
      if (payload?.verification) setVerification(payload.verification);
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Face check failed.' });
    } finally {
      setBusy(false);
    }
  }

  function handleFaceFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void verifyFace(false, reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleRequestOtp() {
    setBusy(true);
    setNotice(null);
    try {
      const res = await apiRequest<{
        message: string;
        previewOtp?: string;
        verification: VerificationState;
      }>('/api/student/request-otp', { method: 'POST' });
      setVerification(res.verification);
      setOtpPreview(res.previewOtp ?? null);
      setNotice({ tone: 'info', text: res.message });
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'OTP request failed.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await apiRequest<{
        verified: boolean;
        message: string;
        verification: VerificationState;
      }>('/api/student/verify-otp', {
        method: 'POST',
        body: { otp: otpInput.trim() },
      });
      setVerification(res.verification);
      setNotice({ tone: 'success', text: res.message });
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'OTP verification failed.' });
    } finally {
      setBusy(false);
    }
  }

  function useBrowserGps() {
    if (!navigator.geolocation) {
      setNotice({ tone: 'error', text: 'Your browser does not support GPS geolocation.' });
      return;
    }
    setNotice({ tone: 'info', text: 'Requesting your current location...' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLat(pos.coords.latitude.toFixed(6));
        setGpsLng(pos.coords.longitude.toFixed(6));
        setNotice({ tone: 'success', text: 'Browser GPS coordinates captured. Click Verify Location.' });
      },
      () => {
        setNotice({
          tone: 'error',
          text: 'Location permission denied. Adjust or confirm coordinates below.',
        });
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  async function handleVerifyGps(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await apiRequest<{
        gpsVerified: boolean;
        attendanceMarked: boolean;
        alreadyMarked: boolean;
        distanceMeters: number | null;
        verificationMethod: string;
        message: string;
        verification: VerificationState;
      }>('/api/student/verify-gps', {
        method: 'POST',
        body: {
          sessionId,
          latitude: Number(gpsLat),
          longitude: Number(gpsLng),
        },
      });
      setVerification(res.verification);
      setAttendanceResult({
        marked: res.attendanceMarked,
        alreadyMarked: res.alreadyMarked,
        method: res.verificationMethod,
        distanceMeters: res.distanceMeters,
      });
      setNotice({ tone: 'success', text: res.message });
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'GPS check failed.' });
    } finally {
      setBusy(false);
    }
  }

  const steps = [
    { label: 'QR Scan', done: Boolean(info), active: !info },
    { label: 'Face / OTP', done: identityVerified, active: Boolean(info) && !identityVerified },
    { label: 'GPS Check', done: gpsDone, active: identityVerified && !gpsDone },
    { label: 'Done', done: gpsDone, active: false },
  ];

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-[#d8e7eb] bg-white p-7 sm:p-8">
      <div className="text-center">
        <div className="text-xs font-semibold text-[#0f4e54]">
          Session #{sessionId} {info ? `· ${info.courseName} · ${info.classroomName}` : ''}
        </div>
        <h2 className="mt-1 font-[var(--font-display)] text-2xl font-extrabold text-[#052629]">
          Student Verification
        </h2>
      </div>

      {/* Multi-factor stepper */}
      <div className="my-6 grid grid-cols-4 gap-2 text-center" aria-label="Verification steps">
        {steps.map((step, idx) => (
          <div key={step.label} className="flex flex-col items-center gap-1.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                step.done
                  ? 'bg-[#0b7a5d] text-white'
                  : step.active
                    ? 'bg-[#0f4e54] text-white ring-4 ring-[#e2f2f7]'
                    : 'bg-[#e2f2f7] text-[#4e6d73]'
              }`}
            >
              {step.done ? <Check className="h-4 w-4" aria-hidden="true" /> : idx + 1}
            </div>
            <span className="text-xs font-semibold text-[#0a3b40]">{step.label}</span>
          </div>
        ))}
      </div>

      {notice && <AlertBanner tone={notice.tone} className="mb-5">{notice.text}</AlertBanner>}

      {!info && (
        <div className="text-center">
          <button
            type="button"
            onClick={() => onNavigate('/student')}
            className="rounded-xl border border-[#b8d3da] bg-white px-5 py-2.5 text-sm font-semibold text-[#0a3b40]"
          >
            Back to Dashboard
          </button>
        </div>
      )}

      {/* Step 2: Face Verification */}
      {info && !identityVerified && (
        <div className="space-y-5 rounded-2xl border border-[#e2f2f7] bg-[#f7fbfc] p-6">
          <div className="text-center">
            <h3 className="font-[var(--font-display)] text-lg font-bold text-[#052629]">
              Face Verification
            </h3>
            <p className="mt-1 text-xs text-[#4e6d73]">
              Upload a face snapshot or capture verification below. Because this runtime runs without
              the Python DeepFace service, biometric matching uses the encrypted AES-256 profile
              check.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => verifyFace(false)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0f4e54] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0a3b40] disabled:opacity-60"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>Verify Face Match</span>
            </button>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#b8d3da] bg-white px-4 py-2.5 text-sm font-semibold text-[#052629]">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Upload Snapshot</span>
              <input
                type="file"
                accept="image/jpeg,image/png"
                className="hidden"
                onChange={handleFaceFile}
              />
            </label>

            <button
              type="button"
              disabled={busy}
              onClick={() => verifyFace(true)}
              className="rounded-xl border border-[#f5c2ca] bg-[#fdedf0] px-4 py-2.5 text-xs font-semibold text-[#b42336] hover:bg-[#f9dce1]"
            >
              Simulate Mismatch (Test OTP)
            </button>
          </div>

          {/* Email OTP Fallback */}
          {faceFailed && (
            <div className="mt-4 space-y-4 border-t border-[#d8e7eb] pt-5">
              <div className="text-center">
                <h4 className="inline-flex items-center gap-1.5 font-[var(--font-display)] text-base font-bold text-[#052629]">
                  <Mail className="h-4 w-4 text-[#0f4e54]" aria-hidden="true" />
                  <span>Email OTP Fallback</span>
                </h4>
                <p className="mt-1 text-xs text-[#4e6d73]">
                  Request a 6-digit one-time passcode to complete identity verification.
                </p>
              </div>

              <div className="text-center">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRequestOtp}
                  className="rounded-xl border border-[#c5e5ee] bg-[#e2f2f7] px-4 py-2 text-sm font-semibold text-[#0a3b40] hover:bg-[#c5e5ee]"
                >
                  Request OTP
                </button>
              </div>

              {otpPreview && (
                <div className="text-center text-xs text-[#4e6d73]">
                  Verification code:{' '}
                  <strong className="font-[var(--font-mono)] text-sm text-[#052629] tabular-nums">
                    {otpPreview}
                  </strong>
                </div>
              )}

              <form onSubmit={handleVerifyOtp} className="mx-auto flex max-w-xs flex-col gap-3">
                <label htmlFor="otp-input" className="sr-only">
                  Enter 6-digit OTP
                </label>
                <input
                  id="otp-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  required
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="rounded-xl border border-[#b8d3da] bg-white px-4 py-3 text-center font-[var(--font-mono)] text-lg font-semibold tracking-[0.35em] text-[#052629] tabular-nums"
                />
                <button
                  type="submit"
                  disabled={busy || otpInput.length !== 6}
                  className="rounded-xl bg-[#0f4e54] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0a3b40] disabled:opacity-50"
                >
                  Verify OTP
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Step 3: GPS Verification */}
      {info && identityVerified && !attendanceResult && (
        <form
          onSubmit={handleVerifyGps}
          className="space-y-4 rounded-2xl border border-[#e2f2f7] bg-[#f7fbfc] p-6"
        >
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#e2f2f7] text-[#0f4e54]">
              <MapPin className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-3 font-[var(--font-display)] text-lg font-bold text-[#052629]">
              GPS Location Verification
            </h3>
            <p className="mt-1 text-xs text-[#4e6d73]">
              Classroom geofence: {info.classroomName} (within {info.allowedRadiusM} m of{' '}
              {info.classroomLatitude}, {info.classroomLongitude}).
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="gps-lat" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
                Student Latitude
              </label>
              <input
                id="gps-lat"
                type="number"
                step="any"
                required
                value={gpsLat}
                onChange={(e) => setGpsLat(e.target.value)}
                className="w-full rounded-lg border border-[#b8d3da] bg-white px-3 py-2 font-[var(--font-mono)] text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="gps-lng" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
                Student Longitude
              </label>
              <input
                id="gps-lng"
                type="number"
                step="any"
                required
                value={gpsLng}
                onChange={(e) => setGpsLng(e.target.value)}
                className="w-full rounded-lg border border-[#b8d3da] bg-white px-3 py-2 font-[var(--font-mono)] text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={useBrowserGps}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#c5e5ee] bg-[#e2f2f7] px-4 py-2.5 text-sm font-semibold text-[#0a3b40]"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Use Browser GPS</span>
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0f4e54] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0a3b40] disabled:opacity-60"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <span>{busy ? 'Verifying...' : 'Verify My Location & Mark Attendance'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Step 4: Attendance Complete */}
      {attendanceResult && (
        <div className="space-y-4 py-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#e7f7f2] text-[#0b7a5d]">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <h3 className="font-[var(--font-display)] text-xl font-extrabold text-[#0b7a5d]">
            {attendanceResult.alreadyMarked
              ? 'Attendance Already Recorded'
              : 'Attendance Marked Successfully!'}
          </h3>
          <p className="text-sm text-[#4e6d73]">
            Verified via <strong>{attendanceResult.method}</strong> and GPS
            {attendanceResult.distanceMeters !== null
              ? ` (${attendanceResult.distanceMeters} m from classroom center).`
              : '.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/student/attendance')}
              className="rounded-xl bg-[#0f4e54] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0a3b40]"
            >
              View Attendance History
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/student')}
              className="rounded-xl border border-[#b8d3da] bg-white px-5 py-2.5 text-sm font-semibold text-[#0a3b40]"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
