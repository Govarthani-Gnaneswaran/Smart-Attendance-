import { useCallback, useEffect, useState } from 'react';
import type { PublicUser } from './types';
import { apiRequest, setAuthToken, setUnauthorizedHandler } from './lib/api';
import { logOutFirebase } from './lib/firebase';
import { PortalShell } from './components/PortalShell';
import { LandingPage, LoginPage, StudentRegisterPage } from './components/PublicPages';
import { AdminPortal } from './components/AdminPortal';
import { LecturerPortal } from './components/LecturerPortal';
import { StudentPortal } from './components/StudentPortal';

function getPageMeta(path: string): { title: string; subtitle: string } {
  if (path.startsWith('/admin/students')) {
    return { title: 'Student Management', subtitle: 'Add, update, remove, and enroll students' };
  }
  if (path.startsWith('/admin/lecturers')) {
    return { title: 'Lecturer Management', subtitle: 'Manage faculty member accounts' };
  }
  if (path.startsWith('/admin/courses')) {
    return { title: 'Course Management', subtitle: 'Create courses and assign lecturers' };
  }
  if (path.startsWith('/admin/classrooms')) {
    return {
      title: 'Classroom Management',
      subtitle: 'Configure GPS coordinates and geofence radius limits',
    };
  }
  if (path.startsWith('/admin/sessions')) {
    return { title: 'Class Sessions', subtitle: 'Schedule sessions linked to courses and rooms' };
  }
  if (path.startsWith('/admin/attendance')) {
    return { title: 'Attendance Records', subtitle: 'University-wide verification logs' };
  }
  if (path.startsWith('/admin')) {
    return { title: 'Admin Dashboard', subtitle: 'University attendance control center' };
  }
  if (path.startsWith('/lecturer/sessions') || path.startsWith('/lecturer/course/')) {
    return {
      title: 'Sessions & Dynamic QR',
      subtitle: 'Generate 30-second expiring QR codes for live attendance',
    };
  }
  if (path.startsWith('/lecturer/attendance')) {
    return { title: 'Attendance Records', subtitle: 'Verified logs for your assigned courses' };
  }
  if (path.startsWith('/lecturer')) {
    return {
      title: 'Lecturer Dashboard',
      subtitle: 'Manage assigned courses, QR sessions, and attendance',
    };
  }
  if (path.startsWith('/student/attendance')) {
    return {
      title: 'My Attendance History',
      subtitle: 'Personal attendance summary and verification log',
    };
  }
  if (path.startsWith('/student/face-register')) {
    return { title: 'Face Registration', subtitle: 'Enroll your encrypted biometric profile' };
  }
  if (path.startsWith('/student/scan-qr')) {
    return { title: 'QR Code Check-In', subtitle: 'Validating session token' };
  }
  if (path.startsWith('/student/verify-face')) {
    return {
      title: 'Identity & GPS Verification',
      subtitle: 'Multi-factor attendance check-in',
    };
  }
  return {
    title: 'Student Dashboard',
    subtitle: 'Track attendance and complete biometric check-ins',
  };
}

export default function App() {
  const [locationState, setLocationState] = useState(() => ({
    pathname: window.location.pathname,
    search: window.location.search,
  }));
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);

  const navigate = useCallback((href: string) => {
    const url = new URL(href, window.location.origin);
    if (url.pathname + url.search !== window.location.pathname + window.location.search) {
      window.history.pushState({}, '', url.pathname + url.search);
    }
    setLocationState({ pathname: url.pathname, search: url.search });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<{ user: PublicUser | null; token?: string | null }>(
        '/api/auth/me',
      );
      setAuthToken(res.token ?? null);
      setUser(res.user);
    } catch {
      setAuthToken(null);
      setUser(null);
    } finally {
      setAuthLoaded(true);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      navigate('/login?expired=1');
    });
    void refreshUser();
    const onPop = () => {
      setLocationState({
        pathname: window.location.pathname,
        search: window.location.search,
      });
    };
    window.addEventListener('popstate', onPop);
    return () => {
      setUnauthorizedHandler(null);
      window.removeEventListener('popstate', onPop);
    };
  }, [navigate, refreshUser]);

  const handleLogout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout network error
    }
    try {
      await logOutFirebase();
    } catch {
      // Ignore if not signed in via Firebase
    }
    setAuthToken(null);
    setUser(null);
    navigate('/login');
  }, [navigate]);

  const handleLoggedIn = useCallback(
    (loggedInUser: PublicUser, needsFaceRegistration: boolean, token?: string | null) => {
      setAuthToken(token ?? null);
      setUser(loggedInUser);
      if (loggedInUser.role === 'ADMIN') navigate('/admin');
      else if (loggedInUser.role === 'LECTURER') navigate('/lecturer');
      else if (needsFaceRegistration) navigate('/student/face-register');
      else navigate('/student');
    },
    [navigate],
  );

  const { pathname, search } = locationState;

  if (!authLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f3f8fa] text-sm font-medium text-[#4e6d73]">
        Loading SmartAttend...
      </div>
    );
  }

  // Public routes
  if (pathname === '/' || pathname === '') {
    return <LandingPage onNavigate={navigate} user={user} />;
  }
  if (pathname === '/student/register') {
    return <StudentRegisterPage onNavigate={navigate} />;
  }
  if (pathname === '/login') {
    const params = new URLSearchParams(search);
    return (
      <LoginPage
        registeredNotice={params.has('registered')}
        sessionExpiredNotice={params.has('expired')}
        onNavigate={navigate}
        onLoggedIn={handleLoggedIn}
      />
    );
  }

  // Protected routes require matching role
  const requiredRole = pathname.startsWith('/admin')
    ? 'ADMIN'
    : pathname.startsWith('/lecturer')
      ? 'LECTURER'
      : pathname.startsWith('/student')
        ? 'STUDENT'
        : null;

  if (!requiredRole) {
    return <LandingPage onNavigate={navigate} user={user} />;
  }

  if (!user || user.role !== requiredRole) {
    return (
      <LoginPage
        registeredNotice={false}
        onNavigate={navigate}
        onLoggedIn={handleLoggedIn}
      />
    );
  }

  const meta = getPageMeta(pathname);

  return (
    <PortalShell
      user={user}
      path={pathname}
      title={meta.title}
      subtitle={meta.subtitle}
      onNavigate={navigate}
      onLogout={handleLogout}
    >
      {requiredRole === 'ADMIN' && (
        <AdminPortal path={pathname} user={user} onNavigate={navigate} />
      )}
      {requiredRole === 'LECTURER' && (
        <LecturerPortal path={pathname} user={user} onNavigate={navigate} />
      )}
      {requiredRole === 'STUDENT' && (
        <StudentPortal
          path={pathname}
          queryString={search}
          user={user}
          onNavigate={navigate}
          onRefreshUser={refreshUser}
        />
      )}
    </PortalShell>
  );
}
