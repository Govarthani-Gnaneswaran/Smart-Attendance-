import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckSquare,
  Compass,
  GraduationCap,
  MapPin,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  AttendanceRecord,
  Classroom,
  ClassSession,
  Course,
  PublicUser,
} from '../types';
import { apiRequest } from '../lib/api';
import { formatReadableDate, todayIsoDate } from '../lib/attendance';
import { AlertBanner } from './AlertBanner';

interface AdminPortalProps {
  path: string;
  user: PublicUser;
  onNavigate: (href: string) => void;
}

export function AdminPortal({ path, user, onNavigate }: AdminPortalProps) {
  if (path.startsWith('/admin/students')) return <AdminStudentsView />;
  if (path.startsWith('/admin/lecturers')) return <AdminLecturersView />;
  if (path.startsWith('/admin/courses')) return <AdminCoursesView />;
  if (path.startsWith('/admin/classrooms')) return <AdminClassroomsView />;
  if (path.startsWith('/admin/sessions')) return <AdminSessionsView />;
  if (path.startsWith('/admin/attendance')) return <AdminAttendanceView />;
  return <AdminDashboardView user={user} onNavigate={onNavigate} />;
}

function AdminDashboardView({
  user,
  onNavigate,
}: {
  user: PublicUser;
  onNavigate: (href: string) => void;
}) {
  const [counts, setCounts] = useState<{
    students: number;
    lecturers: number;
    courses: number;
    classrooms: number;
    sessions: number;
    sessionsToday: number;
    attendance: number;
    faceProfiles: number;
  } | null>(null);
  const [recent, setRecent] = useState<AttendanceRecord[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ counts: NonNullable<typeof counts>; recentAttendance: AttendanceRecord[] }>(
      '/api/admin/overview',
    )
      .then((res) => {
        setCounts(res.counts);
        setRecent(res.recentAttendance);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load overview.'));
  }, []);

  const modules = [
    {
      title: 'Student Management',
      desc: 'Add, edit, or remove student accounts and enroll them in university courses.',
      href: '/admin/students',
      action: 'Manage Students',
      icon: GraduationCap,
      stat: counts ? `${counts.students} students` : '—',
    },
    {
      title: 'Lecturer Management',
      desc: 'Create and maintain faculty accounts assigned to courses and live sessions.',
      href: '/admin/lecturers',
      action: 'Manage Lecturers',
      icon: Users,
      stat: counts ? `${counts.lecturers} lecturers` : '—',
    },
    {
      title: 'Course Management',
      desc: 'Create courses, update descriptions, and assign responsible faculty.',
      href: '/admin/courses',
      action: 'Manage Courses',
      icon: BookOpen,
      stat: counts ? `${counts.courses} courses` : '—',
    },
    {
      title: 'Classroom Management',
      desc: 'Register classrooms with live GPS coordinates and allowed geofence radius limits.',
      href: '/admin/classrooms',
      action: 'Manage Classrooms',
      icon: MapPin,
      stat: counts ? `${counts.classrooms} rooms` : '—',
    },
    {
      title: 'Class Session Management',
      desc: 'Schedule sessions linked to courses, lecturers, and geofenced classrooms.',
      href: '/admin/sessions',
      action: 'Manage Sessions',
      icon: Calendar,
      stat: counts ? `${counts.sessions} sessions` : '—',
    },
    {
      title: 'Attendance Records',
      desc: 'Review verified attendance logs, timestamps, statuses, and verification methods.',
      href: '/admin/attendance',
      action: 'View Attendance Records',
      icon: CheckSquare,
      stat: counts ? `${counts.attendance} records` : '—',
    },
  ];

  return (
    <div className="space-y-6">
      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#052629] via-[#0f4e54] to-[#1b7e86] p-7 text-white sm:p-8">
        <div
          className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(153,209,224,0.28)_0%,transparent_70%)]"
          aria-hidden="true"
        />
        <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-[#c5e5ee]">Administration Portal</p>
            <h2 className="mt-1 font-[var(--font-display)] text-2xl font-extrabold text-white sm:text-3xl">
              Welcome, {user.name}
            </h2>
            <p className="mt-2 text-sm text-[#e2f2f7]/90">
              Manage students, lecturers, courses, GPS-enabled classrooms, class sessions, and
              attendance verification records.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('/admin/sessions')}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#0a3b40] hover:bg-[#e2f2f7]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create Session</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/admin/attendance')}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-[#e2f2f7]/40 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
            >
              View Records
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Students', value: counts?.students ?? 0 },
          { label: 'Sessions Today', value: counts?.sessionsToday ?? 0 },
          { label: 'Face Profiles', value: counts?.faceProfiles ?? 0 },
          { label: 'Check-Ins Logged', value: counts?.attendance ?? 0 },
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
            Management Modules
          </h2>
          <span className="text-xs font-medium text-[#4e6d73]">6 modules</span>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <article
                key={mod.href}
                className="flex flex-col rounded-2xl border border-[#d8e7eb] bg-white p-6 transition-shadow hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e2f2f7] text-[#0f4e54]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="text-xs font-medium text-[#4e6d73] tabular-nums">{mod.stat}</span>
                </div>
                <h3 className="mt-4 font-[var(--font-display)] text-base font-bold text-[#052629]">
                  {mod.title}
                </h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-[#4e6d73]">{mod.desc}</p>
                <button
                  type="button"
                  onClick={() => onNavigate(mod.href)}
                  className="mt-5 flex w-full items-center justify-between rounded-xl border border-[#c5e5ee] bg-[#f2f9fb] px-4 py-2.5 text-sm font-semibold text-[#0f4e54] transition-colors hover:border-[#0f4e54] hover:bg-[#0f4e54] hover:text-white"
                >
                  <span>{mod.action}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {recent.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-[#d8e7eb] bg-white">
          <div className="flex items-center justify-between border-b border-[#d8e7eb] px-6 py-4">
            <div>
              <h2 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
                Recent Attendance Activity
              </h2>
              <p className="text-xs text-[#4e6d73]">Latest verified check-ins across all sessions.</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/admin/attendance')}
              className="text-xs font-semibold text-[#14636a] hover:underline"
            >
              View all
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#e2f2f7] bg-[#f2f9fb] text-xs font-semibold text-[#0a3b40]">
                  <th className="px-6 py-3">Student</th>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3">Method</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf4f6]">
                {recent.map((row) => (
                  <tr key={row.attendanceId} className="hover:bg-[#f7fbfc]">
                    <td className="px-6 py-3 font-semibold text-[#052629]">{row.studentName}</td>
                    <td className="px-4 py-3 text-[#4e6d73]">{row.courseName}</td>
                    <td className="px-4 py-3 font-[var(--font-mono)] text-xs text-[#4e6d73] tabular-nums">
                      {row.attendanceDate} · {row.attendanceTime}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-[#0b7a5d]">{row.status}</td>
                    <td className="px-6 py-3 text-xs font-medium text-[#0c6280]">
                      {row.verificationMethod}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function AdminStudentsView() {
  const [students, setStudents] = useState<PublicUser[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [editing, setEditing] = useState<PublicUser | null>(null);
  const [assignCourseMap, setAssignCourseMap] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    const res = await apiRequest<{ students: PublicUser[]; courses: Course[] }>(
      '/api/admin/students',
    );
    setStudents(res.students);
    setCourses(res.courses);
  }, []);

  useEffect(() => {
    load().catch((err) => setNotice({ tone: 'error', text: err.message }));
  }, [load]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    try {
      await apiRequest('/api/admin/students', { method: 'POST', body: form });
      setForm({ name: '', email: '', password: '' });
      setNotice({ tone: 'success', text: 'Student account created successfully.' });
      await load();
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Failed to add student.' });
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setNotice(null);
    try {
      await apiRequest(`/api/admin/students/${editing.userId}`, {
        method: 'PUT',
        body: { name: editing.name, email: editing.email },
      });
      setEditing(null);
      setNotice({ tone: 'success', text: 'Student details updated.' });
      await load();
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  }

  async function handleDelete(student: PublicUser) {
    setNotice(null);
    try {
      await apiRequest(`/api/admin/students/${student.userId}`, { method: 'DELETE' });
      setNotice({ tone: 'success', text: `Deleted ${student.name}.` });
      await load();
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  }

  async function handleAssignCourse(studentId: number) {
    const courseId = Number(assignCourseMap[studentId]);
    if (!courseId) {
      setNotice({ tone: 'error', text: 'Select a course before assigning.' });
      return;
    }
    setNotice(null);
    try {
      await apiRequest('/api/admin/students/assign-course', {
        method: 'POST',
        body: { studentId, courseId },
      });
      setNotice({ tone: 'success', text: 'Course assigned to student.' });
      setAssignCourseMap((prev) => ({ ...prev, [studentId]: '' }));
      await load();
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Assignment failed.' });
    }
  }

  const filtered = students.filter((s) => {
    const q = search.trim().toLowerCase();
    return !q || s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      {notice && <AlertBanner tone={notice.tone}>{notice.text}</AlertBanner>}

      <section className="rounded-2xl border border-[#d8e7eb] bg-white p-6">
        <h2 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
          Add Student Account
        </h2>
        <p className="mt-0.5 text-xs text-[#4e6d73]">
          Create a new student account that can sign in and register their face profile.
        </p>
        <form onSubmit={handleAdd} className="mt-4 grid gap-4 md:grid-cols-4">
          <div>
            <label htmlFor="stu-name" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
              Full Name
            </label>
            <input
              id="stu-name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Rohan Verma"
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-3 py-2 text-sm focus:border-[#1b7e86] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="stu-email" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
              Email
            </label>
            <input
              id="stu-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="rohan@university.edu"
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-3 py-2 text-sm focus:border-[#1b7e86] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="stu-pass" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
              Initial Password
            </label>
            <input
              id="stu-pass"
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="6+ characters"
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-3 py-2 text-sm focus:border-[#1b7e86] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0f4e54] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0a3b40]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Student</span>
            </button>
          </div>
        </form>
      </section>

      {editing && (
        <section className="rounded-2xl border border-[#5bb5ca] bg-[#f2f9fb] p-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
              Edit Student #{editing.userId}
            </h3>
            <button
              type="button"
              aria-label="Cancel edit student"
              onClick={() => setEditing(null)}
              className="rounded-lg p-1 text-[#4e6d73] hover:bg-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <form onSubmit={handleSaveEdit} className="grid gap-4 md:grid-cols-3">
            <input
              aria-label="Edit student name"
              required
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              className="rounded-lg border border-[#b8d3da] bg-white px-3 py-2 text-sm"
            />
            <input
              aria-label="Edit student email"
              type="email"
              required
              value={editing.email}
              onChange={(e) => setEditing({ ...editing, email: e.target.value })}
              className="rounded-lg border border-[#b8d3da] bg-white px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded-lg bg-[#0f4e54] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0a3b40]"
              >
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-[#b8d3da] bg-white px-4 py-2 text-sm font-semibold text-[#0f292d]"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-[#d8e7eb] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d8e7eb] px-6 py-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
              Enrolled Students
            </h2>
            <span className="text-xs font-medium text-[#4e6d73] tabular-nums">
              {filtered.length} {filtered.length === 1 ? 'record' : 'records'}
            </span>
          </div>
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#749096]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search students..."
              aria-label="Search students"
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] py-2 pl-9 pr-3 text-sm focus:border-[#1b7e86] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e2f2f7] bg-[#f2f9fb] text-xs font-semibold text-[#0a3b40]">
                <th className="px-6 py-3">ID</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Courses &amp; Face</th>
                <th className="px-4 py-3">Assign Course</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf4f6]">
              {filtered.map((student) => (
                <tr key={student.userId} className="hover:bg-[#f7fbfc]">
                  <td className="px-6 py-3 font-[var(--font-mono)] text-xs font-semibold text-[#0f4e54] tabular-nums">
                    #{student.userId}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#052629]">{student.name}</div>
                    <div className="text-xs text-[#4e6d73]">{student.email}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#4e6d73]">
                    <span>{student.enrolledCourseIds?.length ?? 0} enrolled</span>
                    <span aria-hidden="true" className="mx-1.5 text-[#b8d3da]">
                      ·
                    </span>
                    <span className={student.faceRegistered ? 'font-semibold text-[#0b7a5d]' : ''}>
                      {student.faceRegistered ? 'Face registered' : 'Face pending'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Select course for ${student.name}`}
                        value={assignCourseMap[student.userId] ?? ''}
                        onChange={(e) =>
                          setAssignCourseMap((prev) => ({
                            ...prev,
                            [student.userId]: e.target.value,
                          }))
                        }
                        className="rounded-lg border border-[#d8e7eb] bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="">Choose course...</option>
                        {courses.map((c) => (
                          <option key={c.courseId} value={c.courseId}>
                            {c.courseName}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleAssignCourse(student.userId)}
                        className="whitespace-nowrap rounded-lg border border-[#c5e5ee] bg-[#e2f2f7] px-3 py-1.5 text-xs font-semibold text-[#0a3b40] hover:bg-[#c5e5ee]"
                      >
                        Assign
                      </button>
                    </div>
                  </td>
                  <td className="px-6 py-3">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        aria-label={`Edit ${student.name}`}
                        onClick={() => setEditing({ ...student })}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#d8e7eb] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0a3b40] hover:bg-[#f2f9fb]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${student.name}`}
                        onClick={() => handleDelete(student)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#f5c2ca] bg-[#fdedf0] px-2.5 py-1.5 text-xs font-semibold text-[#b42336] hover:bg-[#b42336] hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-sm text-[#4e6d73]">
                    No matching students found.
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

function AdminLecturersView() {
  const [lecturers, setLecturers] = useState<Array<PublicUser & { courseCount?: number }>>([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [editing, setEditing] = useState<PublicUser | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    const res = await apiRequest<{ lecturers: Array<PublicUser & { courseCount?: number }> }>(
      '/api/admin/lecturers',
    );
    setLecturers(res.lecturers);
  }, []);

  useEffect(() => {
    load().catch((err) => setNotice({ tone: 'error', text: err.message }));
  }, [load]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    try {
      await apiRequest('/api/admin/lecturers', { method: 'POST', body: form });
      setForm({ name: '', email: '', password: '' });
      setNotice({ tone: 'success', text: 'Lecturer account added.' });
      await load();
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Failed to add lecturer.' });
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setNotice(null);
    try {
      await apiRequest(`/api/admin/lecturers/${editing.userId}`, {
        method: 'PUT',
        body: { name: editing.name, email: editing.email },
      });
      setEditing(null);
      setNotice({ tone: 'success', text: 'Lecturer updated.' });
      await load();
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  }

  async function handleDelete(l: PublicUser) {
    setNotice(null);
    try {
      await apiRequest(`/api/admin/lecturers/${l.userId}`, { method: 'DELETE' });
      setNotice({ tone: 'success', text: `Deleted ${l.name}.` });
      await load();
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  }

  const filtered = lecturers.filter((l) => {
    const q = search.trim().toLowerCase();
    return !q || l.name.toLowerCase().includes(q) || l.email.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      {notice && <AlertBanner tone={notice.tone}>{notice.text}</AlertBanner>}

      <section className="rounded-2xl border border-[#d8e7eb] bg-white p-6">
        <h2 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
          Add Lecturer Account
        </h2>
        <form onSubmit={handleAdd} className="mt-4 grid gap-4 md:grid-cols-4">
          <div>
            <label htmlFor="lec-name" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
              Full Name
            </label>
            <input
              id="lec-name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Dr. Elena Nair"
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-3 py-2 text-sm focus:border-[#1b7e86] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="lec-email" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
              Email
            </label>
            <input
              id="lec-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="elena@university.edu"
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-3 py-2 text-sm focus:border-[#1b7e86] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="lec-pass" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
              Initial Password
            </label>
            <input
              id="lec-pass"
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="6+ characters"
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-3 py-2 text-sm focus:border-[#1b7e86] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0f4e54] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0a3b40]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Lecturer</span>
            </button>
          </div>
        </form>
      </section>

      {editing && (
        <section className="rounded-2xl border border-[#5bb5ca] bg-[#f2f9fb] p-6">
          <form onSubmit={handleSaveEdit} className="grid gap-4 md:grid-cols-3">
            <input
              aria-label="Edit lecturer name"
              required
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              className="rounded-lg border border-[#b8d3da] bg-white px-3 py-2 text-sm"
            />
            <input
              aria-label="Edit lecturer email"
              type="email"
              required
              value={editing.email}
              onChange={(e) => setEditing({ ...editing, email: e.target.value })}
              className="rounded-lg border border-[#b8d3da] bg-white px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded-lg bg-[#0f4e54] px-4 py-2 text-sm font-semibold text-white"
              >
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-[#b8d3da] bg-white px-4 py-2 text-sm font-semibold"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-[#d8e7eb] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d8e7eb] px-6 py-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
              Faculty Directory
            </h2>
            <span className="text-xs font-medium text-[#4e6d73] tabular-nums">
              {filtered.length} records
            </span>
          </div>
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#749096]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lecturers..."
              aria-label="Search lecturers"
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] py-2 pl-9 pr-3 text-sm"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e2f2f7] bg-[#f2f9fb] text-xs font-semibold text-[#0a3b40]">
                <th className="px-6 py-3">ID</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Courses</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf4f6]">
              {filtered.map((l) => (
                <tr key={l.userId} className="hover:bg-[#f7fbfc]">
                  <td className="px-6 py-3 font-[var(--font-mono)] text-xs font-semibold text-[#0f4e54] tabular-nums">
                    #{l.userId}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#052629]">{l.name}</td>
                  <td className="px-4 py-3 text-[#4e6d73]">{l.email}</td>
                  <td className="px-4 py-3 text-[#4e6d73] tabular-nums">{l.courseCount ?? 0} assigned</td>
                  <td className="px-6 py-3">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        aria-label={`Edit ${l.name}`}
                        onClick={() => setEditing({ ...l })}
                        className="rounded-lg border border-[#d8e7eb] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0a3b40]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${l.name}`}
                        onClick={() => handleDelete(l)}
                        className="rounded-lg border border-[#f5c2ca] bg-[#fdedf0] px-2.5 py-1.5 text-xs font-semibold text-[#b42336]"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function AdminCoursesView() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [lecturers, setLecturers] = useState<PublicUser[]>([]);
  const [form, setForm] = useState({ courseName: '', description: '', lecturerId: '' });
  const [editing, setEditing] = useState<Course | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    const res = await apiRequest<{ courses: Course[]; lecturers: PublicUser[] }>(
      '/api/admin/courses',
    );
    setCourses(res.courses);
    setLecturers(res.lecturers);
  }, []);

  useEffect(() => {
    load().catch((err) => setNotice({ tone: 'error', text: err.message }));
  }, [load]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    try {
      await apiRequest('/api/admin/courses', {
        method: 'POST',
        body: { ...form, lecturerId: Number(form.lecturerId) },
      });
      setForm({ courseName: '', description: '', lecturerId: '' });
      setNotice({ tone: 'success', text: 'Course created successfully.' });
      await load();
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Failed to create course.' });
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setNotice(null);
    try {
      await apiRequest(`/api/admin/courses/${editing.courseId}`, {
        method: 'PUT',
        body: {
          courseName: editing.courseName,
          description: editing.description,
          lecturerId: editing.lecturerId,
        },
      });
      setEditing(null);
      setNotice({ tone: 'success', text: 'Course updated.' });
      await load();
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  }

  async function handleDelete(course: Course) {
    setNotice(null);
    try {
      await apiRequest(`/api/admin/courses/${course.courseId}`, { method: 'DELETE' });
      setNotice({ tone: 'success', text: `Deleted ${course.courseName}.` });
      await load();
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  }

  return (
    <div className="space-y-6">
      {notice && <AlertBanner tone={notice.tone}>{notice.text}</AlertBanner>}

      <section className="rounded-2xl border border-[#d8e7eb] bg-white p-6">
        <h2 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
          Create Course
        </h2>
        <form onSubmit={handleAdd} className="mt-4 grid gap-4 md:grid-cols-4">
          <div>
            <label htmlFor="crs-name" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
              Course Name
            </label>
            <input
              id="crs-name"
              required
              value={form.courseName}
              onChange={(e) => setForm({ ...form, courseName: e.target.value })}
              placeholder="e.g. CS410 — Cloud Systems"
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="crs-desc" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
              Description
            </label>
            <input
              id="crs-desc"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Short syllabus summary"
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="crs-lec" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
              Assigned Lecturer
            </label>
            <select
              id="crs-lec"
              required
              value={form.lecturerId}
              onChange={(e) => setForm({ ...form, lecturerId: e.target.value })}
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-3 py-2 text-sm"
            >
              <option value="">Select lecturer...</option>
              {lecturers.map((l) => (
                <option key={l.userId} value={l.userId}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0f4e54] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0a3b40]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Course</span>
            </button>
          </div>
        </form>
      </section>

      {editing && (
        <section className="rounded-2xl border border-[#5bb5ca] bg-[#f2f9fb] p-6">
          <form onSubmit={handleSaveEdit} className="grid gap-4 md:grid-cols-4">
            <input
              aria-label="Edit course name"
              required
              value={editing.courseName}
              onChange={(e) => setEditing({ ...editing, courseName: e.target.value })}
              className="rounded-lg border border-[#b8d3da] bg-white px-3 py-2 text-sm"
            />
            <input
              aria-label="Edit course description"
              value={editing.description}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              className="rounded-lg border border-[#b8d3da] bg-white px-3 py-2 text-sm"
            />
            <select
              aria-label="Edit course lecturer"
              value={editing.lecturerId}
              onChange={(e) => setEditing({ ...editing, lecturerId: Number(e.target.value) })}
              className="rounded-lg border border-[#b8d3da] bg-white px-3 py-2 text-sm"
            >
              {lecturers.map((l) => (
                <option key={l.userId} value={l.userId}>
                  {l.name}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded-lg bg-[#0f4e54] px-4 py-2 text-sm font-semibold text-white"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-[#b8d3da] bg-white px-4 py-2 text-sm font-semibold"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-[#d8e7eb] bg-white">
        <div className="border-b border-[#d8e7eb] px-6 py-4">
          <h2 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
            Existing Courses ({courses.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e2f2f7] bg-[#f2f9fb] text-xs font-semibold text-[#0a3b40]">
                <th className="px-6 py-3">ID</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Lecturer</th>
                <th className="px-4 py-3">Students</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf4f6]">
              {courses.map((c) => (
                <tr key={c.courseId} className="hover:bg-[#f7fbfc]">
                  <td className="px-6 py-3 font-[var(--font-mono)] text-xs font-semibold text-[#0f4e54] tabular-nums">
                    #{c.courseId}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#052629]">{c.courseName}</div>
                    <div className="max-w-md truncate text-xs text-[#4e6d73]">{c.description}</div>
                  </td>
                  <td className="px-4 py-3 text-[#4e6d73]">{c.lecturerName}</td>
                  <td className="px-4 py-3 text-[#4e6d73] tabular-nums">{c.enrolledCount ?? 0} enrolled</td>
                  <td className="px-6 py-3">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditing({ ...c })}
                        className="rounded-lg border border-[#d8e7eb] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0a3b40]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        className="rounded-lg border border-[#f5c2ca] bg-[#fdedf0] px-2.5 py-1.5 text-xs font-semibold text-[#b42336]"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function AdminClassroomsView() {
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [form, setForm] = useState({
    classroomName: '',
    latitude: '',
    longitude: '',
    allowedRadiusM: '100',
  });
  const [notice, setNotice] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(
    null,
  );
  const [locating, setLocating] = useState(false);

  const load = useCallback(async () => {
    const res = await apiRequest<{ classrooms: Classroom[] }>('/api/admin/classrooms');
    setClassrooms(res.classrooms);
  }, []);

  useEffect(() => {
    load().catch((err) => setNotice({ tone: 'error', text: err.message }));
  }, [load]);

  function detectLocation() {
    if (!navigator.geolocation) {
      setNotice({ tone: 'error', text: 'GPS location is not supported in this browser.' });
      return;
    }
    setLocating(true);
    setNotice({ tone: 'info', text: 'Detecting current GPS coordinates...' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        setNotice({
          tone: 'success',
          text: `Location detected (accuracy: ${Math.round(pos.coords.accuracy)} m).`,
        });
        setLocating(false);
      },
      () => {
        setNotice({
          tone: 'error',
          text: 'Unable to access GPS location. You can enter coordinates manually below.',
        });
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    try {
      await apiRequest('/api/admin/classrooms', {
        method: 'POST',
        body: {
          classroomName: form.classroomName.trim(),
          latitude: Number(form.latitude),
          longitude: Number(form.longitude),
          allowedRadiusM: Number(form.allowedRadiusM),
        },
      });
      setForm({ classroomName: '', latitude: '', longitude: '', allowedRadiusM: '100' });
      setNotice({ tone: 'success', text: 'Classroom added successfully!' });
      await load();
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Failed to add classroom.' });
    }
  }

  async function handleDelete(room: Classroom) {
    setNotice(null);
    try {
      await apiRequest(`/api/admin/classrooms/${room.classroomId}`, { method: 'DELETE' });
      setNotice({ tone: 'success', text: `Deleted ${room.classroomName}.` });
      await load();
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  }

  return (
    <div className="space-y-6">
      {notice && <AlertBanner tone={notice.tone}>{notice.text}</AlertBanner>}

      <section className="rounded-2xl border border-[#d8e7eb] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
              Add New Classroom
            </h2>
            <p className="mt-0.5 text-xs text-[#4e6d73]">
              Detect live GPS coordinates from inside the classroom or enter them manually.
            </p>
          </div>
          <button
            type="button"
            disabled={locating}
            onClick={detectLocation}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#c5e5ee] bg-[#e2f2f7] px-3.5 py-2 text-xs font-semibold text-[#0a3b40] hover:bg-[#c5e5ee] disabled:opacity-60"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>{locating ? 'Locating...' : 'Get Current Location'}</span>
          </button>
        </div>

        <form onSubmit={handleAdd} className="mt-5 grid gap-4 md:grid-cols-4">
          <div>
            <label htmlFor="cls-name" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
              Classroom Name
            </label>
            <input
              id="cls-name"
              required
              value={form.classroomName}
              onChange={(e) => setForm({ ...form, classroomName: e.target.value })}
              placeholder="Example: Lab 2"
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="cls-lat" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
              Latitude
            </label>
            <input
              id="cls-lat"
              type="number"
              step="any"
              min={-90}
              max={90}
              required
              value={form.latitude}
              onChange={(e) => setForm({ ...form, latitude: e.target.value })}
              placeholder="12.9716"
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-3 py-2 font-[var(--font-mono)] text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="cls-lng" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
              Longitude
            </label>
            <input
              id="cls-lng"
              type="number"
              step="any"
              min={-180}
              max={180}
              required
              value={form.longitude}
              onChange={(e) => setForm({ ...form, longitude: e.target.value })}
              placeholder="77.5946"
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-3 py-2 font-[var(--font-mono)] text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="cls-rad" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
              Allowed Radius (m)
            </label>
            <input
              id="cls-rad"
              type="number"
              min={1}
              max={5000}
              required
              value={form.allowedRadiusM}
              onChange={(e) => setForm({ ...form, allowedRadiusM: e.target.value })}
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-3 py-2 font-[var(--font-mono)] text-sm tabular-nums"
            />
          </div>
          <div className="md:col-span-4">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f4e54] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0a3b40]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Classroom</span>
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#d8e7eb] bg-white">
        <div className="border-b border-[#d8e7eb] px-6 py-4">
          <h2 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
            Existing Classrooms ({classrooms.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e2f2f7] bg-[#f2f9fb] text-xs font-semibold text-[#0a3b40]">
                <th className="px-6 py-3">ID</th>
                <th className="px-4 py-3">Classroom</th>
                <th className="px-4 py-3">Latitude</th>
                <th className="px-4 py-3">Longitude</th>
                <th className="px-4 py-3">Radius</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf4f6]">
              {classrooms.map((r) => (
                <tr key={r.classroomId} className="hover:bg-[#f7fbfc]">
                  <td className="px-6 py-3 font-[var(--font-mono)] text-xs font-semibold text-[#0f4e54] tabular-nums">
                    #{r.classroomId}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#052629]">{r.classroomName}</td>
                  <td className="px-4 py-3 font-[var(--font-mono)] text-xs text-[#4e6d73] tabular-nums">
                    {r.latitude}
                  </td>
                  <td className="px-4 py-3 font-[var(--font-mono)] text-xs text-[#4e6d73] tabular-nums">
                    {r.longitude}
                  </td>
                  <td className="px-4 py-3 font-[var(--font-mono)] text-xs font-medium text-[#0c6280] tabular-nums">
                    {r.allowedRadiusM} m
                  </td>
                  <td className="px-6 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(r)}
                      className="rounded-lg border border-[#f5c2ca] bg-[#fdedf0] px-2.5 py-1.5 text-xs font-semibold text-[#b42336]"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function AdminSessionsView() {
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [form, setForm] = useState({
    courseId: '',
    classroomId: '',
    sessionDate: todayIsoDate(),
    startTime: '09:00',
    endTime: '10:30',
  });
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    const res = await apiRequest<{
      sessions: ClassSession[];
      courses: Course[];
      classrooms: Classroom[];
    }>('/api/admin/sessions');
    setSessions(res.sessions);
    setCourses(res.courses);
    setClassrooms(res.classrooms);
  }, []);

  useEffect(() => {
    load().catch((err) => setNotice({ tone: 'error', text: err.message }));
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    try {
      await apiRequest('/api/admin/sessions', {
        method: 'POST',
        body: {
          courseId: Number(form.courseId),
          classroomId: Number(form.classroomId),
          sessionDate: form.sessionDate,
          startTime: form.startTime,
          endTime: form.endTime,
        },
      });
      setNotice({ tone: 'success', text: 'Class session created successfully.' });
      await load();
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Failed to create session.' });
    }
  }

  return (
    <div className="space-y-6">
      {notice && <AlertBanner tone={notice.tone}>{notice.text}</AlertBanner>}

      <section className="rounded-2xl border border-[#d8e7eb] bg-white p-6">
        <h2 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
          Schedule Class Session
        </h2>
        <form onSubmit={handleCreate} className="mt-4 grid gap-4 md:grid-cols-5">
          <div>
            <label htmlFor="ses-course" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
              Course
            </label>
            <select
              id="ses-course"
              required
              value={form.courseId}
              onChange={(e) => setForm({ ...form, courseId: e.target.value })}
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-3 py-2 text-sm"
            >
              <option value="">Select course...</option>
              {courses.map((c) => (
                <option key={c.courseId} value={c.courseId}>
                  {c.courseName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ses-room" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
              Classroom (GPS)
            </label>
            <select
              id="ses-room"
              required
              value={form.classroomId}
              onChange={(e) => setForm({ ...form, classroomId: e.target.value })}
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-3 py-2 text-sm"
            >
              <option value="">Select classroom...</option>
              {classrooms.map((r) => (
                <option key={r.classroomId} value={r.classroomId}>
                  {r.classroomName} ({r.allowedRadiusM} m)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ses-date" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
              Session Date
            </label>
            <input
              id="ses-date"
              type="date"
              required
              value={form.sessionDate}
              onChange={(e) => setForm({ ...form, sessionDate: e.target.value })}
              className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="ses-start" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
                Start
              </label>
              <input
                id="ses-start"
                type="time"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-2 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="ses-end" className="mb-1 block text-xs font-semibold text-[#0a3b40]">
                End
              </label>
              <input
                id="ses-end"
                type="time"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="w-full rounded-lg border border-[#d8e7eb] bg-[#f7fbfc] px-2 py-2 text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0f4e54] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0a3b40]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create Session</span>
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#d8e7eb] bg-white">
        <div className="border-b border-[#d8e7eb] px-6 py-4">
          <h2 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
            Scheduled Sessions ({sessions.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e2f2f7] bg-[#f2f9fb] text-xs font-semibold text-[#0a3b40]">
                <th className="px-6 py-3">ID</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Lecturer</th>
                <th className="px-4 py-3">Classroom</th>
                <th className="px-6 py-3">Schedule</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf4f6]">
              {sessions.map((s) => (
                <tr key={s.sessionId} className="hover:bg-[#f7fbfc]">
                  <td className="px-6 py-3 font-[var(--font-mono)] text-xs font-semibold text-[#0f4e54] tabular-nums">
                    #{s.sessionId}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#052629]">{s.courseName}</td>
                  <td className="px-4 py-3 text-[#4e6d73]">{s.lecturerName}</td>
                  <td className="px-4 py-3 text-[#4e6d73]">
                    {s.classroomName} · {s.allowedRadiusM} m
                  </td>
                  <td className="px-6 py-3 font-[var(--font-mono)] text-xs text-[#4e6d73] tabular-nums">
                    {formatReadableDate(s.sessionDate)} · {s.startTime}–{s.endTime}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function AdminAttendanceView() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ attendance: AttendanceRecord[] }>('/api/admin/attendance')
      .then((res) => setRecords(res.attendance))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load records.'));
  }, []);

  const filtered = records.filter((r) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      (r.studentName ?? '').toLowerCase().includes(q) ||
      (r.courseName ?? '').toLowerCase().includes(q) ||
      r.verificationMethod.toLowerCase().includes(q) ||
      r.attendanceDate.includes(q)
    );
  });

  return (
    <div className="space-y-4">
      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <section className="overflow-hidden rounded-2xl border border-[#d8e7eb] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d8e7eb] px-6 py-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-[var(--font-display)] text-base font-bold text-[#052629]">
              Attendance Records
            </h2>
            <span className="text-xs font-medium text-[#4e6d73] tabular-nums">
              {filtered.length} records
            </span>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            <div className="relative w-56">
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#b8d3da] bg-white px-3 py-2 text-xs font-semibold text-[#0a3b40] hover:bg-[#f2f9fb]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e2f2f7] bg-[#f2f9fb] text-xs font-semibold text-[#0a3b40]">
                <th className="px-6 py-3">ID</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Session</th>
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
                    Session #{r.sessionId}
                  </td>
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
                  <td colSpan={7} className="px-6 py-10 text-center text-sm text-[#4e6d73]">
                    No attendance records match your filter.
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
