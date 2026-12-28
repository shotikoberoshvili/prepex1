import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Flame,
  LogOut,
  Save,
  ShieldCheck,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import { apiRequest, formatDuration, formatGeorgianDate } from '../lib/api';
import type { AuthUser, DashboardData, ExamAttemptResult } from '../types/prepex';
import { TRACK_SHORT_LABELS } from '../types/curriculum';
import type { CurriculumTrack } from '../types/curriculum';
import { ActivityCalendar } from './ActivityCalendar';
import { SectionSceneBanner } from './PrepexScenes';

interface UnifiedProfileData {
  fullSimulations: Array<{
    id: string;
    simulationId: string;
    title: string;
    status: string;
    stage1Score: number | null;
    stage1MaxScore: number;
    stage2Score: number;
    stage2MaxScore: number;
    essayScore: number | null;
    essayMaxScore: number;
    totalScore: number;
    totalMaxScore: number;
    isFinalTotal: boolean;
    totalTimeSec: number;
    submittedAt: string;
  }>;
  focusedPractice: Array<{
    id: string;
    track: CurriculumTrack;
    title: string;
    status: string;
    score: number | null;
    maxScore: number;
    percentage: number | null;
    adminComment: string;
    createdAt: string;
  }>;
  studyMaterials: Array<{
    id: string;
    track: CurriculumTrack;
    title: string;
    status: string;
    score: number | null;
    maxScore: number;
    percentage: number | null;
    createdAt: string;
  }>;
  trackSummaries: Record<
    CurriculumTrack,
    { count: number; avgPercentage: number; bestScore: number; maxPoints: number }
  >;
}

export type ProfileSectionKey = 'top' | 'progress' | 'calendar' | 'streak';

interface ProfileViewProps {
  user: AuthUser | null;
  dashboard: DashboardData | null;
  initialSection?: ProfileSectionKey;
  sectionRequestId?: number;
  onUserUpdated: (user: AuthUser) => void;
  onLogout: () => void;
  onOpenAuth: () => void;
  onOpenAdmin: () => void;
}

