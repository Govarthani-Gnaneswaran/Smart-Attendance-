import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Lock,
  Mail,
  MapPin,
  QrCode,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { PublicUser, UserRole } from '../types';
import { apiRequest } from '../lib/api';
import { signInWithGoogle } from '../lib/firebase';
import { AlertBanner } from './AlertBanner';
import { BrandMark } from './PortalShell';

export function LandingPage({
  onNavigate,
  user,
}: {
  onNavigate: (href: string) => void;
  user: PublicUser | null;
}) {
  return (
    <div className="min-h-screen bg-[#f3f8fa] text-[#0f292d]">
      <header className="sticky top-0 z-20 border-b border-[#d8e7eb] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-6">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap font-[var(--font-display)] text-lg font-extrabold text-[#052629]"
          >
            <BrandMark size="sm" />
            <span>SmartAttend</span>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#4e6d73] md:flex">
            <a href="#pipeline" className="whitespace-nowrap transition-colors hover:text-[#052629]">
              Verification
            </a>
            <a href="#features" className="whitespace-nowrap transition-colors hover:text-[#052629]">
              Security Layers
            </a>
            <a
              href="/student/register"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/student/register');
              }}
              className="whitespace-nowrap transition-colors hover:text-[#052629]"
            >
              Student Register
            </a>
          </nav>

          <button
            type="button"
            onClick={() => onNavigate(user ? `/${user.role.toLowerCase()}` : '/login')}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#0f4e54] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0a3b40]"
          >
            <span>{user ? 'Open Dashboard' : 'Sign In'}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <section className="relative overflow-hidden bg-gradient-to-br from-[#052629] via-[#0f4e54] to-[#1b7e86] px-6 py-16 text-white sm:py-24">
        <div
          className="pointer-events-none absolute -right-28 -top-36 h-[460px] w-[460px] rounded-full bg-[radial-gradient(circle,rgba(153,209,224,0.26)_0%,transparent_66%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-32 left-10 h-[340px] w-[340px] rounded-full bg-[radial-gradient(circle,rgba(226,242,247,0.14)_0%,transparent_70%)]"
          aria-hidden="true"
        />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <p className="mb-3 text-xs font-semibold tracking-wide text-[#c5e5ee]">
              Multi-factor university attendance security
            </p>
            <h1 className="max-w-xl text-balance font-[var(--font-display)] text-4xl font-extrabold leading-[1.1] text-white sm:text-5xl">
              Secure, effortless university attendance.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-[#e2f2f7]/90 sm:text-lg">
              Combine dynamic 30-second QR codes, encrypted biometric verification, Email OTP
              fallback, and live classroom GPS geofencing in one unified campus platform.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate(user ? `/${user.role.toLowerCase()}` : '/login')}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-white px-6 py-3 text-sm font-semibold text-[#0a3b40] transition-colors hover:bg-[#e2f2f7]"
              >
                <span>Open Portal Login</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/student/register')}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-[#e2f2f7]/40 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/20"
              >
                Register as Student
              </button>
            </div>
          </div>

          <div
            id="pipeline"
            className="rounded-2xl border border-[#e2f2f7]/25 bg-white/10 p-6 backdrop-blur-md"
          >
            <div className="mb-4 flex items-center justify-between text-xs font-semibold text-[#c5e5ee]">
              <span>Verification Pipeline</span>
              <span>3-Step Check-In</span>
            </div>

            <div className="space-y-3">
              {[
                {
                  step: '01',
                  title: 'Dynamic QR Code',
                  desc: 'Auto-expiring 30-second session token',
                },
                {
                  step: '02',
                  title: 'Biometric Face or Email OTP',
                  desc: 'Encrypted matching with 6-digit OTP fallback',
                },
                {
                  step: '03',
                  title: 'Live GPS Classroom Check',
                  desc: 'Confirms presence inside the allowed radius',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="flex items-center gap-4 rounded-xl bg-white px-4 py-3.5 text-[#052629]"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#e2f2f7] font-[var(--font-mono)] text-xs font-semibold text-[#0f4e54] tabular-nums">
                    {item.step}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#052629]">{item.title}</div>
                    <div className="text-xs text-[#4e6d73]">{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-balance font-[var(--font-display)] text-2xl font-extrabold text-[#052629] sm:text-3xl">
            Built for Administrators, Lecturers &amp; Students
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#4e6d73] sm:text-base">
            Every attendance record is verified through layered checks to prevent proxy check-ins
            and keep reports accurate.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: QrCode,
              title: '30-Second Dynamic QR',
              desc: 'Lecturers issue short-lived QR tokens tied to a specific class session to stop screenshot sharing.',
            },
            {
              icon: Camera,
              title: 'Encrypted Biometrics',
              desc: 'Student face profiles are encrypted with AES-256-GCM before storage and checked during check-in.',
            },
            {
              icon: MapPin,
              title: 'GPS Geofencing',
              desc: 'Administrators configure classroom coordinates and radius limits for real-time location validation.',
            },
            {
              icon: Mail,
              title: 'Email OTP Fallback',
              desc: 'When camera lighting is poor or face matching fails, students verify via a 6-digit OTP challenge.',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <article
                key={feat.title}
                className="flex flex-col rounded-2xl border border-[#d8e7eb] bg-white p-6"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#e2f2f7] text-[#0f4e54]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
                  {feat.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4e6d73]">{feat.desc}</p>
              </article>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-[#d8e7eb] bg-white px-6 py-6 text-center text-xs text-[#4e6d73]">
        SmartAttend — University Smart Attendance Management System
      </footer>
    </div>
  );
}

const DEMO_ACCOUNTS: Array<{ label: string; role: UserRole; email: string; password: string }> = [
  { label: 'Admin', role: 'ADMIN', email: 'admin@gmail.com', password: 'Admin123' },
  { label: 'Lecturer', role: 'LECTURER', email: 'lecturer@gmail.com', password: 'Lecturer123' },
  { label: 'Student', role: 'STUDENT', email: 'student@gmail.com', password: 'Student123' },
];

export function LoginPage({
  registeredNotice,
  sessionExpiredNotice,
  onNavigate,
  onLoggedIn,
}: {
  registeredNotice: boolean;
  sessionExpiredNotice?: boolean;
  onNavigate: (href: string) => void;
  onLoggedIn: (user: PublicUser, needsFaceRegistration: boolean, token?: string | null) => void;
}) {
  const [role, setRole] = useState<UserRole | ''>('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!role || !email.trim() || !password) {
      setError('Please select your role and enter both email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiRequest<{
        user: PublicUser;
        token?: string;
        needsFaceRegistration: boolean;
      }>('/api/auth/login', {
        method: 'POST',
        body: { role, email: email.trim(), password },
      });
      onLoggedIn(data.user, data.needsFaceRegistration, data.token ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setError(null);
    setSubmitting(true);
    try {
      const credential = await signInWithGoogle();
      const idToken = await credential.user.getIdToken();
      const response = await fetch('/api/auth/google', {
        method: 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'X-Requested-With': 'SmartAttend',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });
      let data: {
        user?: PublicUser;
        token?: string;
        needsFaceRegistration?: boolean;
        error?: string;
      } = {};
      try {
        data = (await response.json()) as typeof data;
      } catch {
        // Non-JSON error body (e.g., proxy/serverless error page)
      }
      if (!response.ok || !data.user) {
        throw new Error(data.error || `Google sign-in failed (${response.status}).`);
      }
      onLoggedIn(data.user, Boolean(data.needsFaceRegistration), data.token ?? null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (!message.includes('popup-closed-by-user')) {
        setError(message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.06fr_0.94fr]">
      <section className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#052629] via-[#0a3b40] to-[#14636a] p-8 text-white sm:p-12 lg:p-14">
        <div
          className="pointer-events-none absolute -right-28 -top-28 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(153,209,224,0.22)_0%,transparent_68%)]"
          aria-hidden="true"
        />

        <div className="relative">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="mb-10 inline-flex items-center gap-3"
          >
            <BrandMark />
            <div>
              <div className="font-[var(--font-display)] text-lg font-extrabold leading-tight text-white">
                SmartAttend
              </div>
              <div className="text-xs font-medium text-[#99d1e0]">Smart Attendance System</div>
            </div>
          </a>

          <h1 className="max-w-lg text-balance font-[var(--font-display)] text-3xl font-extrabold leading-tight text-white sm:text-4xl">
            Intelligent campus attendance, secured by design.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-[#e2f2f7]/90 sm:text-base">
            Sign in with your university role to manage courses, launch QR attendance sessions,
            verify student presence, and review real-time reports.
          </p>

          <div className="mt-8 grid max-w-md grid-cols-2 gap-3">
            {[
              { icon: QrCode, title: 'Dynamic QR', sub: '30-second expiry' },
              { icon: Camera, title: 'Face Biometrics', sub: 'AES-256 encrypted' },
              { icon: MapPin, title: 'Live GPS', sub: 'Classroom geofence' },
              { icon: Mail, title: 'Email OTP', sub: '6-digit fallback' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-2.5 rounded-xl border border-[#c5e5ee]/20 bg-white/[0.08] p-3.5"
                >
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#c5e5ee]" aria-hidden="true" />
                  <div>
                    <div className="text-xs font-bold text-white">{item.title}</div>
                    <div className="text-[0.72rem] text-[#e2f2f7]/75">{item.sub}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative mt-10 text-xs text-[#e2f2f7]/70">
          Role-Based Campus Portal · Admin · Lecturer · Student
        </p>
      </section>

      <section className="flex items-center justify-center bg-[#f2f9fb] p-6 sm:p-10">
        <div className="w-full max-w-[430px] rounded-2xl border border-[#d8e7eb] bg-white p-8 shadow-sm sm:p-9">
          <h2 className="font-[var(--font-display)] text-2xl font-extrabold text-[#052629]">
            Welcome back
          </h2>
          <p className="mt-1.5 text-sm text-[#4e6d73]">
            Select your role and enter your credentials to continue.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2 border-b border-[#e2f2f7] pb-4 text-xs text-[#4e6d73]">
            <span className="font-medium">Quick fill:</span>
            {DEMO_ACCOUNTS.map((acct) => (
              <button
                key={acct.role}
                type="button"
                onClick={() => {
                  setRole(acct.role);
                  setEmail(acct.email);
                  setPassword(acct.password);
                  setError(null);
                }}
                className="rounded-lg border border-[#c5e5ee] bg-[#f2f9fb] px-2.5 py-1 text-xs font-semibold text-[#0f4e54] transition-colors hover:bg-[#e2f2f7]"
              >
                {acct.label}
              </button>
            ))}
          </div>

          {registeredNotice && (
            <AlertBanner tone="success" className="mt-4">
              Registration successful! Please sign in as Student.
            </AlertBanner>
          )}
          {sessionExpiredNotice && !registeredNotice && (
            <AlertBanner tone="warning" className="mt-4">
              Your session expired. Please sign in again to continue.
            </AlertBanner>
          )}
          {error && (
            <AlertBanner tone="error" className="mt-4">
              {error}
            </AlertBanner>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="login-role" className="mb-1.5 block text-xs font-semibold text-[#0a3b40]">
                Account Role
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#749096]"
                  aria-hidden="true"
                />
                <select
                  id="login-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole | '')}
                  required
                  className="w-full rounded-xl border border-[#d8e7eb] bg-[#f7fbfc] py-2.5 pl-10 pr-3 text-sm text-[#0f292d] focus:border-[#1b7e86] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1b7e86]/15"
                >
                  <option value="">Select Your Role</option>
                  <option value="ADMIN">Admin</option>
                  <option value="LECTURER">Lecturer</option>
                  <option value="STUDENT">Student</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-[#0a3b40]">
                Email Address
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#749096]"
                  aria-hidden="true"
                />
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  required
                  autoComplete="email"
                  className="w-full rounded-xl border border-[#d8e7eb] bg-[#f7fbfc] py-2.5 pl-10 pr-3 text-sm text-[#0f292d] focus:border-[#1b7e86] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1b7e86]/15"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-[#0a3b40]">
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#749096]"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-[#d8e7eb] bg-[#f7fbfc] py-2.5 pl-10 pr-3 text-sm text-[#0f292d] focus:border-[#1b7e86] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1b7e86]/15"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f4e54] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0a3b40] disabled:opacity-60"
            >
              <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <div className="my-4 flex items-center gap-3 text-xs text-[#749096]">
            <span className="h-px flex-1 bg-[#d8e7eb]" />
            <span>or</span>
            <span className="h-px flex-1 bg-[#d8e7eb]" />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleSignIn}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#c5e5ee] bg-[#f2f9fb] px-5 py-2.5 text-sm font-semibold text-[#0a3b40] transition-colors hover:bg-[#e2f2f7] disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4 text-[#0f4e54]" aria-hidden="true" />
            <span>Continue with Google</span>
          </button>

          <div className="mt-6 flex flex-col items-center gap-2 border-t border-[#d8e7eb] pt-5 text-sm text-[#4e6d73]">
            <span>
              New student?{' '}
              <a
                href="/student/register"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/student/register');
                }}
                className="font-semibold text-[#14636a] hover:underline"
              >
                Create Student Account
              </a>
            </span>
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#4e6d73] hover:text-[#052629]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Home</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

export function StudentRegisterPage({
  onNavigate,
}: {
  onNavigate: (href: string) => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim() || password.length < 6) {
      setError('Please enter your name, email address, and a password of at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/auth/register', {
        method: 'POST',
        body: { name: name.trim(), email: email.trim(), password },
      });
      onNavigate('/login?registered=1');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f2f9fb] p-6">
      <div className="w-full max-w-[440px] rounded-2xl border border-[#d8e7eb] bg-white p-8 shadow-sm">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="mb-6 inline-flex items-center gap-2.5 font-[var(--font-display)] text-lg font-extrabold text-[#052629]"
        >
          <BrandMark size="sm" />
          <span>SmartAttend</span>
        </a>

        <h1 className="font-[var(--font-display)] text-2xl font-extrabold text-[#052629]">
          Create student account
        </h1>
        <p className="mt-1.5 text-sm text-[#4e6d73]">
          Register with your university email to enroll your face profile and check in to classes.
        </p>

        {error && (
          <AlertBanner tone="error" className="mt-4">
            {error}
          </AlertBanner>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="reg-name" className="mb-1.5 block text-xs font-semibold text-[#0a3b40]">
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Priya Sharma"
              required
              className="w-full rounded-xl border border-[#d8e7eb] bg-[#f7fbfc] px-3.5 py-2.5 text-sm focus:border-[#1b7e86] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1b7e86]/15"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-xs font-semibold text-[#0a3b40]">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
              required
              className="w-full rounded-xl border border-[#d8e7eb] bg-[#f7fbfc] px-3.5 py-2.5 text-sm focus:border-[#1b7e86] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1b7e86]/15"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-xs font-semibold text-[#0a3b40]">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              minLength={6}
              required
              className="w-full rounded-xl border border-[#d8e7eb] bg-[#f7fbfc] px-3.5 py-2.5 text-sm focus:border-[#1b7e86] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1b7e86]/15"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#0f4e54] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0a3b40] disabled:opacity-60"
          >
            {submitting ? 'Creating account...' : 'Register Account'}
          </button>
        </form>

        <div className="mt-6 border-t border-[#d8e7eb] pt-4 text-center text-sm text-[#4e6d73]">
          Already registered?{' '}
          <a
            href="/login"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/login');
            }}
            className="font-semibold text-[#14636a] hover:underline"
          >
            Sign In
          </a>
        </div>
      </div>
    </div>
  );
}
