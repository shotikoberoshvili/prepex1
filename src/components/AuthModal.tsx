import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, ArrowRight, KeyRound } from 'lucide-react';
import { apiRequest, setAuthToken } from '../lib/api';
import type { AuthUser } from '../types/prepex';
import { PrepexLogo } from './BrandAssets';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register' | 'reset' | 'admin_setup';
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
}

export function AuthModal({ open, initialMode = 'login', onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'reset' | 'admin_setup'>(initialMode);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [targetYear, setTargetYear] = useState(2027);

  // Reset flow
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetCode, setResetCode] = useState('');
  const [previewResetCode, setPreviewResetCode] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const [bootstrap, setBootstrap] = useState<{
    canClaim: boolean;
    hasEnvPasscode: boolean;
    adminExists: boolean;
  }>({ canClaim: false, hasEnvPasscode: false, adminExists: true });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError(null);
    setNotice(null);
    setPreviewResetCode(null);
    setResetStep('request');
    apiRequest<{ canClaim: boolean; hasEnvPasscode: boolean; adminExists: boolean }>(
      '/api/auth/admin-bootstrap-status'
    )
      .then((res) => setBootstrap(res))
      .catch(() => {});
  }, [open, initialMode]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setAuthToken(res.token);
        onSuccess(res.user);
        onClose();
      } else if (mode === 'register') {
        const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ firstName, lastName, email, password, targetYear }),
        });
        setAuthToken(res.token);
        onSuccess(res.user);
        onClose();
      } else if (mode === 'admin_setup') {
        const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/admin-bootstrap', {
          method: 'POST',
          body: JSON.stringify({ firstName, lastName, email, password, passcode, targetYear }),
        });
        setAuthToken(res.token);
        onSuccess(res.user);
        onClose();
      } else if (mode === 'reset') {
        if (resetStep === 'request') {
          const res = await apiRequest<{ ok: boolean; message: string; previewResetCode?: string }>(
            '/api/auth/request-reset',
            {
              method: 'POST',
              body: JSON.stringify({ email }),
            }
          );
          setNotice(res.message);
          if (res.previewResetCode) {
            setPreviewResetCode(res.previewResetCode);
            setResetCode(res.previewResetCode);
          }
          setResetStep('confirm');
        } else {
          const res = await apiRequest<{ ok: boolean; message: string }>('/api/auth/confirm-reset', {
            method: 'POST',
            body: JSON.stringify({ email, code: resetCode, newPassword }),
          });
          setNotice(res.message);
          setMode('login');
          setPassword('');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეცდომა.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#214C38]/45 backdrop-blur-[2px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="ავტორიზაცია PREPEX-ზე"
    >
      <div className="w-full max-w-[440px] max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl bg-white border border-[#E1E2D7] shadow-xl animate-prepex-in">
        <div className="flex items-center justify-between px-4 sm:px-6 pt-4 sm:pt-5 pb-3.5 sm:pb-4 border-b border-[#ECEEE6]">
          <div className="flex items-center gap-2.5">
            <PrepexLogo size={30} />
            <span className="font-bold tracking-tight text-[#214C38] text-lg">PREPEX</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6E7A70] hover:bg-[#F7F5EC] transition-colors"
            aria-label="დახურვა"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-4 sm:px-6 py-4 sm:py-5">
          {mode !== 'reset' && mode !== 'admin_setup' && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#EEF4EC] mb-5">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setNotice(null);
                }}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'login' ? 'bg-white text-[#214C38] shadow-sm' : 'text-[#5F6C62] hover:text-[#214C38]'
                }`}
              >
                შესვლა
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setNotice(null);
                }}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'register' ? 'bg-white text-[#214C38] shadow-sm' : 'text-[#5F6C62] hover:text-[#214C38]'
                }`}
              >
                რეგისტრაცია
              </button>
            </div>
          )}

          {mode === 'reset' && (
            <div className="mb-4">
              <div className="flex items-center gap-2 text-[#214C38] font-semibold text-lg mb-1">
                <KeyRound size={18} className="text-[#347653]" />
                პაროლის აღდგენა
              </div>
              <p className="text-sm text-[#6E7A70]">
                შეიყვანე ელფოსტა აღდგენის კოდის მისაღებად.
              </p>
            </div>
          )}

          {mode === 'admin_setup' && (
            <div className="mb-4">
              <div className="flex items-center gap-2 text-[#214C38] font-semibold text-lg mb-1">
                <ShieldCheck size={19} className="text-[#347653]" />
                ადმინისტრატორის ანგარიშის დაყენება
              </div>
              <p className="text-sm text-[#6E7A70]">
                {bootstrap.hasEnvPasscode
                  ? 'შეიყვანე სერვერზე მითითებული ADMIN_PASSCODE ადმინისტრატორის უფლების მისაღებად.'
                  : 'პირველი გაშვებისთვის შექმენი პლატფორმის მთავარი ადმინისტრატორის ანგარიში. შექმნის შემდეგ ეს ფორმა ავტომატურად დაიკეტება.'}
              </p>
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-xl bg-[#FCEFEE] border border-[#F2CECC] px-4 py-3 text-sm text-[#992F2B]">
              {error}
            </div>
          )}

          {notice && (
            <div className="mb-4 rounded-xl bg-[#EAF5EF] border border-[#C6E4D3] px-4 py-3 text-sm text-[#20543E]">
              <p>{notice}</p>
              {previewResetCode && (
                <p className="mt-1.5 font-semibold tabular-nums">
                  აღდგენის კოდი: {previewResetCode}
                </p>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {(mode === 'register' || mode === 'admin_setup') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4A574D] mb-1">სახელი</label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="გიორგი"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E1E2D7] bg-white focus:border-[#347653] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A574D] mb-1">გვარი</label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="ბერიძე"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E1E2D7] bg-white focus:border-[#347653] outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#4A574D] mb-1">ელფოსტა</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E1E2D7] bg-white focus:border-[#347653] outline-none"
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <label className="block text-xs font-medium text-[#4A574D] mb-1">პაროლი</label>
                <input
                  type="password"
                  required
                  minLength={mode === 'login' ? 1 : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E1E2D7] bg-white focus:border-[#347653] outline-none"
                />
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#4A574D] mb-1">
                  გამოცდის სამიზნე წელი
                </label>
                <input
                  type="number"
                  min={2025}
                  max={2035}
                  value={targetYear}
                  onChange={(e) => setTargetYear(Number(e.target.value) || 2027)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E1E2D7] bg-white focus:border-[#347653] outline-none tabular-nums"
                />
              </div>
            )}

            {mode === 'admin_setup' && bootstrap.hasEnvPasscode && (
              <div>
                <label className="block text-xs font-medium text-[#4A574D] mb-1">
                  ადმინისტრატორის კოდი
                </label>
                <input
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="ADMIN_PASSCODE"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E1E2D7] bg-white focus:border-[#347653] outline-none"
                />
              </div>
            )}

            {mode === 'reset' && resetStep === 'confirm' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#4A574D] mb-1">
                    6-ნიშნა კოდი
                  </label>
                  <input
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="123456"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E1E2D7] bg-white focus:border-[#347653] outline-none tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A574D] mb-1">
                    ახალი პაროლი
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="მინიმუმ 6 სიმბოლო"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E1E2D7] bg-white focus:border-[#347653] outline-none"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 px-4 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading
                ? 'მიმდინარეობს...'
                : mode === 'login'
                ? 'შესვლა'
                : mode === 'register'
                ? 'ანგარიშის შექმნა'
                : mode === 'admin_setup'
                ? 'ადმინის ანგარიშის შექმნა'
                : resetStep === 'request'
                ? 'კოდის მიღება'
                : 'პაროლის შეცვლა'}
              {!loading && <ArrowRight size={16} />}
            </button>
          </form>

          <div className="mt-4 pt-3.5 border-t border-[#ECEEE6] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E7A70]">
            {mode === 'login' && (
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setResetStep('request');
                  setError(null);
                  setNotice(null);
                }}
                className="hover:text-[#214C38] underline-offset-2 hover:underline"
              >
                პაროლი დაგავიწყდა?
              </button>
            )}
            {(mode === 'reset' || mode === 'admin_setup') && (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setNotice(null);
                }}
                className="hover:text-[#214C38] underline-offset-2 hover:underline"
              >
                დაბრუნება შესვლაზე
              </button>
            )}
            {mode !== 'admin_setup' && (bootstrap.canClaim || bootstrap.hasEnvPasscode) && (
              <button
                type="button"
                onClick={() => {
                  setMode('admin_setup');
                  setError(null);
                  setNotice(null);
                }}
                className="text-[#347653] font-medium hover:underline underline-offset-2"
              >
                ადმინის პირველი დაყენება
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
