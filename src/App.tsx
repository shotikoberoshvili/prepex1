/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarDays, Flame, Mail, Menu, TrendingUp, User as UserIcon, X } from 'lucide-react';
import { apiRequest, setAuthToken } from './lib/api';
import type { AppRoute, AuthUser, ComponentKey, DashboardData } from './types/prepex';
import type { StudyItemType } from './types/studyItems';
import type { CurriculumTrack } from './types/curriculum';
import { PrepexLogo } from './components/BrandAssets';
import { AuthModal } from './components/AuthModal';
import { DashboardView } from './components/DashboardView';
import { LibraryView } from './components/LibraryView';
import { ExamView } from './components/ExamView';
import { AboutView } from './components/AboutView';
import { ContactView } from './components/ContactView';
import { ProfileView } from './components/ProfileView';
import type { ProfileSectionKey } from './components/ProfileView';
import { AdminPanel } from './components/AdminPanel';
import { PipoWidget } from './components/PipoWidget';

interface NavOptions {
  workId?: string;
  chapterId?: string;
  componentKey?: ComponentKey;
  practiceModuleId?: string;
  libraryTab?: 'works' | 'theory' | StudyItemType;
  examMode?: 'full' | 'focused' | 'legacy';
  examTrack?: CurriculumTrack;
  profileSection?: ProfileSectionKey;
}

interface PendingNav {
  target: AppRoute;
  opts?: NavOptions;
}

const PROTECTED_ROUTES: ReadonlySet<AppRoute> = new Set([
  'library',
  'practice',
  'exam',
  'profile',
  'admin',
]);

