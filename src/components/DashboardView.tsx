import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  ChartColumn,
  ClipboardCheck,
  Flame,
  Headphones,
  ListChecks,
  Play,
  Save,
  Star,
  Timer,
  TrendingUp,
} from 'lucide-react';
import type { AppRoute, AuthUser, ComponentKey, DashboardData, PracticeModule } from '../types/prepex';
import { apiRequest, formatGeorgianDate } from '../lib/api';
import { PipoScholarCharacter } from './BrandAssets';
import type { PipoMood } from './BrandAssets';
import { ActivityCalendar } from './ActivityCalendar';
import { getPracticeIcon } from './PracticeView';
import {
  FloatingPageIllustration,
  HeroUniverseBackdrop,
  OpenBookIllustration,
  QuillIllustration,
  ScrollReveal,
  useParallaxScroll,
} from './EducationalMotion';

interface DashboardViewProps {
  user: AuthUser | null;
  data: DashboardData | null;
  loading: boolean;
  onNavigate: (
    route: AppRoute,
    opts?: {
      workId?: string;
      chapterId?: string;
      componentKey?: ComponentKey;
      practiceModuleId?: string;
    }
  ) => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

const COUNTDOWN_UNIT = (value: number, label: string) => (
  <div className="flex min-w-[68px] flex-col items-center rounded-2xl bg-white/80 px-3 py-2.5 ring-1 ring-[#214C38]/10">
    <span className="font-editorial text-2xl font-bold tabular-nums text-[#214C38] sm:text-3xl">
      {String(value).padStart(2, '0')}
    </span>
    <span className="text-[11px] uppercase tracking-wide text-[#778278]">{label}</span>
  </div>
);

export function DashboardView({
  user,
  data,
  loading,
  onNavigate,
  onOpenAuth,
}: DashboardViewProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [practiceModules, setPracticeModules] = useState<PracticeModule[]>([]);
  const [pipoMood, setPipoMood] = useState<PipoMood>('wave');
  const [pipoLine, setPipoLine] = useState<string>('გამარჯობა! მზად ხარ სწავლისთვის?');
  const [showBubble, setShowBubble] = useState(true);
  const scrollY = useParallaxScroll();

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Gentle greeting wave on initial page load, settling into calm idle motion
  useEffect(() => {
    const t1 = window.setTimeout(() => setPipoMood('idle'), 3200);
    const t2 = window.setTimeout(() => setShowBubble(false), 5400);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  function handlePipoTap() {
    const lines = [
      'ყოველდღე თითო ნაბიჯი მიზნისკენ!',
      'ერთად დავძლევთ ეროვნულ გამოცდებს!',
      'თუ კითხვა გაქვს, მომწერე ჩათში!',
      'მშვენიერი ტემპია — განაგრძე!',
    ];
    setPipoLine(lines[Math.floor(Math.random() * lines.length)]);
    setPipoMood('happy');
    setShowBubble(true);
    window.setTimeout(() => setPipoMood('idle'), 950);
    window.setTimeout(() => setShowBubble(false), 3600);
  }

  useEffect(() => {
    apiRequest<{ modules: PracticeModule[] }>('/api/practice/modules')
      .then((res) => setPracticeModules(res.modules))
      .catch(() => {
        // Ignore smoothly
      });
  }, [data]);

  if (loading && !data) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 space-y-8 animate-pulse">
        <div className="h-80 rounded-[2rem] bg-[#DDEBDD]/60" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-44 rounded-3xl bg-[#E9EFE6]" />
          <div className="h-44 rounded-3xl bg-[#E9EFE6]" />
          <div className="h-44 rounded-3xl bg-[#E9EFE6]" />
        </div>
      </div>
    );
  }

  const d = data;
  const hasExamDate = Boolean(d?.examDate && /^\d{4}-\d{2}-\d{2}$/.test(d.examDate));
  const targetMs = hasExamDate
    ? new Date(`${d!.examDate}T09:00:00+04:00`).getTime()
    : nowMs;
  const remainingMs = Math.max(0, targetMs - nowMs);
  const cDays = Math.floor(remainingMs / 86400000);
  const cHours = Math.floor((remainingMs % 86400000) / 3600000);
  const cMins = Math.floor((remainingMs % 3600000) / 60000);
  const cSecs = Math.floor((remainingMs % 60000) / 1000);

  const moduleCards: Array<{
    key: string;
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    highlight?: boolean;
    onClick: () => void;
  }> =
    practiceModules.length > 0
      ? practiceModules.map((mod) => ({
          key: mod.id,
          title: mod.title,
          desc: mod.description,
          icon: getPracticeIcon(mod.icon),
          highlight: mod.targetRoute === 'exam',
          onClick: () => {
            if (mod.targetRoute === 'library') onNavigate('library');
            else if (mod.targetRoute === 'exam') onNavigate('exam');
            else onNavigate('practice', { practiceModuleId: mod.id });
          },
        }))
      : [
          {
            key: 'materials',
            title: 'სასწავლო მასალები',
            desc: `${d?.worksCount ?? 0} ნაწარმოები და ${d?.chaptersCount ?? 0} თავი — 9 დამოუკიდებელი სასწავლო კომპონენტით.`,
            icon: BookOpen,
            onClick: () => onNavigate('library'),
          },
          {
            key: 'audio',
            title: 'აუდიოტექსტები',
            desc: `${d?.audioCount ?? 0} MP3 ჩანაწერი — მოსმენა პირდაპირ საიტზე გადახვევისა და გაგრძელების ფუნქციით.`,
            icon: Headphones,
            onClick: () => onNavigate('library'),
          },
          {
            key: 'exam',
            title: 'გამოცდის სიმულაცია',
            desc: 'ეროვნული გამოცდის ფორმატის სავარჯიშო ტესტები ტაიმერითა და დეტალური განმარტებებით.',
            icon: Timer,
            highlight: true,
            onClick: () => onNavigate('exam'),
          },
        ];

  const examFeatures = [
    {
      icon: Timer,
      title: 'რეალური ტაიმერი',
      desc: 'დროის კონტროლი თითოეული გამოცდის ფორმატზე მორგებულად.',
    },
    {
      icon: Save,
      title: 'შედეგების შენახვა',
      desc: 'თითოეული ცდა და პასუხი ინახება შენს პირად პროფილში.',
    },
    {
      icon: ListChecks,
      title: 'სრული სტრუქტურა',
      desc: '7 ტიპის დავალება, ნუმერაცია და გადამოწმება დასრულებამდე.',
    },
    {
      icon: ChartColumn,
      title: 'დეტალური შედეგი',
      desc: 'ქულა, სწორი პასუხები და თითოეული დავალების განმარტება.',
    },
  ];

  return (
    <div className="relative">
      {/* 1. ANIMATED HERO SECTION — Living Educational Universe */}
      <section className="relative overflow-hidden mx-auto max-w-7xl px-4 pb-12 pt-10 sm:px-6 sm:pb-16 sm:pt-14">
        <HeroUniverseBackdrop scrollY={scrollY} />

        <div className="relative z-10 grid items-center gap-12 lg:grid-cols-2">
          <div className="space-y-6">
            <p
              className="animate-prepex-hero text-xs font-semibold uppercase tracking-[0.18em] text-[#347653]"
              style={{ animationDelay: '60ms' }}
            >
              {user ? `გამარჯობა, ${user.firstName}` : 'მოემზადე უფრო ჭკვიანურად'}
            </p>
            <h1
              className="animate-prepex-hero font-editorial text-4xl font-bold leading-[1.15] text-[#214C38] sm:text-5xl lg:text-[3.4rem]"
              style={{ textWrap: 'balance', animationDelay: '140ms' }}
            >
              მოემზადე გამოცდებისთვის უფრო ჭკვიანურად.
            </h1>
            <p
              className="animate-prepex-hero max-w-xl text-base leading-relaxed text-[#5F6C62] sm:text-lg"
              style={{ animationDelay: '220ms' }}
            >
              PREPEX გეხმარება ქართულ ენასა და ლიტერატურაში მომზადებაში — ივარჯიშე, გაიაზრე, აღმოაჩინე შეცდომები და მიუახლოვდი შენს მიზანს.
            </p>
            <div
              className="animate-prepex-hero flex flex-wrap items-center gap-3 pt-1"
              style={{ animationDelay: '300ms' }}
            >
              <button
                type="button"
                onClick={() => (user ? onNavigate('practice') : onOpenAuth('register'))}
                className="prepex-btn-glow rounded-full bg-[#347653] px-7 py-3.5 text-sm font-semibold text-white shadow-[0_14px_30px_-14px_rgba(33,76,56,0.65)] hover:bg-[#214C38]"
              >
                დაიწყე სწავლა
              </button>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="prepex-card-hover rounded-full border border-[#214C38]/20 bg-white/85 px-7 py-3.5 text-sm font-semibold text-[#214C38] hover:bg-[#DDEBDD]"
              >
                გაიგე მეტი
              </button>
            </div>

            {d?.lastOpened && (
              <div className="animate-prepex-hero" style={{ animationDelay: '380ms' }}>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate('library', {
                      workId: d.lastOpened!.workId,
                      chapterId: d.lastOpened!.chapterId,
                      componentKey: d.lastOpened!.componentKey,
                    })
                  }
                  className="prepex-card-hover inline-flex items-center gap-3 rounded-2xl border border-[#214C38]/15 bg-white/90 px-4 py-2.5 text-left text-sm hover:border-[#347653] hover:bg-white"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#DDEBDD] text-[#347653] shrink-0">
                    <Play size={14} fill="currentColor" />
                  </span>
                  <span>
                    <span className="block text-[11px] text-[#778278]">განაგრძე ბოლო თავი</span>
                    <span className="font-semibold text-[#214C38]">
                      {d.lastOpened.workTitle} · {d.lastOpened.chapterTitle}
                    </span>
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Right Animated Character Stage featuring PIPO + Floating 2D Props */}
          <div className="relative flex min-h-[370px] items-center justify-center">
            {/* Layered soft halos with subtle parallax */}
            <div
              className="animate-prepex-glow absolute h-72 w-72 rounded-full bg-[#DDEBDD] sm:h-[24rem] sm:w-[24rem]"
              style={{ transform: `translate3d(0, ${scrollY * -0.05}px, 0)` }}
              aria-hidden="true"
            />
            <div
              className="absolute h-80 w-80 rounded-full border border-dashed border-[#347653]/20 sm:h-[27rem] sm:w-[27rem]"
              style={{ transform: `translate3d(0, ${scrollY * 0.04}px, 0)` }}
              aria-hidden="true"
            />

            {/* Main Animated PIPO Mascot */}
            <div className="animate-pipo-load relative z-10 flex flex-col items-center">
              {showBubble && (
                <div className="animate-prepex-bubble mb-2.5 max-w-[230px] rounded-2xl rounded-bl-sm bg-white px-4 py-2 text-center text-xs font-medium text-[#214C38] shadow-[0_12px_28px_-14px_rgba(33,76,56,0.4)] border border-[#E1E2D7]">
                  {pipoLine}
                </div>
              )}

              <PipoScholarCharacter size={215} mood={pipoMood} onClick={handlePipoTap} />

              <button
                type="button"
                onClick={handlePipoTap}
                className="mt-3 rounded-full bg-white/95 px-4 py-1.5 text-xs font-semibold text-[#214C38] shadow-sm ring-1 ring-[#214C38]/10 transition hover:bg-[#DDEBDD]"
              >
                PIPO · შენი AI ასისტენტი
              </button>
            </div>

            {/* Floating 2D educational objects orbiting PIPO at distinct parallax depths */}
            <div
              className="absolute left-1 top-6 sm:left-4 z-20"
              style={{ transform: `translate3d(0, ${scrollY * -0.14}px, 0)` }}
              aria-hidden="true"
            >
              <div className="animate-prepex-float rounded-2xl bg-white/95 p-3 shadow-[0_16px_32px_-16px_rgba(33,76,56,0.35)] border border-[#E1E2D7]/80">
                <OpenBookIllustration className="w-10 h-7" />
              </div>
            </div>

            <div
              className="absolute right-1 top-14 sm:right-5 z-20"
              style={{ transform: `translate3d(0, ${scrollY * -0.18}px, 0)` }}
              aria-hidden="true"
            >
              <div className="animate-prepex-float-alt rounded-2xl bg-white/95 p-3 shadow-[0_16px_32px_-16px_rgba(33,76,56,0.35)] border border-[#E1E2D7]/80">
                <QuillIllustration className="w-8 h-8" />
              </div>
            </div>

            <div
              className="absolute left-3 bottom-10 sm:left-10 z-20 hidden sm:block"
              style={{ transform: `translate3d(0, ${scrollY * -0.09}px, 0)` }}
              aria-hidden="true"
            >
              <div className="animate-prepex-drift rounded-2xl bg-white/95 p-2.5 shadow-[0_14px_28px_-14px_rgba(33,76,56,0.3)] border border-[#E1E2D7]/80">
                <FloatingPageIllustration className="w-7 h-9" />
              </div>
            </div>

            <div
              className="absolute right-4 top-[54%] sm:right-2 z-20 hidden sm:block"
              style={{ transform: `translate3d(0, ${scrollY * -0.12}px, 0)` }}
              aria-hidden="true"
            >
              <div className="animate-prepex-float rounded-2xl bg-white/95 p-2.5 shadow-[0_14px_28px_-14px_rgba(33,76,56,0.3)] border border-[#E1E2D7]/80">
                <Star className="h-5 w-5 text-[#C98A2E]" />
              </div>
            </div>

            <div
              className="absolute bottom-4 right-6 sm:right-12 z-20"
              style={{ transform: `translate3d(0, ${scrollY * -0.07}px, 0)` }}
              aria-hidden="true"
            >
              <div className="animate-prepex-float-alt rounded-2xl bg-white/95 px-3.5 py-2.5 shadow-[0_14px_30px_-14px_rgba(33,76,56,0.35)] border border-[#E1E2D7]/80 flex items-center gap-2 text-xs font-semibold text-[#214C38] tabular-nums">
                <Flame className="h-4 w-4 text-[#C98A2E]" />
                {d?.currentStreak ?? 0} დღე
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. MODULE CARDS with smooth scroll-triggered staggered reveals */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
        <ScrollReveal>
          <h2 className="font-editorial text-3xl font-bold text-[#214C38]">
            სასწავლო მიმართულებები
          </h2>
          <p className="mt-2 max-w-2xl text-[#778278]">
            მიმართულებები, რომლებიც ფარავს ეროვნული გამოცდებისთვის მომზადების ყველა მნიშვნელოვან ნაწილს.
          </p>
        </ScrollReveal>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {moduleCards.map((card, idx) => {
            const Icon = card.icon;
            return (
              <ScrollReveal key={card.key} delayMs={idx * 70}>
                <button
                  type="button"
                  onClick={card.onClick}
                  className={`prepex-card-hover group w-full text-left h-full rounded-3xl border p-6 shadow-sm flex flex-col justify-between ${
                    card.highlight
                      ? 'border-[#214C38]/20 bg-gradient-to-br from-[#DDEBDD] to-[#F7F5EC]'
                      : 'border-[#E1E2D7] bg-white'
                  }`}
                >
                  <div>
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DDEBDD] text-[#347653] transition duration-300 group-hover:bg-[#347653] group-hover:text-white group-hover:scale-105">
                      <Icon className="h-7 w-7" />
                    </div>
                    <h3 className="mt-5 font-editorial text-xl font-semibold text-[#214C38]">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#6E7A70]">{card.desc}</p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-[#347653]">
                    გახსნა{' '}
                    <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1" />
                  </span>
                </button>
              </ScrollReveal>
            );
          })}
        </div>
      </section>

      {/* 3. EXAM SIMULATION + LIVE COUNTDOWN SPLIT with scroll reveal */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-14">
        <div className="grid items-start gap-8 lg:grid-cols-[1.1fr_1fr]">
          <ScrollReveal>
            <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#347653]">
              გამოცდის სიმულაცია
            </p>
            <h2 className="mt-2 font-editorial text-3xl font-bold text-[#214C38]">
              სრული გამოცდა — დროით, სტრუქტურით და შედეგებით
            </h2>
            <p className="mt-3 max-w-xl text-[#6E7A70] leading-relaxed">
              ერთიანი ეროვნული გამოცდის ფორმატის სავარჯიშო სიმულაცია: აირჩიე ვერსია, იმუშავე ტაიმერით და ბოლოს ნახე ზუსტი ანალიზი. ეს არის PREPEX-ის სავარჯიშო სიმულაცია და არა ოფიციალური გამოცდის ფურცელი.
            </p>

            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {examFeatures.map(({ icon: Icon, title, desc }) => (
                <li key={title} className="rounded-2xl border border-[#E1E2D7] bg-white p-4">
                  <Icon className="h-5 w-5 text-[#347653]" />
                  <p className="mt-2 font-semibold text-[#214C38]">{title}</p>
                  <p className="mt-0.5 text-sm text-[#6E7A70]">{desc}</p>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => onNavigate('exam')}
              className="prepex-btn-glow mt-6 inline-flex items-center gap-1.5 rounded-full bg-[#347653] px-7 py-3 text-sm font-semibold text-white hover:bg-[#214C38]"
            >
              სრული სიმულაცია <ArrowUpRight className="h-4 w-4" />
            </button>
            </div>
          </ScrollReveal>

          {/* Live Ticking Countdown Card */}
          <ScrollReveal delayMs={120}>
            <div className="space-y-5">
            <div className="prepex-card-hover relative overflow-hidden rounded-[1.75rem] border border-[#214C38]/15 bg-gradient-to-br from-[#DDEBDD] via-[#EAF2E8] to-[#FBF8F0] p-6 sm:p-7">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#347653]">
                <CalendarClock className="h-4 w-4" />
                გამოცდამდე დარჩენილი დრო
              </div>
              <h3 className="mt-2 font-editorial text-xl font-bold text-[#214C38]">
                {d?.examTitle || 'ეროვნული გამოცდები'}
              </h3>

              {hasExamDate ? (
                <>
                  <p className="mt-1 text-xs text-[#6E7A70]">
                    თარიღი: {formatGeorgianDate(d!.examDate)}
                  </p>
                  <div className="mt-6 flex flex-wrap gap-2.5">
                    {COUNTDOWN_UNIT(cDays, 'დღე')}
                    {COUNTDOWN_UNIT(cHours, 'საათი')}
                    {COUNTDOWN_UNIT(cMins, 'წუთი')}
                    {COUNTDOWN_UNIT(cSecs, 'წამი')}
                  </div>
                  <p className="mt-5 text-sm text-[#4F5D52]">
                    ყოველდღიური თანმიმდევრული მეცადინეობა საუკეთესო შედეგამდე მიგიყვანს.
                  </p>
                </>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-[#214C38]/25 bg-white/70 p-5 text-center space-y-2.5">
                  <p className="text-sm font-medium text-[#214C38]">
                    გამოცდის თარიღი ჯერ არ არის გამოქვეყნებული
                  </p>
                  <p className="text-xs text-[#5F6C62]">
                    თარიღის დამატების შემდეგ უკუთვლა ავტომატურად ამოქმედდება.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('exam')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#347653] hover:underline"
                  >
                    სიმულაციის გახსნა →
                  </button>
                </div>
              )}
            </div>

            {/* Compact Personal Progress Summary */}
            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="rounded-2xl border border-[#E1E2D7] bg-white p-4">
                <div className="flex items-center justify-between text-xs text-[#778278] mb-1">
                  <span>დღევანდელი აქტივობა</span>
                  <TrendingUp className="h-4 w-4 text-[#347653]" />
                </div>
                <div className="font-editorial text-2xl font-bold text-[#214C38]">
                  {d?.todayActions ?? 0}
                </div>
                <div className="text-[11px] text-[#778278] mt-0.5">
                  აქტიური დღეები: {d?.activeDaysCount ?? 0}
                </div>
              </div>
              <div className="rounded-2xl border border-[#E1E2D7] bg-white p-4">
                <div className="flex items-center justify-between text-xs text-[#778278] mb-1">
                  <span>გამოცდები</span>
                  <ClipboardCheck className="h-4 w-4 text-[#347653]" />
                </div>
                <div className="font-editorial text-2xl font-bold text-[#214C38]">
                  {user ? d?.attemptsCount ?? 0 : d?.examsCount ?? 0}
                </div>
                <div className="text-[11px] text-[#778278] mt-0.5">
                  {user ? `საშუალო: ${d?.averagePercentage ?? 0}%` : 'ხელმისაწვდომი ტესტი'}
                </div>
              </div>
            </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* 4. ACTIVITY CALENDAR & RECENT ACTIVITY */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <ScrollReveal>
          <div className="grid gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-7 rounded-3xl border border-[#E1E2D7] bg-white p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
              <div>
                <h2 className="font-editorial text-xl font-bold text-[#214C38]">
                  ბოლო სასწავლო აქტივობები
                </h2>
                <p className="text-xs text-[#778278] mt-0.5">
                  შენი ყოველდღიური ნაბიჯები PREPEX-ზე
                </p>
              </div>
              <button
                type="button"
                onClick={() => (user ? onNavigate('profile') : onOpenAuth('login'))}
                className="text-xs font-semibold text-[#347653] hover:underline underline-offset-2"
              >
                პირადი პროგრესი →
              </button>
            </div>

            {!user ? (
              <div className="rounded-2xl border border-[#E1E2D7] bg-[#FBF8F0] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-sm text-[#4F5D52]">
                  შედი ანგარიშში, რომ შეინახო სტრეკი, კალენდარი, წაკითხული თავები და გამოცდის შედეგები.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="rounded-full bg-[#347653] px-5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#214C38]"
                >
                  შესვლა
                </button>
              </div>
            ) : d?.recentActivities?.length ? (
              <div className="divide-y divide-[#ECEEE6]">
                {d.recentActivities.slice(0, 6).map((act) => (
                  <div
                    key={act.date}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5"
                  >
                    <span className="text-sm text-[#26372D]">
                      {act.actionsSummary.slice(0, 2).join(' · ') || 'სასწავლო აქტივობა'}
                    </span>
                    <span className="text-xs text-[#778278] tabular-nums whitespace-nowrap shrink-0">
                      {formatGeorgianDate(act.date)} · {act.actionCount} აქტივობა
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#778278]">
                ჯერ სასწავლო აქტივობა არ დაფიქსირებულა. გახსენი თავი ან შეასრულე ტესტი.
              </p>
            )}
          </div>

          <div className="lg:col-span-5">
            <ActivityCalendar
              days={d?.calendarDays ?? []}
              currentStreak={d?.currentStreak ?? 0}
              bestStreak={d?.bestStreak ?? 0}
            />
          </div>
          </div>
        </ScrollReveal>
      </section>
    </div>
  );
}