export function ProfileView({
  user,
  dashboard,
  initialSection = 'top',
  sectionRequestId = 0,
  onUserUpdated,
  onLogout,
  onOpenAuth,
  onOpenAdmin,
}: ProfileViewProps) {
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [targetYear, setTargetYear] = useState(user?.targetYear || 2027);
  const [bio, setBio] = useState(user?.bio || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [attemptReview, setAttemptReview] = useState<ExamAttemptResult | null>(null);
  const [loadingReview, setLoadingReview] = useState(false);
  const [unified, setUnified] = useState<UnifiedProfileData | null>(null);

  useEffect(() => {
    if (!user) {
      setUnified(null);
      return;
    }
    apiRequest<UnifiedProfileData>('/api/profile/unified-results')
      .then((data) => setUnified(data))
      .catch(() => setUnified(null));
  }, [user?.id]);

  useEffect(() => {
    if (!user) return;
    if (initialSection === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const targetId =
      initialSection === 'calendar'
        ? 'profile-calendar'
        : initialSection === 'streak'
          ? 'profile-streak'
          : 'profile-progress';
    const timer = window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [user?.id, initialSection, sectionRequestId]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto rounded-2xl bg-white border border-[#E1E2D7] p-10 text-center space-y-4 animate-prepex-in">
        <div className="w-12 h-12 rounded-2xl bg-[#EEF4EC] text-[#347653] flex items-center justify-center mx-auto">
          <UserIcon size={22} />
        </div>
        <h1 className="font-editorial text-2xl font-bold text-[#214C38]">ჩემი პროფილი</h1>
        <p className="text-sm text-[#5F6C62] leading-relaxed">
          შედი ანგარიშში ან დარეგისტრირდი, რომ ნახო პირადი პროგრესი, შესრულებული გამოცდები, აუდიოპოზიცია და სტრეკის კალენდარი.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-6 py-2.5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-medium transition-colors"
        >
          შესვლა / რეგისტრაცია
        </button>
      </div>
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiRequest<{ user: AuthUser }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ firstName, lastName, targetYear, bio }),
      });
      onUserUpdated(res.user);
      setMessage('პროფილის მონაცემები წარმატებით განახლდა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შენახვა ვერ მოხერხდა.');
    } finally {
      setSaving(false);
    }
  }

  async function openAttemptReview(attemptId: string) {
    setLoadingReview(true);
    try {
      const res = await apiRequest<{ result: ExamAttemptResult }>(`/api/attempts/${attemptId}`);
      setAttemptReview(res.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შედეგის ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setLoadingReview(false);
    }
  }

  return (
    <div className="space-y-6 animate-prepex-in">
      {/* Header */}
      <SectionSceneBanner
        kicker={user.role === 'admin' ? 'ადმინისტრატორი' : 'აბიტურიენტის გვერდი'}
        title={`${user.firstName} ${user.lastName}`}
        description={`${user.email} · რეგისტრაცია: ${formatGeorgianDate(user.createdAt)}`}
        theme="profile"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-4 py-2 rounded-xl bg-[#E8C27A] text-[#0B1E15] hover:bg-[#F2D59B] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <ShieldCheck size={15} /> ადმინის პანელი
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="px-4 py-2 rounded-xl border border-[#DDEBDD]/30 bg-[#0B1F16]/80 text-[#F7F5EC] hover:bg-[#992F2B] hover:border-[#992F2B] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <LogOut size={15} /> გამოსვლა
          </button>
        </div>
      </SectionSceneBanner>

      {/* Real Stats / Streak */}
      <div id="profile-streak" className="scroll-mt-32 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 tabular-nums">
        <div className="rounded-2xl bg-white border border-[#E1E2D7] p-3.5 sm:p-5">
          <div className="text-[11px] sm:text-xs text-[#6E7A70] flex items-center justify-between gap-1 mb-1.5 sm:mb-2">
            <span>მიმდინარე სტრეკი</span>
            <Flame size={15} className="text-[#B87318] shrink-0" />
          </div>
          <div className="text-[clamp(1.15rem,4.5vw,1.5rem)] font-bold text-[#214C38]">{dashboard?.currentStreak ?? 0} დღე</div>
          <div className="text-[11px] sm:text-xs text-[#778278] mt-1">საუკეთესო: {dashboard?.bestStreak ?? 0}</div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E1E2D7] p-3.5 sm:p-5">
          <div className="text-[11px] sm:text-xs text-[#6E7A70] flex items-center justify-between gap-1 mb-1.5 sm:mb-2">
            <span>შესრულებული გამოცდები</span>
            <ClipboardCheck size={15} className="text-[#347653] shrink-0" />
          </div>
          <div className="text-[clamp(1.15rem,4.5vw,1.5rem)] font-bold text-[#214C38]">{dashboard?.attemptsCount ?? 0}</div>
          <div className="text-[11px] sm:text-xs text-[#778278] mt-1">
            საშუალო: {dashboard?.averagePercentage ?? 0}%
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E1E2D7] p-3.5 sm:p-5">
          <div className="text-[11px] sm:text-xs text-[#6E7A70] mb-1.5 sm:mb-2">შესწავლილი კომპონენტები</div>
          <div className="text-[clamp(1.15rem,4.5vw,1.5rem)] font-bold text-[#214C38]">
            {dashboard?.completedComponents ?? 0}
            <span className="text-xs sm:text-sm font-normal text-[#778278]"> / {dashboard?.totalComponents ?? 0}</span>
          </div>
          <div className="text-[11px] sm:text-xs text-[#778278] mt-1">რეალური პროგრესი</div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E1E2D7] p-3.5 sm:p-5">
          <div className="text-[11px] sm:text-xs text-[#6E7A70] mb-1.5 sm:mb-2">აქტიური დღეები</div>
          <div className="text-[clamp(1.15rem,4.5vw,1.5rem)] font-bold text-[#214C38]">{dashboard?.activeDaysCount ?? 0}</div>
          <div className="text-[11px] sm:text-xs text-[#778278] mt-1">სამიზნე წელი: {user.targetYear}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Edit Profile Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-5 rounded-2xl bg-white border border-[#E1E2D7] p-6 space-y-4"
        >
          <h2 className="font-semibold text-base text-[#214C38]">პროფილის რედაქტირება</h2>

          {error && (
            <div className="rounded-xl bg-[#FCEFEE] border border-[#F2CECC] px-3.5 py-2.5 text-xs text-[#992F2B]">
              {error}
            </div>
          )}
          {message && (
            <div className="rounded-xl bg-[#EAF5EF] border border-[#C6E4D3] px-3.5 py-2.5 text-xs text-[#20543E]">
              {message}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#4A574D] mb-1">სახელი</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7] focus:border-[#347653] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A574D] mb-1">გვარი</label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7] focus:border-[#347653] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A574D] mb-1">სამიზნე წელი</label>
            <input
              type="number"
              min={2025}
              max={2035}
              value={targetYear}
              onChange={(e) => setTargetYear(Number(e.target.value) || 2027)}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7] focus:border-[#347653] outline-none tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4A574D] mb-1">მოკლე ჩანაწერი / მიზანი</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="მაგ: ვემზადები ეროვნული გამოცდებისთვის..."
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7] focus:border-[#347653] outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Save size={15} />
            {saving ? 'ინახება...' : 'ცვლილებების შენახვა'}
          </button>
        </form>

        {/* Activity Calendar */}
        <div id="profile-calendar" className="scroll-mt-32 lg:col-span-7">
          <ActivityCalendar
            days={dashboard?.calendarDays ?? []}
            currentStreak={dashboard?.currentStreak ?? 0}
            bestStreak={dashboard?.bestStreak ?? 0}
          />
        </div>
      </div>

      {/* Track Summaries & Progress (Unified 16 + 12 + 32) */}
      <div id="profile-progress" className="scroll-mt-32 space-y-6">
      {unified && (
        <section className="grid gap-3 md:grid-cols-3">
          {(['editing', 'comprehension', 'essay'] as CurriculumTrack[]).map((tr) => {
            const st = unified.trackSummaries[tr];
            return (
              <div key={tr} className="rounded-2xl bg-white border border-[#E1E2D7] p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#6E7A70]">
                  <span className="font-semibold text-[#214C38]">{TRACK_SHORT_LABELS[tr]}</span>
                  <span>მაქს. {st.maxPoints} ქ.</span>
                </div>
                <div className="text-xl font-bold text-[#214C38] tabular-nums">
                  {st.count > 0 ? `საუკეთესო: ${st.bestScore} / ${st.maxPoints}` : 'ჯერ არაა შეფასებული'}
                </div>
                <div className="text-xs text-[#6E7A70] tabular-nums">
                  შეფასებული ცდები: {st.count} {st.count > 0 ? `· საშუალო: ${st.avgPercentage}%` : ''}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* 1. Full Exam Simulations */}
      {unified && (
        <section className="rounded-2xl bg-white border border-[#E1E2D7] p-6 space-y-3">
          <h2 className="font-semibold text-base text-[#214C38]">
            1. სრული გამოცდის სიმულაციები ({unified.fullSimulations.length})
          </h2>
          {unified.fullSimulations.length === 0 ? (
            <p className="text-sm text-[#6E7A70]">სრული სამნაწილიანი სიმულაცია ჯერ არ ჩაგიბარებია.</p>
          ) : (
            <div className="divide-y divide-[#ECEEE6]">
              {unified.fullSimulations.map((s) => (
                <div key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-sm text-[#214C38]">{s.title}</div>
                    <div className="text-xs text-[#6E7A70] tabular-nums mt-0.5">
                      {formatGeorgianDate(s.submittedAt)} · I: {s.stage1Score ?? '—'}/{s.stage1MaxScore} · II: {s.stage2Score}/{s.stage2MaxScore} · III: {s.essayScore !== null ? `${s.essayScore}/${s.essayMaxScore}` : 'მოლოდინში'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs tabular-nums">
                    <span className="font-bold text-[#214C38]">
                      {s.isFinalTotal
                        ? `${s.totalScore}/${s.totalMaxScore} ქ.`
                        : `${s.totalScore}/${s.stage1MaxScore + s.stage2MaxScore} (თემის გარეშე)`}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 font-medium ${s.status === 'graded' ? 'bg-[#EAF5EF] text-[#1D4632]' : 'bg-[#FDF6E7] text-[#8A5A16]'}`}>
                      {s.status === 'graded' ? 'შეფასებულია' : 'მოლოდინში'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 2. Focused Practice Results */}
      {unified && (
        <section className="rounded-2xl bg-white border border-[#E1E2D7] p-6 space-y-3">
          <h2 className="font-semibold text-base text-[#214C38]">
            2. კონკრეტული მიმართულების ვარჯიში ({unified.focusedPractice.length})
          </h2>
          {unified.focusedPractice.length === 0 ? (
            <p className="text-sm text-[#6E7A70]">კონკრეტული მიმართულების სავარჯიშო ჯერ არ შეგისრულებია.</p>
          ) : (
            <div className="divide-y divide-[#ECEEE6]">
              {unified.focusedPractice.map((item) => (
                <div key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-sm text-[#214C38]">{item.title}</div>
                    <div className="text-xs text-[#6E7A70] mt-0.5">
                      {TRACK_SHORT_LABELS[item.track]} · {formatGeorgianDate(item.createdAt)}
                      {item.adminComment ? ` · კომენტარი: ${item.adminComment}` : ''}
                    </div>
                  </div>
                  <div className="text-xs font-semibold tabular-nums">
                    {item.status === 'submitted' || item.score === null ? (
                      <span className="rounded-full bg-[#FDF6E7] px-2.5 py-0.5 text-[#8A5A16]">
                        შეფასების მოლოდინში
                      </span>
                    ) : (
                      <span className="text-[#214C38]">
                        {item.score} / {item.maxScore} ქ. ({item.percentage ?? 0}%)
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 3. Study Materials Results */}
      {unified && (
        <section className="rounded-2xl bg-white border border-[#E1E2D7] p-6 space-y-3">
          <h2 className="font-semibold text-base text-[#214C38]">
            3. სასწავლო მასალებიდან შესრულებული ({unified.studyMaterials.length})
          </h2>
          {unified.studyMaterials.length === 0 ? (
            <p className="text-sm text-[#6E7A70]">სასწავლო მასალებიდან შემოწმებული დავალებები ჯერ არ არის.</p>
          ) : (
            <div className="divide-y divide-[#ECEEE6]">
              {unified.studyMaterials.map((item) => (
                <div key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-sm text-[#214C38]">{item.title}</div>
                    <div className="text-xs text-[#6E7A70] mt-0.5">
                      {TRACK_SHORT_LABELS[item.track]} · {formatGeorgianDate(item.createdAt)}
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-[#214C38] tabular-nums">
                    {item.score !== null ? `${item.score} / ${item.maxScore} ქ. (${item.percentage ?? 0}%)` : '—'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Legacy Exam Attempts History */}
      <section className="rounded-2xl bg-white border border-[#E1E2D7] p-6">
        <h2 className="font-semibold text-base text-[#214C38] mb-4">მოკლე ტესტების ისტორია</h2>
        {!dashboard?.recentAttempts?.length ? (
          <p className="text-sm text-[#6E7A70]">
            ჯერ არცერთი მოკლე ტესტი არ შეგისრულებია.
          </p>
        ) : (
          <div className="divide-y divide-[#ECEEE6]">
            {dashboard.recentAttempts.map((att) => (
              <div
                key={att.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="font-medium text-sm text-[#214C38]">{att.examTitle}</div>
                  <div className="text-xs text-[#6E7A70] tabular-nums mt-0.5">
                    {formatGeorgianDate(att.completedAt)} · {att.score} / {att.maxScore} ქულა · დრო:{' '}
                    {formatDuration(att.timeSpentSec)}
                  </div>
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="font-bold text-[#214C38]">{att.percentage}%</span>
                  <button
                    type="button"
                    onClick={() => openAttemptReview(att.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#EEF4EC] hover:bg-[#DDEBDD] text-xs font-medium text-[#214C38]"
                  >
                    {loadingReview ? '...' : 'განხილვა'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      </div>

      {/* Review Drawer/Modal */}
      {attemptReview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#214C38]/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl max-h-[85dvh] overflow-y-auto rounded-2xl bg-white border border-[#E1E2D7] p-4 sm:p-6 space-y-5 shadow-xl">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#ECEEE6]">
              <div>
                <h3 className="font-editorial text-xl font-bold text-[#214C38]">
                  {attemptReview.examTitle}
                </h3>
                <p className="text-xs text-[#6E7A70] tabular-nums mt-1">
                  {attemptReview.score} / {attemptReview.maxScore} ქულა ({attemptReview.percentage}%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAttemptReview(null)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#EEF4EC] text-[#214C38]"
              >
                დახურვა
              </button>
            </div>

            <div className="space-y-4">
              {attemptReview.answers?.map((ans, idx) => (
                <div key={ans.questionId} className="rounded-xl border border-[#E1E2D7] p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-[#6E7A70]">დავალება {idx + 1}</span>
                    {ans.isCorrect === true ? (
                      <span className="text-[#266349] font-medium inline-flex items-center gap-1">
                        <CheckCircle2 size={13} /> სწორია
                      </span>
                    ) : ans.isCorrect === false ? (
                      <span className="text-[#B03A36] font-medium inline-flex items-center gap-1">
                        <XCircle size={13} /> არასწორია
                      </span>
                    ) : (
                      <span className="text-[#B87318] font-medium">თვითშემოწმება</span>
                    )}
                  </div>
                  <div className="text-sm font-medium text-[#214C38]">{ans.prompt}</div>
                  {ans.explanation && (
                    <div className="text-xs text-[#4A574D] bg-[#F7F5EC] rounded-lg p-3">
                      {ans.explanation}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
