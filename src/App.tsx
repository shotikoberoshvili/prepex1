/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Mail, Menu, X } from 'lucide-react';
import { apiRequest, setAuthToken } from './lib/api';
import type { AppRoute, AuthUser, ComponentKey, DashboardData } from './types/prepex';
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
    }
  ) {
    if (target === 'library') {
      setLibWorkId(opts?.workId ?? null);
      setLibChapterId(opts?.chapterId ?? null);
      setLibCompKey(opts?.componentKey ?? null);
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
    { id: 'practice', label: 'პრაქტიკა' },
    { id: 'exam', label: 'გამოცდის სიმულაცია' },
    { id: 'about', label: 'ჩვენ შესახებ' },
    { id: 'contact', label: 'კონტაქტი' },
  ];

  const navLinkClass = (active: boolean) =>
    `rounded-full px-3.5 py-2 text-sm font-medium text-[#26372D] transition whitespace-nowrap shrink-0 hover:bg-[#DDEBDD] ${
      active ? 'bg-[#DDEBDD] text-[#214C38]' : ''
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F5EC] text-[#26372D]">
      {/* Navbar styled after prepex-app.base44.app */}
      <header className="sticky top-0 z-40 border-b border-[#E1E2D7]/80 bg-[#F7F5EC]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 gap-4">
          {/* Brand Lockup */}
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            aria-label="PREPEX"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1 shadow-xs border border-[#E1E2D7]/70">
              <PrepexLogo size={32} />
            </span>
            <span className="font-editorial text-xl font-bold tracking-wide text-[#214C38]">
              PREPEX
            </span>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 lg:flex" aria-label="მთავარი ნავიგაცია">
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
          <div className="hidden items-center gap-2 lg:flex shrink-0">
            {user ? (
              <>
                {user.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('admin')}
                    className={`rounded-full border px-4 py-2 text-sm font-medium transition whitespace-nowrap ${
                      route === 'admin'
                        ? 'border-[#347653] bg-[#DDEBDD] text-[#214C38]'
                        : 'border-[#214C38]/20 bg-white/80 text-[#214C38] hover:bg-[#DDEBDD]'
                    }`}
                  >
                    ადმინი
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleNavigate('profile')}
                  className={`rounded-full px-4 py-2 text-sm font-medium transition whitespace-nowrap ${
                    route === 'profile'
                      ? 'bg-[#214C38] text-white'
                      : 'bg-[#347653] text-white shadow-xs hover:bg-[#214C38]'
                  }`}
                >
                  ჩემი გვერდი
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-full border border-[#214C38]/20 px-4 py-2 text-sm font-medium text-[#26372D] transition hover:bg-[#DDEBDD] whitespace-nowrap"
                >
                  გამოსვლა
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="rounded-full px-4 py-2 text-sm font-medium text-[#26372D] transition hover:bg-[#DDEBDD] whitespace-nowrap"
                >
                  შესვლა
                </button>
                <button
                  type="button"
                  onClick={() => openAuth('register')}
                  className="rounded-full bg-[#347653] px-5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-[#214C38] whitespace-nowrap"
                >
                  რეგისტრაცია
                </button>
              </>
            )}
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            className="rounded-full p-2 text-[#214C38] hover:bg-[#DDEBDD] transition lg:hidden"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="მენიუ"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#E1E2D7] bg-[#F7F5EC] px-4 pb-4 lg:hidden animate-prepex-in">
            <nav className="flex flex-col py-2 space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`rounded-xl px-3.5 py-3 text-left text-sm font-medium transition ${
                    route === item.id ? 'bg-[#DDEBDD] text-[#214C38]' : 'text-[#26372D] hover:bg-[#DDEBDD]/60'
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
                    route === 'admin' ? 'bg-[#DDEBDD] text-[#214C38]' : 'text-[#26372D] hover:bg-[#DDEBDD]/60'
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
                    className="flex-1 rounded-full bg-[#347653] py-2.5 text-sm font-medium text-white"
                  >
                    ჩემი გვერდი
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex-1 rounded-full border border-[#214C38]/20 bg-white py-2.5 text-sm font-medium text-[#214C38]"
                  >
                    გამოსვლა
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => openAuth('login')}
                    className="flex-1 rounded-full border border-[#214C38]/20 bg-white py-2.5 text-sm font-medium text-[#214C38]"
                  >
                    შესვლა
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuth('register')}
                    className="flex-1 rounded-full bg-[#347653] py-2.5 text-sm font-medium text-white"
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
      <main className={`flex-1 w-full ${route === 'home' ? '' : 'mx-auto max-w-7xl px-4 py-8 sm:px-6 pb-24'}`}>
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

      {/* Dark Forest Footer matching prepex-app.base44.app */}
      <footer className="relative mt-20 overflow-hidden bg-[#214C38] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-10 h-64 w-64 rounded-full bg-[#347653]/35 blur-3xl"
        />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1">
                <PrepexLogo size={30} />
              </span>
              <span className="font-editorial text-xl font-bold tracking-wide text-white">
                PREPEX
              </span>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/75">
              მოემზადე გამოცდებისთვის უფრო ჭკვიანურად — ქართული ენისა და ლიტერატურის სასწავლო ბიბლიოთეკა, აუდიომასალები, გამოცდის სიმულაცია და PIPO AI ასისტენტი.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <a
                href="mailto:infoprepex@gmail.com"
                aria-label="ელ. ფოსტა: infoprepex@gmail.com"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-medium text-white/90 transition hover:-translate-y-0.5 hover:bg-white/20 hover:text-white"
              >
                <Mail size={15} />
                <span>infoprepex@gmail.com</span>
              </a>
              <a
                href="https://www.facebook.com/profile.php?id=61597825857546"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="PREPEX Facebook-ზე"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-medium text-white/90 transition hover:-translate-y-0.5 hover:bg-white/20 hover:text-white"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M22 12.06C22 6.504 17.523 2 12 2S2 6.504 2 12.06c0 5.022 3.657 9.184 8.438 9.94v-7.03H7.898v-2.91h2.54V9.845c0-2.522 1.492-3.915 3.777-3.915 1.094 0 2.238.197 2.238.197v2.476h-1.26c-1.243 0-1.63.775-1.63 1.57v1.887h2.773l-.443 2.91h-2.33V22c4.78-.756 8.437-4.918 8.437-9.94Z" />
                </svg>
                <span>Facebook</span>
              </a>
              <a
                href="https://www.instagram.com/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="PREPEX Instagram-ზე"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-medium text-white/90 transition hover:-translate-y-0.5 hover:bg-white/20 hover:text-white"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
                <span>Instagram</span>
              </a>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/60 mb-3">
              პლატფორმა
            </p>
            <ul className="space-y-2.5 text-sm text-white/85">
              <li>
                <button type="button" onClick={() => handleNavigate('home')} className="hover:text-white transition">
                  მთავარი
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNavigate('practice')} className="hover:text-white transition">
                  პრაქტიკა
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNavigate('exam')} className="hover:text-white transition">
                  გამოცდის სიმულაცია
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNavigate('about')} className="hover:text-white transition">
                  ჩვენ შესახებ
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNavigate('contact')} className="hover:text-white transition">
                  კონტაქტი
                </button>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/60 mb-3">
              ანგარიში
            </p>
            <ul className="space-y-2.5 text-sm text-white/85">
              <li>
                <button type="button" onClick={() => handleNavigate('profile')} className="hover:text-white transition">
                  ჩემი პროფილი
                </button>
              </li>
              {!user && (
                <>
                  <li>
                    <button type="button" onClick={() => openAuth('login')} className="hover:text-white transition">
                      შესვლა
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => openAuth('register')} className="hover:text-white transition">
                      რეგისტრაცია
                    </button>
                  </li>
                </>
              )}
              {user?.role === 'admin' && (
                <li>
                  <button type="button" onClick={() => handleNavigate('admin')} className="hover:text-white transition">
                    ადმინისტრატორის პანელი
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 text-xs text-white/60">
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
        }}
      />

      {/* User's Favorite PIPO & Chat Widget (kept untouched in bottom-right!) */}
      <PipoWidget user={user} onNavigate={handleNavigate} />
    </div>
  );
}
