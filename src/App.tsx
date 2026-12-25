/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Mail, Menu, X } from 'lucide-react';
import { apiRequest, setAuthToken } from './lib/api';
import type { AppRoute, AuthUser, ComponentKey, DashboardData } from './types/prepex';
import type { StudyItemType } from './types/studyItems';
import { PrepexLogo } from './components/BrandAssets';
import { AuthModal } from './components/AuthModal';
import { DashboardView } from './components/DashboardView';
import { PracticeView } from './components/PracticeView';
import { LibraryView } from './components/LibraryView';
import { ExamView } from './components/ExamView';
import { AboutView } from './components/AboutView';
import { ContactView } from './components/ContactView';
import { ProfileView } from './components/ProfileView';
import { AdminPanel } from './components/AdminPanel';
import { PipoWidget } from './components/PipoWidget';

export default function App() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  const [user, setUser] = useState<AuthUser | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [dashLoading, setDashLoading] = useState(true);

  const [libWorkId, setLibWorkId] = useState<string | null>(null);
  const [libChapterId, setLibChapterId] = useState<string | null>(null);
  const [libCompKey, setLibCompKey] = useState<ComponentKey | null>(null);
  const [libTab, setLibTab] = useState<'works' | StudyItemType>('works');
  const [practiceModuleId, setPracticeModuleId] = useState<string | null>(null);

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

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, user?.id]);

  useEffect(() => {
    const syncFromUrl = () => {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      if (path === '/admin' || path.startsWith('/admin/') || hash === '#admin') {
        if (user?.role === 'admin') {
          setRoute('admin');
        } else {
          setRoute('home');
          if (hash === '#admin' || path.startsWith('/admin')) {
            window.history.replaceState(null, '', '/');
          }
          openAuth('login');
        }
      }
    };
    syncFromUrl();
    window.addEventListener('hashchange', syncFromUrl);
    return () => window.removeEventListener('hashchange', syncFromUrl);
  }, [user?.role]);

  function openAuth(mode: 'login' | 'register' = 'login') {
    setAuthMode(mode);
    setAuthModalOpen(true);
    setMobileMenuOpen(false);
  }

  function handleNavigate(
    target: AppRoute,
    opts?: {
      workId?: string;
      chapterId?: string;
      componentKey?: ComponentKey;
      practiceModuleId?: string;
      libraryTab?: 'works' | StudyItemType;
    }
  ) {
    if (target === 'admin' && user?.role !== 'admin') {
      setRoute('home');
      openAuth('login');
      return;
    }
    if (target === 'library') {
      setLibWorkId(opts?.workId ?? null);
      setLibChapterId(opts?.chapterId ?? null);
      setLibCompKey(opts?.componentKey ?? null);
      setLibTab(opts?.libraryTab ?? 'works');
    }
    if (target === 'practice') {
      setPracticeModuleId(opts?.practiceModuleId ?? null);
    }
    setRoute(target);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleLogout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Proceed cleanly
    }
    setAuthToken(null);
    setUser(null);
    if (route === 'admin') setRoute('home');
    setMobileMenuOpen(false);
    loadDashboard();
  }

  const navItems: Array<{ id: AppRoute; label: string }> = [
    { id: 'home', label: 'მთავარი' },
    { id: 'library', label: 'მასალები' },
    { id: 'practice', label: 'პრაქტიკა' },
    { id: 'exam', label: 'სიმულაცია' },
    { id: 'about', label: 'ჩვენ შესახებ' },
    { id: 'contact', label: 'კონტაქტი' },
  ];

  const isHome = route === 'home';

  const navLinkClass = (active: boolean) =>
    `px-3 py-2 text-sm font-medium transition whitespace-nowrap shrink-0 border-b-2 ${
      active
        ? 'border-[#347653] text-[#1D4632] font-semibold'
        : 'border-transparent text-[#495B4F] hover:text-[#1D4632] hover:border-[#75B891]/70'
    }`;

  return (
    <div className="min-h-screen flex flex-col notebook-bg text-[#213328]">
      {/* Clean Warm-Ivory Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#D6E1D5] bg-[#FAF8F1]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-3 sm:px-6 gap-3 sm:gap-6">
          {/* Brand Lockup — exact existing PREPEX logo */}
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            aria-label="PREPEX"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white p-1 border border-[#D8E2D7] shadow-xs">
              <PrepexLogo size={28} />
            </span>
            <span className="font-editorial text-xl font-bold tracking-wide text-[#214C38]">
              PREPEX
            </span>
          </button>

          {/* Desktop Navigation — clean single-line links */}
          <nav className="hidden items-center gap-2 lg:flex" aria-label="მთავარი ნავიგაცია">
            {navItems.map((item) => (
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
          <div className="hidden items-center gap-2.5 lg:flex shrink-0">
            {user ? (
              <>
                {user.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('admin')}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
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
                  onClick={() => handleNavigate('profile')}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition whitespace-nowrap ${
                    route === 'profile'
                      ? 'bg-[#214C38] text-white'
                      : 'bg-[#347653] text-white hover:bg-[#2B6345]'
                  }`}
                >
                  ჩემი გვერდი
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl border border-[#CFDEC9] px-3.5 py-2 text-xs font-medium text-[#46594D] transition hover:bg-[#EEF5EC] hover:text-[#214C38] whitespace-nowrap"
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

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#D6E1D5] bg-[#FAF8F1] px-4 pb-4 max-h-[calc(100dvh-4rem)] overflow-y-auto lg:hidden animate-prepex-in">
            <nav className="flex flex-col py-2 space-y-1">
              {navItems.map((item) => (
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
              {user?.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => handleNavigate('admin')}
                  className={`rounded-xl px-3.5 py-3 text-left text-sm font-medium transition ${
                    route === 'admin'
                      ? 'bg-[#214C38] text-white'
                      : 'text-[#214C38] hover:bg-[#EEF5EC]'
                  }`}
                >
                  ადმინი
                </button>
              )}
            </nav>

            <div className="flex gap-2 pt-2">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleNavigate('profile')}
                    className="flex-1 rounded-xl bg-[#347653] py-2.5 text-sm font-bold text-white"
                  >
                    ჩემი გვერდი
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex-1 rounded-xl border border-[#CFDEC9] bg-white py-2.5 text-sm font-medium text-[#355342]"
                  >
                    გამოსვლა
                  </button>
                </>
              ) : (
                <>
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
                </>
              )}
            </div>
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

        {route === 'practice' && (
          <PracticeView
            user={user}
            initialModuleId={practiceModuleId}
            onNavigate={(r) => handleNavigate(r)}
            onActivityRecorded={loadDashboard}
            onOpenAuth={() => openAuth('login')}
          />
        )}

        {route === 'library' && (
          <LibraryView
            user={user}
            initialWorkId={libWorkId}
            initialChapterId={libChapterId}
            initialComponentKey={libCompKey}
            initialTab={libTab}
            onActivityRecorded={loadDashboard}
            onOpenAuth={() => openAuth('login')}
          />
        )}

        {route === 'exam' && (
          <ExamView
            user={user}
            onActivityRecorded={loadDashboard}
            onOpenAuth={() => openAuth('login')}
          />
        )}

        {route === 'about' && <AboutView onNavigate={(r) => handleNavigate(r)} />}

        {route === 'contact' && <ContactView user={user} onNavigate={(r) => handleNavigate(r)} />}

        {route === 'profile' && (
          <ProfileView
            user={user}
            dashboard={dashboard}
            onUserUpdated={(u) => {
              setUser(u);
              loadDashboard();
            }}
            onLogout={handleLogout}
            onOpenAuth={() => openAuth('login')}
            onOpenAdmin={() => handleNavigate('admin')}
          />
        )}

        {route === 'admin' && (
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
          <div className="md:col-span-4 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1 border border-[#D6E1D5]">
                <PrepexLogo size={30} />
              </span>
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

          {/* Column 1: Platform Navigation */}
          <div className="md:col-span-2">
            <p className="text-xs font-bold tracking-[0.14em] text-[#347653] mb-3.5">
              პლატფორმა
            </p>
            <ul className="space-y-2.5 text-sm text-[#43564A]">
              {navItems.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className="hover:text-[#1D4632] transition"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 2: Learning Directions */}
          <div className="md:col-span-3">
            <p className="text-xs font-bold tracking-[0.14em] text-[#347653] mb-3.5">
              ცოდნის ფესვები
            </p>
            <ul className="space-y-2.5 text-sm text-[#43564A]">
              <li>
                <button
                  type="button"
                  onClick={() => handleNavigate('library', { libraryTab: 'works' })}
                  className="hover:text-[#1D4632] transition"
                >
                  ნაწარმოებები და აუდიო
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleNavigate('library', { libraryTab: 'editing' })}
                  className="hover:text-[#1D4632] transition"
                >
                  ტექსტის რედაქტირება
                </button>
              </li>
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
                  onClick={() => handleNavigate('library', { libraryTab: 'comprehension' })}
                  className="hover:text-[#1D4632] transition"
                >
                  ტექსტის გააზრება
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleNavigate('exam')}
                  className="hover:text-[#1D4632] transition"
                >
                  სრული სიმულაცია
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Quick-Access Buttons */}
          <div className="md:col-span-3 space-y-2.5">
            <p className="text-xs font-bold tracking-[0.14em] text-[#347653] mb-3.5">
              სწრაფი წვდომა
            </p>
            <button
              type="button"
              onClick={() => handleNavigate('library', { libraryTab: 'works' })}
              className="w-full rounded-xl border border-[#C6D8C3] bg-[#FFFDF7] px-4 py-2.5 text-left text-xs font-bold text-[#214C38] transition hover:border-[#347653] hover:bg-white tabular-nums"
            >
              ნაწარმოებები · {dashboard?.worksCount ?? 0}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('exam')}
              className="w-full rounded-xl border border-[#C6D8C3] bg-[#FFFDF7] px-4 py-2.5 text-left text-xs font-bold text-[#214C38] transition hover:border-[#347653] hover:bg-white tabular-nums"
            >
              გამოცდები · {dashboard?.examsCount ?? 0}
            </button>
            <button
              type="button"
              onClick={() => (user ? handleNavigate('profile') : openAuth('login'))}
              className="w-full rounded-xl bg-[#347653] px-4 py-2.5 text-left text-xs font-bold text-white transition hover:bg-[#2B6345]"
            >
              {user ? 'ჩემი პროფილი' : 'შესვლა / რეგისტრაცია'}
            </button>
            {user?.role === 'admin' && (
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className="w-full rounded-xl border border-[#347653]/40 bg-[#DCECE0] px-4 py-2.5 text-left text-xs font-bold text-[#214C38] transition hover:bg-[#347653] hover:text-white"
              >
                ადმინისტრატორის პანელი
              </button>
            )}
          </div>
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
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(u) => {
          setUser(u);
          loadDashboard();
          if (u.role === 'admin') {
            setRoute('admin');
            setMobileMenuOpen(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else if (route === 'admin') {
            setRoute('home');
          }
        }}
      />

      {/* Original PIPO AI Assistant Widget */}
      <PipoWidget user={user} onNavigate={handleNavigate} />
    </div>
  );
}
