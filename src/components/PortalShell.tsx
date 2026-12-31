import { useEffect, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Camera,
  CheckSquare,
  GraduationCap,
  LayoutGrid,
  LogOut,
  MapPin,
  Menu,
  QrCode,
  ShieldCheck,
  Users,
  X,
  BarChart3,
} from 'lucide-react';
import type { PublicUser, UserRole } from '../types';
import { getInitials } from '../lib/attendance';

export interface NavItem {
  label: string;
  href: string;
  section: string;
  icon: typeof LayoutGrid;
  activeMatch: (path: string) => boolean;
}

const ADMIN_NAV: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/admin',
    section: 'Overview',
    icon: LayoutGrid,
    activeMatch: (p) => p === '/admin',
  },
  {
    label: 'Students',
    href: '/admin/students',
    section: 'Directory',
    icon: GraduationCap,
    activeMatch: (p) => p.startsWith('/admin/students'),
  },
  {
    label: 'Lecturers',
    href: '/admin/lecturers',
    section: 'Directory',
    icon: Users,
    activeMatch: (p) => p.startsWith('/admin/lecturers'),
  },
  {
    label: 'Courses',
    href: '/admin/courses',
    section: 'Academics',
    icon: BookOpen,
    activeMatch: (p) => p.startsWith('/admin/courses'),
  },
  {
    label: 'Classrooms (GPS)',
    href: '/admin/classrooms',
    section: 'Academics',
    icon: MapPin,
    activeMatch: (p) => p.startsWith('/admin/classrooms'),
  },
  {
    label: 'Class Sessions',
    href: '/admin/sessions',
    section: 'Academics',
    icon: Calendar,
    activeMatch: (p) => p.startsWith('/admin/sessions'),
  },
  {
    label: 'Attendance Records',
    href: '/admin/attendance',
    section: 'Reports',
    icon: CheckSquare,
    activeMatch: (p) => p.startsWith('/admin/attendance'),
  },
];

const LECTURER_NAV: NavItem[] = [
  {
    label: 'My Courses',
    href: '/lecturer',
    section: 'Workspace',
    icon: LayoutGrid,
    activeMatch: (p) => p === '/lecturer',
  },
  {
    label: 'Sessions & QR',
    href: '/lecturer/sessions',
    section: 'Workspace',
    icon: QrCode,
    activeMatch: (p) => p.startsWith('/lecturer/sessions') || p.startsWith('/lecturer/course/'),
  },
  {
    label: 'Attendance Records',
    href: '/lecturer/attendance',
    section: 'Workspace',
    icon: CheckSquare,
    activeMatch: (p) => p.startsWith('/lecturer/attendance'),
  },
];

const STUDENT_NAV: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/student',
    section: 'My Account',
    icon: LayoutGrid,
    activeMatch: (p) => p === '/student',
  },
  {
    label: 'Attendance History',
    href: '/student/attendance',
    section: 'My Account',
    icon: BarChart3,
    activeMatch: (p) => p.startsWith('/student/attendance'),
  },
  {
    label: 'Face Registration',
    href: '/student/face-register',
    section: 'My Account',
    icon: Camera,
    activeMatch: (p) => p.startsWith('/student/face-register'),
  },
];

const ROLE_META: Record<UserRole, { portal: string; subtitle: string; nav: NavItem[] }> = {
  ADMIN: { portal: 'Admin Portal', subtitle: 'System Administrator', nav: ADMIN_NAV },
  LECTURER: { portal: 'Lecturer Portal', subtitle: 'Faculty Member', nav: LECTURER_NAV },
  STUDENT: { portal: 'Student Portal', subtitle: 'Enrolled Student', nav: STUDENT_NAV },
};

interface PortalShellProps {
  user: PublicUser;
  path: string;
  title: string;
  subtitle: string;
  onNavigate: (href: string) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export function BrandMark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'h-9 w-9 rounded-lg' : 'h-10 w-10 rounded-xl';
  const icon = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  return (
    <span
      className={`${box} flex shrink-0 items-center justify-center bg-gradient-to-br from-[#99d1e0] to-[#2c96b0] text-[#052629]`}
    >
      <ShieldCheck className={icon} aria-hidden="true" />
    </span>
  );
}

