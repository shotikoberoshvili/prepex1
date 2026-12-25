import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import type { DailyActivityItem } from '../types/prepex';

interface ActivityCalendarProps {
  days: DailyActivityItem[];
  currentStreak: number;
  bestStreak: number;
  compact?: boolean;
}

const MONTH_NAMES = [
  'იანვარი',
  'თებერვალი',
  'მარტი',
  'აპრილი',
  'მაისი',
  'ივნისი',
  'ივლისი',
  'აგვისტო',
  'სექტემბერი',
  'ოქტომბერი',
  'ნოემბერი',
  'დეკემბერი',
];

const WEEKDAYS = ['ორშ', 'სამ', 'ოთხ', 'ხუთ', 'პარ', 'შაბ', 'კვი'];

export function ActivityCalendar({ days, currentStreak, bestStreak, compact = false }: ActivityCalendarProps) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDay, setSelectedDay] = useState<DailyActivityItem | null>(null);

  const dayMap = useMemo(() => {
    const map = new Map<string, DailyActivityItem>();
    for (const d of days) map.set(d.date, d);
    return map;
  }, [days]);

  const calendarCells = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Monday-first offset
    const startOffset = (first.getDay() + 6) % 7;
    const cells: Array<{ dateKey: string; dayNum: number } | null> = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) {
      const key = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateKey: key, dayNum: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  return (
    <div className={`paper-card rounded-3xl ${compact ? 'p-4 sm:p-5' : 'p-4 sm:p-6'}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="font-semibold text-[#214C38] text-base">სასწავლო კალენდარი</h3>
          <div className="flex items-center gap-2 text-xs text-[#6E7A70] mt-0.5 tabular-nums">
            <span className="inline-flex items-center gap-1 text-[#9E6012] font-medium">
              <Flame size={13} />
              სტრეკი: {currentStreak} დღე
            </span>
            <span aria-hidden="true">·</span>
            <span>საუკეთესო: {bestStreak} დღე</span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={prevMonth}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#4A574D] hover:bg-[#EEF4EC] transition-colors"
            aria-label="წინა თვე"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="text-xs sm:text-sm font-medium text-[#214C38] min-w-[100px] sm:min-w-[122px] text-center">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </span>
          <button
            type="button"
            onClick={nextMonth}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#4A574D] hover:bg-[#EEF4EC] transition-colors"
            aria-label="შემდეგი თვე"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
        {WEEKDAYS.map((w) => (
          <div key={w} className="text-[10px] sm:text-[11px] font-medium text-[#778278] py-1">
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {calendarCells.map((cell, idx) => {
          if (!cell) return <div key={`e-${idx}`} className="h-8 sm:h-9" />;
          const act = dayMap.get(cell.dateKey);
          const isToday = cell.dateKey === todayKey;
          const active = Boolean(act && act.actionCount > 0);
          const isSelected = selectedDay?.date === cell.dateKey;

          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => setSelectedDay(act ?? { date: cell.dateKey, actionCount: 0, actionsSummary: [] })}
              className={`h-8 sm:h-9 rounded-lg text-[11px] sm:text-xs tabular-nums transition-colors flex flex-col items-center justify-center relative ${
                active
                  ? 'bg-[#347653] text-white font-semibold hover:bg-[#214C38]'
                  : isToday
                  ? 'bg-[#EDF2ED] text-[#214C38] font-semibold border border-[#347653]/40'
                  : 'text-[#3F4A41] hover:bg-[#F7F5EC]'
              } ${isSelected ? 'ring-2 ring-[#347653] ring-offset-1' : ''}`}
              title={active ? `${cell.dateKey}: ${act!.actionCount} აქტივობა` : cell.dateKey}
            >
              {cell.dayNum}
            </button>
          );
        })}
      </div>

      {selectedDay && (
        <div className="mt-4 pt-3 border-t border-[#ECEEE6] text-xs text-[#4A574D]">
          <div className="font-medium text-[#214C38] tabular-nums mb-1">
            {selectedDay.date} ·{' '}
            {selectedDay.actionCount > 0
              ? `${selectedDay.actionCount} სასწავლო აქტივობა`
              : 'ამ დღეს აქტივობა არ დაფიქსირებულა'}
          </div>
          {selectedDay.actionsSummary.length > 0 && (
            <ul className="space-y-1 text-[#6E7A70] mt-1">
              {selectedDay.actionsSummary.map((line, idx) => (
                <li key={idx}>— {line}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