function resolveLocationTarget(pathname: string, hash: string): PendingNav | null {
  const p = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const h = hash.toLowerCase().replace(/^#\/?/, '');
  const key = h || p.replace(/^\//, '');

  switch (key) {
    case '':
    case 'home':
      return { target: 'home' };
    case 'about':
      return { target: 'about' };
    case 'contact':
      return { target: 'contact' };
    case 'library':
    case 'materials':
      return { target: 'library', opts: { libraryTab: 'works' } };
    case 'terminology':
      return { target: 'library', opts: { libraryTab: 'terminology' } };
    case 'editing':
      return { target: 'exam', opts: { examMode: 'focused', examTrack: 'editing' } };
    case 'comprehension':
      return { target: 'exam', opts: { examMode: 'focused', examTrack: 'comprehension' } };
    case 'practice':
      return { target: 'exam', opts: { examMode: 'focused', examTrack: 'editing' } };
    case 'exam':
    case 'simulation':
      return { target: 'exam', opts: { examMode: 'full' } };
    case 'progress':
      return { target: 'profile', opts: { profileSection: 'progress' } };
    case 'calendar':
      return { target: 'profile', opts: { profileSection: 'calendar' } };
    case 'streak':
      return { target: 'profile', opts: { profileSection: 'streak' } };
    case 'profile':
      return { target: 'profile', opts: { profileSection: 'top' } };
    case 'admin':
      return { target: 'admin' };
    default:
      if (p.startsWith('/admin')) return { target: 'admin' };
      return null;
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [pendingNav, setPendingNav] = useState<PendingNav | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [dashLoading, setDashLoading] = useState(true);

  const [libWorkId, setLibWorkId] = useState<string | null>(null);
  const [libChapterId, setLibChapterId] = useState<string | null>(null);
  const [libCompKey, setLibCompKey] = useState<ComponentKey | null>(null);
  const [libTab, setLibTab] = useState<'works' | 'theory' | StudyItemType>('works');
  const [examInitialMode, setExamInitialMode] = useState<'full' | 'focused' | 'legacy'>('full');
  const [examInitialTrack, setExamInitialTrack] = useState<CurriculumTrack>('editing');
  const [profileSection, setProfileSection] = useState<ProfileSectionKey>('top');
  const [profileSectionNonce, setProfileSectionNonce] = useState(0);

  const didInitialUrlSync = useRef(false);

  const loadDashboard = useCallback(async () => {
    setDashLoading(true);
    try {
      const res = await apiRequest<DashboardData>('/api/dashboard');
      setDashboard(res);
    } catch {
      // Keep previous data cleanly
    } finally {
      setDashLoading(false);
    }
  }, []);

  // Automatically restore authenticated session on page load / refresh via HttpOnly cookie
  useEffect(() => {
    let cancelled = false;
    apiRequest<{ user: AuthUser }>('/api/auth/me')
      .then((res) => {
        if (!cancelled && res?.user) {
          setUser(res.user);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAuthToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setAuthChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (authChecking) return;
    loadDashboard();
  }, [loadDashboard, user?.id, authChecking]);

  const openAuth = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
    setMobileMenuOpen(false);
  }, []);

  const applyNavigation = useCallback(
    (target: AppRoute, opts?: NavOptions, urlPath?: string) => {
      if (target === 'library') {
        setLibWorkId(opts?.workId ?? null);
        setLibChapterId(opts?.chapterId ?? null);
        setLibCompKey(opts?.componentKey ?? null);
        setLibTab(opts?.libraryTab ?? 'works');
      }
      if (target === 'practice') {
        setExamInitialMode('focused');
        if (opts?.examTrack) setExamInitialTrack(opts.examTrack);
        setRoute('exam');
        setMobileMenuOpen(false);
        if (urlPath !== undefined) window.history.replaceState(null, '', urlPath);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (target === 'exam') {
        setExamInitialMode(opts?.examMode ?? 'full');
        if (opts?.examTrack) setExamInitialTrack(opts.examTrack);
      }
      if (target === 'profile') {
        setProfileSection(opts?.profileSection ?? 'top');
        setProfileSectionNonce((n) => n + 1);
      }
      setRoute(target);
      setMobileMenuOpen(false);
      if (urlPath !== undefined) {
        window.history.replaceState(null, '', urlPath);
      }
      if (target !== 'profile' || !opts?.profileSection || opts.profileSection === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    []
  );

  const handleNavigate = useCallback(
    (target: AppRoute, opts?: NavOptions) => {
      if (target === 'admin') {
        if (!user) {
          setPendingNav({ target: 'admin' });
          setRoute('home');
          openAuth('login');
          return;
        }
        if (user.role !== 'admin') {
          setRoute('home');
          window.history.replaceState(null, '', '/');
          return;
        }
      } else if (PROTECTED_ROUTES.has(target) && !user) {
        setPendingNav({ target, opts });
        setRoute('home');
        openAuth('login');
        return;
      }

      let path = '/';
      if (target === 'about') path = '/about';
      else if (target === 'contact') path = '/contact';
      else if (target === 'library') path = opts?.libraryTab === 'terminology' ? '/terminology' : '/library';
      else if (target === 'exam') {
        if (opts?.examMode === 'focused' && opts?.examTrack === 'editing') path = '/editing';
        else if (opts?.examMode === 'focused' && opts?.examTrack === 'comprehension') path = '/comprehension';
        else path = '/exam';
      } else if (target === 'profile') {
        if (opts?.profileSection === 'progress') path = '/progress';
        else if (opts?.profileSection === 'calendar') path = '/calendar';
        else if (opts?.profileSection === 'streak') path = '/streak';
        else path = '/profile';
      } else if (target === 'admin') {
        path = '/admin';
      }

      applyNavigation(target, opts, path);
    },
    [user, openAuth, applyNavigation]
  );

  // Sync direct URL / hash access once initial auth check completes
  useEffect(() => {
    if (authChecking) return;

    const syncFromUrl = () => {
      const resolved = resolveLocationTarget(window.location.pathname, window.location.hash);
      if (!resolved) return;

      if (resolved.target === 'admin') {
        if (!user) {
          setPendingNav(resolved);
          setRoute('home');
          window.history.replaceState(null, '', '/');
          openAuth('login');
        } else if (user.role === 'admin') {
          applyNavigation('admin');
        } else {
          setRoute('home');
          window.history.replaceState(null, '', '/');
        }
        return;
      }

      if (PROTECTED_ROUTES.has(resolved.target) && !user) {
        setPendingNav(resolved);
        setRoute('home');
        window.history.replaceState(null, '', '/');
        openAuth('login');
        return;
      }

      if (resolved.target !== 'home' || didInitialUrlSync.current) {
        applyNavigation(resolved.target, resolved.opts);
      }
    };

    if (!didInitialUrlSync.current) {
      didInitialUrlSync.current = true;
      syncFromUrl();
    }

    window.addEventListener('hashchange', syncFromUrl);
    window.addEventListener('popstate', syncFromUrl);
    return () => {
      window.removeEventListener('hashchange', syncFromUrl);
      window.removeEventListener('popstate', syncFromUrl);
    };
  }, [authChecking, user, openAuth, applyNavigation]);

  function handleOpenSimulationTrack(track: CurriculumTrack) {
    handleNavigate('exam', { examMode: 'focused', examTrack: track });
  }

  async function handleLogout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Proceed cleanly
    }
    setAuthToken(null);
    setUser(null);
    setPendingNav(null);
    setDashboard(null);
    setRoute('home');
    setMobileMenuOpen(false);
    window.history.replaceState(null, '', '/');
    loadDashboard();
  }

  const isHome = route === 'home';

  const navLinkClass = (active: boolean) =>
    `px-2.5 py-2 text-[13px] xl:text-sm font-medium transition whitespace-nowrap shrink-0 border-b-2 ${
      active
        ? 'border-[#347653] text-[#1D4632] font-semibold'
        : 'border-transparent text-[#495B4F] hover:text-[#1D4632] hover:border-[#75B891]/70'
    }`;

  const personalLinkClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap shrink-0 ${
      active
        ? 'bg-[#DCECE0] text-[#1D4632] font-semibold'
        : 'text-[#43584B] hover:bg-[#E6EFE4] hover:text-[#1D4632]'
    }`;

  const memberPrimaryItems: Array<{
    key: string;
    label: string;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      key: 'home',
      label: 'მთავარი',
      active: route === 'home',
      onClick: () => handleNavigate('home'),
    },
    {
      key: 'materials',
      label: 'სასწავლო მასალები',
      active: route === 'library' && libTab !== 'terminology',
      onClick: () => handleNavigate('library', { libraryTab: 'works' }),
    },
    {
      key: 'editing',
      label: 'რედაქტირება',
      active: route === 'exam' && examInitialMode === 'focused' && examInitialTrack === 'editing',
      onClick: () => handleNavigate('exam', { examMode: 'focused', examTrack: 'editing' }),
    },
    {
      key: 'comprehension',
      label: 'ტექსტის გააზრება',
      active: route === 'exam' && examInitialMode === 'focused' && examInitialTrack === 'comprehension',
      onClick: () => handleNavigate('exam', { examMode: 'focused', examTrack: 'comprehension' }),
    },
    {
      key: 'terminology',
      label: 'ტერმინოლოგია',
      active: route === 'library' && libTab === 'terminology',
      onClick: () => handleNavigate('library', { libraryTab: 'terminology' }),
    },
    {
      key: 'simulation',
      label: 'გამოცდის სიმულაცია',
      active: route === 'exam' && examInitialMode === 'full',
      onClick: () => handleNavigate('exam', { examMode: 'full' }),
    },
  ];

  const memberPersonalItems: Array<{
    key: ProfileSectionKey;
    label: string;
    icon: React.FC<{ size?: number; className?: string }>;
    badge?: string;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      key: 'progress',
      label: 'ჩემი პროგრესი',
      icon: TrendingUp,
      active: route === 'profile' && profileSection === 'progress',
      onClick: () => handleNavigate('profile', { profileSection: 'progress' }),
    },
    {
      key: 'calendar',
      label: 'სასწავლო კალენდარი',
      icon: CalendarDays,
      active: route === 'profile' && profileSection === 'calendar',
      onClick: () => handleNavigate('profile', { profileSection: 'calendar' }),
    },
    {
      key: 'streak',
      label: 'სტრიკი',
      icon: Flame,
      badge: `${dashboard?.currentStreak ?? 0}`,
      active: route === 'profile' && profileSection === 'streak',
      onClick: () => handleNavigate('profile', { profileSection: 'streak' }),
    },
    {
      key: 'top',
      label: 'პროფილი',
      icon: UserIcon,
      active: route === 'profile' && profileSection === 'top',
      onClick: () => handleNavigate('profile', { profileSection: 'top' }),
    },
  ];

  const guestNavItems: Array<{ id: AppRoute; label: string }> = [
    { id: 'home', label: 'მთავარი' },
    { id: 'about', label: 'ჩვენ შესახებ' },
  ];

  return (
    <div className="min-h-screen flex flex-col notebook-bg text-[#213328]">
      {/* Clean Warm-Ivory Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#D6E1D5] bg-[#FAF8F1]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-3 sm:px-6 gap-2 sm:gap-4">
          {/* Brand Lockup — exact existing PREPEX logo */}
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            aria-label="PREPEX"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <PrepexLogo size={34} />
            <span className="font-editorial text-xl font-bold tracking-wide text-[#214C38]">
              PREPEX
            </span>
          </button>

          {/* Desktop Navigation — switches strictly by auth state */}
          <nav className="hidden items-center gap-0.5 xl:gap-1.5 lg:flex" aria-label="მთავარი ნავიგაცია">
            {user
              ? memberPrimaryItems.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.onClick}
                    className={navLinkClass(item.active)}
                  >
                    {item.label}
                  </button>
                ))
              : guestNavItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={navLinkClass(route === item.id)}
                  >
                    {item.label}
                  </button>
                ))}
          </nav>

          {/* Desktop Right Actions */}
          <div className="hidden items-center gap-2 lg:flex shrink-0">
            {user ? (
              <>
                {user.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('admin')}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition whitespace-nowrap ${
                      route === 'admin'
                        ? 'border-[#347653] bg-[#DCECE0] text-[#1D4632]'
                        : 'border-[#CFDEC9] text-[#355342] hover:border-[#347653] hover:text-[#1D4632]'
                    }`}
                  >
                    ადმინი
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleNavigate('profile', { profileSection: 'top' })}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition whitespace-nowrap ${
                    route === 'profile'
                      ? 'bg-[#214C38] text-white'
                      : 'bg-[#347653] text-white hover:bg-[#2B6345]'
                  }`}
                >
                  პროფილი
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl border border-[#CFDEC9] px-3 py-2 text-xs font-medium text-[#46594D] transition hover:bg-[#EEF5EC] hover:text-[#214C38] whitespace-nowrap"
                >
                  გამოსვლა
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="rounded-xl px-3.5 py-2 text-sm font-medium text-[#355342] transition hover:text-[#1D4632] hover:bg-[#EEF5EC] whitespace-nowrap"
                >
                  შესვლა
                </button>
                <button
                  type="button"
                  onClick={() => openAuth('register')}
                  className="rounded-xl bg-[#347653] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#2B6345] whitespace-nowrap shadow-[0_3px_0_#214C38]"
                >
                  რეგისტრაცია
                </button>
              </>
            )}
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            className="rounded-xl p-2 text-[#214C38] hover:bg-[#EEF5EC] transition lg:hidden"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="მენიუ"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {/* Slim Personal Sub-Bar — strictly for authenticated desktop users */}
        {user && (
          <div className="hidden lg:block border-t border-[#E0E9DE] bg-[#F2F6F0]/95">
            <div className="mx-auto flex h-10 max-w-7xl items-center justify-between px-6 gap-4">
              <div className="flex items-center gap-1.5" aria-label="პირადი სივრცე">
                {memberPersonalItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={item.onClick}
                      className={personalLinkClass(item.active)}
                    >
                      <Icon
                        size={13}
                        className={
                          item.key === 'streak' ? 'text-[#C98A2E] shrink-0' : 'text-[#347653] shrink-0'
                        }
                      />
                      <span>{item.label}</span>
                      {item.badge !== undefined && (
                        <span className="ml-0.5 rounded-full bg-[#FDF3E1] border border-[#EED3A1] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#8A5A16] tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] font-medium text-[#5A6E61] truncate">
                {user.firstName} {user.lastName}
              </span>
            </div>
          </div>
        )}

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#D6E1D5] bg-[#FAF8F1] px-4 pb-4 max-h-[calc(100dvh-4rem)] overflow-y-auto lg:hidden animate-prepex-in">
            {user ? (
              <div className="py-2 space-y-4">
                <nav className="flex flex-col space-y-1" aria-label="სასწავლო ნავიგაცია">
                  <div className="px-3.5 pt-1 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C7063]">
                    სწავლა
                  </div>
                  {memberPrimaryItems.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={item.onClick}
                      className={`rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                        item.active
                          ? 'bg-[#347653] text-white'
                          : 'text-[#2C4235] hover:bg-[#EEF5EC]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </nav>

                <nav className="flex flex-col space-y-1 border-t border-[#DCE6DA] pt-3" aria-label="პირადი სივრცე">
                  <div className="px-3.5 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C7063]">
                    პირადი სივრცე
                  </div>
                  {memberPersonalItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={item.onClick}
                        className={`rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition flex items-center justify-between gap-2 ${
                          item.active
                            ? 'bg-[#DCECE0] text-[#1D4632] font-semibold'
                            : 'text-[#2C4235] hover:bg-[#EEF5EC]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          <Icon
                            size={15}
                            className={item.key === 'streak' ? 'text-[#C98A2E]' : 'text-[#347653]'}
                          />
                          {item.label}
                        </span>
                        {item.badge !== undefined && (
                          <span className="rounded-full bg-[#FDF3E1] border border-[#EED3A1] px-2 py-0.5 text-[11px] font-bold text-[#8A5A16] tabular-nums">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {user.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => handleNavigate('admin')}
                      className={`rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                        route === 'admin'
                          ? 'bg-[#214C38] text-white'
                          : 'text-[#214C38] hover:bg-[#EEF5EC]'
                      }`}
                    >
                      ადმინი
                    </button>
                  )}
                </nav>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full rounded-xl border border-[#CFDEC9] bg-white py-2.5 text-sm font-semibold text-[#355342]"
                >
                  გამოსვლა
                </button>
              </div>
            ) : (
              <>
                <nav className="flex flex-col py-2 space-y-1">
                  {guestNavItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`rounded-xl px-3.5 py-3 text-left text-sm font-medium transition ${
                        route === item.id
                          ? 'bg-[#347653] text-white'
                          : 'text-[#2C4235] hover:bg-[#EEF5EC]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </nav>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => openAuth('login')}
                    className="flex-1 rounded-xl border border-[#CFDEC9] bg-white py-2.5 text-sm font-medium text-[#355342]"
                  >
                    შესვლა
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuth('register')}
                    className="flex-1 rounded-xl bg-[#347653] py-2.5 text-sm font-bold text-white"
                  >
                    რეგისტრაცია
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className={`flex-1 w-full ${isHome ? '' : 'mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-8 pb-24 sm:pb-20'}`}>
        {route === 'home' && (
          <DashboardView
            user={user}
            data={dashboard}
            loading={dashLoading}
            onNavigate={handleNavigate}
            onOpenAuth={openAuth}
          />
        )}

        {route === 'practice' && user && (
          <ExamView
            user={user}
            initialMode="focused"
            initialTrack={examInitialTrack}
            onActivityRecorded={loadDashboard}
            onOpenAuth={() => openAuth('login')}
            onNavigate={handleNavigate}
          />
        )}

        {route === 'library' && user && (
          <LibraryView
            user={user}
            initialWorkId={libWorkId}
            initialChapterId={libChapterId}
            initialComponentKey={libCompKey}
            initialTab={libTab}
            onActivityRecorded={loadDashboard}
            onOpenAuth={() => openAuth('login')}
            onOpenSimulationTrack={handleOpenSimulationTrack}
          />
        )}

        {route === 'exam' && user && (
          <ExamView
            user={user}
            initialMode={examInitialMode}
            initialTrack={examInitialTrack}
            onActivityRecorded={loadDashboard}
            onOpenAuth={() => openAuth('login')}
            onNavigate={handleNavigate}
          />
        )}

        {route === 'about' && <AboutView onNavigate={(r) => handleNavigate(r)} />}

        {route === 'contact' && <ContactView user={user} onNavigate={(r) => handleNavigate(r)} />}

        {route === 'profile' && user && (
          <ProfileView
            user={user}
            dashboard={dashboard}
            initialSection={profileSection}
            sectionRequestId={profileSectionNonce}
            onUserUpdated={(u) => {
              setUser(u);
              loadDashboard();
            }}
            onLogout={handleLogout}
            onOpenAuth={() => openAuth('login')}
            onOpenAdmin={() => handleNavigate('admin')}
          />
        )}

        {route === 'admin' && user?.role === 'admin' && (
          <AdminPanel
            user={user}
            onDataChanged={loadDashboard}
            onOpenAuth={() => openAuth('login')}
          />
        )}
      </main>

      {/* Warm Sage-Cream Botanical Footer */}
      <footer
        className={`relative overflow-hidden bg-[#EAF2E8] text-[#213328] border-t border-[#CFDEC9] ${
          isHome ? '' : 'mt-16'
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 right-12 h-72 w-72 rounded-full bg-[#B9DEC2]/45 blur-3xl"
        />
        <div className="relative mx-auto grid max-w-7xl gap-8 sm:gap-10 px-4 py-10 sm:py-14 sm:px-6 md:grid-cols-12">
          {/* Brand Summary */}
          <div className={`${user ? 'md:col-span-4' : 'md:col-span-6'} space-y-4`}>
            <div className="flex items-center gap-2.5">
              <PrepexLogo size={38} />
              <span className="font-editorial text-xl font-bold tracking-wide text-[#214C38]">
                PREPEX
              </span>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-[#4E6155]">
              ქართული ენისა და ლიტერატურის თანამედროვე საგანმანათლებლო სამყარო აბიტურიენტებისთვის — სასწავლო მასალები, აუდიოწიგნები, გამოცდის სიმულაცია და PIPO.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="mailto:infoprepex@gmail.com"
                aria-label="ელ. ფოსტა: infoprepex@gmail.com"
                className="inline-flex items-center gap-2 rounded-xl border border-[#C9D9C6] bg-[#FFFDF7] px-3.5 py-2 text-xs font-medium text-[#214C38] transition hover:border-[#347653] hover:bg-white break-all"
              >
                <Mail size={14} className="shrink-0" />
                <span>infoprepex@gmail.com</span>
              </a>
              <a
                href="https://www.facebook.com/profile.php?id=61597825857546"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="PREPEX Facebook-ზე"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9D9C6] bg-[#FFFDF7] px-3.5 py-2 text-xs font-medium text-[#214C38] transition hover:border-[#347653] hover:bg-white"
              >
                <span>Facebook</span>
              </a>
              <a
                href="https://www.instagram.com/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="PREPEX Instagram-ზე"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9D9C6] bg-[#FFFDF7] px-3.5 py-2 text-xs font-medium text-[#214C38] transition hover:border-[#347653] hover:bg-white"
              >
                <span>Instagram</span>
              </a>
            </div>
          </div>

          {user ? (
            <>
              {/* Column 1: Platform Navigation */}
              <div className="md:col-span-2">
                <p className="text-xs font-bold tracking-[0.14em] text-[#347653] mb-3.5">
                  პლატფორმა
                </p>
                <ul className="space-y-2.5 text-sm text-[#43564A]">
                  <li>
                    <button type="button" onClick={() => handleNavigate('home')} className="hover:text-[#1D4632] transition">
                      მთავარი
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => handleNavigate('library', { libraryTab: 'works' })} className="hover:text-[#1D4632] transition">
                      სასწავლო მასალები
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => handleNavigate('exam', { examMode: 'full' })} className="hover:text-[#1D4632] transition">
                      გამოცდის სიმულაცია
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => handleNavigate('about')} className="hover:text-[#1D4632] transition">
                      ჩვენ შესახებ
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => handleNavigate('contact')} className="hover:text-[#1D4632] transition">
                      კონტაქტი
                    </button>
                  </li>
                </ul>
              </div>

              {/* Column 2: Learning Directions */}
              <div className="md:col-span-3">
                <p className="text-xs font-bold tracking-[0.14em] text-[#347653] mb-3.5">
                  სწავლის მიმართულებები
                </p>
                <ul className="space-y-2.5 text-sm text-[#43564A]">
                  <li>
                    <button
                      type="button"
                      onClick={() => handleNavigate('library', { libraryTab: 'terminology' })}
                      className="hover:text-[#1D4632] transition"
                    >
                      ტერმინოლოგია
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => handleOpenSimulationTrack('editing')}
                      className="hover:text-[#1D4632] transition"
                    >
                      ტექსტის რედაქტირება (16 ქ.)
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => handleOpenSimulationTrack('comprehension')}
                      className="hover:text-[#1D4632] transition"
                    >
                      ტექსტის გააზრება (12 ქ.)
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => handleOpenSimulationTrack('essay')}
                      className="hover:text-[#1D4632] transition"
                    >
                      თემის წერა (32 ქ.)
                    </button>
                  </li>
                </ul>
              </div>

              {/* Column 3: Personal Quick-Access */}
              <div className="md:col-span-3 space-y-2.5">
                <p className="text-xs font-bold tracking-[0.14em] text-[#347653] mb-3.5">
                  პირადი სივრცე
                </p>
                <button
                  type="button"
                  onClick={() => handleNavigate('profile', { profileSection: 'progress' })}
                  className="w-full rounded-xl border border-[#C6D8C3] bg-[#FFFDF7] px-4 py-2.5 text-left text-xs font-bold text-[#214C38] transition hover:border-[#347653] hover:bg-white"
                >
                  ჩემი პროგრესი
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('profile', { profileSection: 'calendar' })}
                  className="w-full rounded-xl border border-[#C6D8C3] bg-[#FFFDF7] px-4 py-2.5 text-left text-xs font-bold text-[#214C38] transition hover:border-[#347653] hover:bg-white"
                >
                  სასწავლო კალენდარი
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('profile', { profileSection: 'top' })}
                  className="w-full rounded-xl bg-[#347653] px-4 py-2.5 text-left text-xs font-bold text-white transition hover:bg-[#2B6345]"
                >
                  პროფილი
                </button>
                {user.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('admin')}
                    className="w-full rounded-xl border border-[#347653]/40 bg-[#DCECE0] px-4 py-2.5 text-left text-xs font-bold text-[#214C38] transition hover:bg-[#347653] hover:text-white"
                  >
                    ადმინისტრატორის პანელი
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="md:col-span-3">
                <p className="text-xs font-bold tracking-[0.14em] text-[#347653] mb-3.5">
                  ნავიგაცია
                </p>
                <ul className="space-y-2.5 text-sm text-[#43564A]">
                  <li>
                    <button type="button" onClick={() => handleNavigate('home')} className="hover:text-[#1D4632] transition">
                      მთავარი
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => handleNavigate('about')} className="hover:text-[#1D4632] transition">
                      ჩვენ შესახებ
                    </button>
                  </li>
                </ul>
              </div>
              <div className="md:col-span-3 space-y-2.5">
                <p className="text-xs font-bold tracking-[0.14em] text-[#347653] mb-3.5">
                  შეუერთდი PREPEX-ს
                </p>
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="w-full rounded-xl border border-[#C6D8C3] bg-[#FFFDF7] px-4 py-2.5 text-left text-xs font-bold text-[#214C38] transition hover:border-[#347653] hover:bg-white"
                >
                  შესვლა
                </button>
                <button
                  type="button"
                  onClick={() => openAuth('register')}
                  className="w-full rounded-xl bg-[#347653] px-4 py-2.5 text-left text-xs font-bold text-white transition hover:bg-[#2B6345]"
                >
                  რეგისტრაცია
                </button>
              </div>
            </>
          )}
        </div>
        <div className="border-t border-[#D1DFCE]">
          <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 text-xs text-[#596B60]">
            © {new Date().getFullYear()} PREPEX · ქართული ენისა და ლიტერატურის საგანმანათლებლო პლატფორმა
          </div>
        </div>
      </footer>

      {/* Auth Modal */}
      <AuthModal
        open={authModalOpen}
        initialMode={authMode}
        onClose={() => {
          setAuthModalOpen(false);
        }}
        onSuccess={(u) => {
          setUser(u);
          setAuthModalOpen(false);
          loadDashboard();

          if (pendingNav) {
            const target = pendingNav.target;
            const opts = pendingNav.opts;
            setPendingNav(null);
            if (target === 'admin' && u.role !== 'admin') {
              applyNavigation('home', undefined, '/');
            } else {
              handleNavigateAfterAuth(target, opts);
            }
            return;
          }

          if (u.role === 'admin') {
            applyNavigation('admin', undefined, '/admin');
          } else if (route === 'admin') {
            applyNavigation('home', undefined, '/');
          }
        }}
      />

      {/* Original PIPO AI Assistant Widget */}
      <PipoWidget user={user} onNavigate={handleNavigate} />
    </div>
  );

  function handleNavigateAfterAuth(target: AppRoute, opts?: NavOptions) {
    let path = '/';
    if (target === 'about') path = '/about';
    else if (target === 'contact') path = '/contact';
    else if (target === 'library') path = opts?.libraryTab === 'terminology' ? '/terminology' : '/library';
    else if (target === 'exam') {
      if (opts?.examMode === 'focused' && opts?.examTrack === 'editing') path = '/editing';
      else if (opts?.examMode === 'focused' && opts?.examTrack === 'comprehension') path = '/comprehension';
      else path = '/exam';
    } else if (target === 'profile') {
      if (opts?.profileSection === 'progress') path = '/progress';
      else if (opts?.profileSection === 'calendar') path = '/calendar';
      else if (opts?.profileSection === 'streak') path = '/streak';
      else path = '/profile';
    } else if (target === 'admin') {
      path = '/admin';
    }
    applyNavigation(target, opts, path);
  }
}