export function PortalShell({
  user,
  path,
  title,
  subtitle,
  onNavigate,
  onLogout,
  children,
}: PortalShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const meta = ROLE_META[user.role];

  useEffect(() => {
    setSidebarOpen(false);
  }, [path]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const sections: Array<{ name: string; items: NavItem[] }> = [];
  for (const item of meta.nav) {
    let section = sections.find((s) => s.name === item.section);
    if (!section) {
      section = { name: item.section, items: [] };
      sections.push(section);
    }
    section.items.push(item);
  }

  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="min-h-screen bg-[#f3f8fa] text-[#0f292d]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#052629]/50 backdrop-blur-[2px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col bg-gradient-to-b from-[#052629] via-[#0a3b40] to-[#0d4b52] text-white transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#c5e5ee]/15 px-5 py-5">
          <button
            type="button"
            onClick={() => onNavigate(`/${user.role.toLowerCase()}`)}
            className="flex min-w-0 items-center gap-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#99d1e0]"
          >
            <BrandMark />
            <div className="min-w-0">
              <div className="truncate font-[var(--font-display)] text-[1.06rem] font-extrabold leading-tight text-white">
                SmartAttend
              </div>
              <div className="truncate text-[0.72rem] font-medium text-[#99d1e0]">
                {meta.portal}
              </div>
            </div>
          </button>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setSidebarOpen(false)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#c5e5ee] hover:bg-white/10 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3.5 py-4" aria-label={`${meta.portal} Navigation`}>
          {sections.map((section) => (
            <div key={section.name} className="mb-4 last:mb-0">
              <div className="px-3 pb-1.5 text-[0.72rem] font-medium text-[#c5e5ee]/65">
                {section.name}
              </div>
              <div className="flex flex-col gap-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = item.activeMatch(path);
                  return (
                    <a
                      key={item.href}
                      href={item.href}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(item.href);
                      }}
                      className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-[#99d1e0]/20 text-white shadow-[inset_3px_0_0_#99d1e0]'
                          : 'text-white/80 hover:bg-[#c5e5ee]/10 hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-[#99d1e0]' : 'text-white/75'}`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </a>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-[#c5e5ee]/15 p-3.5">
          <div className="mb-2.5 flex items-center gap-3 rounded-xl bg-white/[0.07] px-3 py-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#c5e5ee] text-xs font-extrabold text-[#052629]">
              {getInitials(user.name)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-white">{user.name}</div>
              <div className="truncate text-xs text-[#99d1e0]">{meta.subtitle}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#c5e5ee]/20 bg-white/10 px-3.5 py-2.5 text-sm font-semibold text-white transition-colors hover:border-[#f5c2ca]/50 hover:bg-[#b42336]/30"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="print-full flex min-h-screen flex-col lg:pl-[264px]">
        <header className="no-print sticky top-0 z-20 flex h-[68px] items-center justify-between gap-4 border-b border-[#d8e7eb] bg-white/95 px-4 backdrop-blur-md sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setSidebarOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#d8e7eb] bg-white text-[#0a3b40] hover:bg-[#f2f9fb] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-[var(--font-display)] text-lg font-extrabold text-[#052629] sm:text-[1.16rem]">
                {title}
              </h1>
              <p className="hidden truncate text-xs text-[#4e6d73] sm:block">{subtitle}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3 text-xs font-medium text-[#4e6d73]">
            <span className="hidden whitespace-nowrap md:inline">{todayLabel}</span>
            <span aria-hidden="true" className="hidden text-[#b8d3da] md:inline">
              ·
            </span>
            <span className="whitespace-nowrap font-semibold text-[#0a3b40]">
              {user.role === 'ADMIN' ? 'Admin' : user.role === 'LECTURER' ? 'Lecturer' : 'Student'}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-7 sm:py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
