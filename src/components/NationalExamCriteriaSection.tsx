import React, { useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  FileEdit,
  FileText,
  PenTool,
  Scale,
  Table2,
} from 'lucide-react';

type CriteriaTab =
  | 'points'
  | 'scoring'
  | 'editing'
  | 'comprehension'
  | 'essay'
  | 'schemes';

const CRITERIA_TABS: Array<{ id: CriteriaTab; label: string }> = [
  { id: 'points', label: 'ქულების განაწილება' },
  { id: 'scoring', label: 'სწორი და არასწორი პასუხები' },
  { id: 'editing', label: 'რედაქტირების კრიტერიუმები (16 ქ.)' },
  { id: 'comprehension', label: 'გააზრების შეფასება (12 ქ.)' },
  { id: 'essay', label: 'წერითი დავალების კრიტერიუმები (32 ქ.)' },
  { id: 'schemes', label: 'ოფიციალური სქემები' },
];

const ESSAY_TEN_CRITERIA = [
  {
    num: 1,
    title: 'დავალების პირობის გაგება და ადეკვატურობა',
    detail: 'ფასდება, რამდენად პასუხობს ნაშრომი დავალების პირობით მოთხოვნილ საკითხს.',
  },
  {
    num: 2,
    title: 'ნაშრომის აგება (სტრუქტურა და აბზაცები)',
    detail: 'ფასდება კომპოზიციური მთლიანობა: შესავალი, ძირითადი ნაწილი, დასკვნა და აბზაცური დაყოფა.',
  },
  {
    num: 3,
    title: 'მხატვრული ტექსტის ანალიზი',
    detail: 'ფასდება ტექსტის პრობლემატიკისა და ავტორისეული პოზიციის ანალიზი (შინაარსის უბრალო გადათქმა დაბალ ქულას იღებს).',
  },
  {
    num: 4,
    title: 'პრობლემის აქტუალობის გააზრება',
    detail: 'ფასდება ტექსტში წამოჭრილი პრობლემის გააზრება და დაკავშირება ზოგადსაკაცობრიო ან თანამედროვე კონტექსტთან.',
  },
  {
    num: 5,
    title: 'მსჯელობის თანმიმდევრულობა და დასაბუთება',
    detail: 'ფასდება თეზისის სიცხადე, ლოგიკური გადასვლები და არგუმენტაციის სიმყარე.',
  },
  {
    num: 6,
    title: 'ფაქტობრივი სიზუსტე და მაგალითები',
    detail: 'ფასდება ტექსტიდან მოყვანილი დეტალებისა და მაგალითების სიზუსტე (ფაქტობრივი შეცდომა ქულას ამცირებს).',
  },
  {
    num: 7,
    title: 'ლექსიკა და სტილი',
    detail: 'ფასდება ლექსიკური სიზუსტე და სტილისტური გამართულობა (მინიმუმ 150 სიტყვის პირობის დაცვისას).',
  },
  {
    num: 8,
    title: 'მორფოლოგია და ორთოგრაფია',
    detail: 'ფასდება ქულა დაშვებული მორფოლოგიურ-ორთოგრაფიული შეცდომების რაოდენობის მიხედვით (მინიმუმ 150 სიტყვა).',
  },
  {
    num: 9,
    title: 'სინტაქსი',
    detail: 'ფასდება ქულა სინტაქსური შეცდომების რაოდენობისა და სიმძიმის მიხედვით (მინიმუმ 150 სიტყვა).',
  },
  {
    num: 10,
    title: 'პუნქტუაცია',
    detail: 'ფასდება ქულა პუნქტუაციური შეცდომების რაოდენობის მიხედვით (მინიმუმ 150 სიტყვა).',
  },
];

export function NationalExamCriteriaSection() {
  const [active, setActive] = useState<CriteriaTab>('points');

  return (
    <section className="rounded-3xl border border-[#DCE5DC] bg-[#FFFDF7] p-5 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#DCECE0] px-3.5 py-1 text-xs font-bold text-[#214C38]">
            <Award className="h-3.5 w-3.5" />
            NAEC-ის ოფიციალური შეფასების სქემები (naec.ge)
          </div>
          <h1 className="font-editorial text-2xl sm:text-4xl font-bold leading-tight text-[#1D3528]">
            ეროვნული გამოცდის შეფასების კრიტერიუმები
          </h1>
          <p className="text-sm sm:text-[15px] leading-relaxed text-[#4C5E53]">
            ამ გვერდზე მოცემულია მხოლოდ შეფასებასთან და ქულების მინიჭებასთან დაკავშირებული
            ოფიციალური კრიტერიუმები და სქემები.
          </p>
        </div>

        <div className="rounded-2xl border border-[#C6DBC9] bg-[#EEF5EF] px-5 py-3 text-center sm:text-right shrink-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#347653]">
            მაქსიმალური ქულა
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[#1D3528] tabular-nums">
            60 ქულა
          </div>
          <div className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#4A6052]">
            <Clock className="h-3.5 w-3.5" />2027 ფორმატი · 3 სთ 30 წთ
          </div>
        </div>
      </div>

      {/* Sub-navigation pills */}
      <div className="flex flex-wrap gap-2 border-b border-[#E7E3D7] pb-4">
        {CRITERIA_TABS.map((t) => {
          const isSelected = active === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActive(t.id)}
              className={`rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition ${
                isSelected
                  ? 'bg-[#347653] text-white shadow-xs'
                  : 'border border-[#E1E2D7] bg-white text-[#3B4C41] hover:bg-[#EEF4EF]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. ქულების განაწილება და მაქსიმალური ქულები */}
      {active === 'points' && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-[#DFDAD0] bg-white p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F9F1E1] text-[#8A5A16]">
                  <FileEdit className="h-4.5 w-4.5" />
                </span>
                <span className="rounded-full bg-[#F9F1E1] px-3 py-1 text-xs font-bold text-[#8A5A16] tabular-nums">
                  16 ქულა
                </span>
              </div>
              <h2 className="font-editorial text-lg font-bold text-[#1D3528]">
                I. ტექსტის რედაქტირება
              </h2>
              <div className="text-xs text-[#526358] space-y-1 tabular-nums">
                <div>• მაქსიმალური ქულა: <strong>16 ქულა</strong> (26.7%)</div>
                <div>• 2026 წლის ოფიციალური ქვექულები: <strong>8 + 2 + 6</strong></div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#DFDAD0] bg-white p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#E4F0E5] text-[#214C38]">
                  <FileText className="h-4.5 w-4.5" />
                </span>
                <span className="rounded-full bg-[#E4F0E5] px-3 py-1 text-xs font-bold text-[#214C38] tabular-nums">
                  12 ქულა
                </span>
              </div>
              <h2 className="font-editorial text-lg font-bold text-[#1D3528]">
                II. წაკითხულის გააზრება
              </h2>
              <div className="text-xs text-[#526358] space-y-1 tabular-nums">
                <div>• მაქსიმალური ქულა: <strong>12 ქულა</strong> (20%)</div>
                <div>• პუბლიცისტური / სამეცნიერო-პოპულარული ტექსტი (2027)</div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#DFDAD0] bg-white p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#E5F2F0] text-[#1F564F]">
                  <PenTool className="h-4.5 w-4.5" />
                </span>
                <span className="rounded-full bg-[#E5F2F0] px-3 py-1 text-xs font-bold text-[#1F564F] tabular-nums">
                  32 ქულა
                </span>
              </div>
              <h2 className="font-editorial text-lg font-bold text-[#1D3528]">
                III. წერითი დავალება
              </h2>
              <div className="text-xs text-[#526358] space-y-1 tabular-nums">
                <div>• მაქსიმალური ქულა: <strong>32 ქულა</strong> (53.3%)</div>
                <div>• შეფასება 10 ძირითადი კრიტერიუმით</div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#C6DBC9] bg-[#EEF5EF] p-4 flex flex-wrap items-center justify-between gap-2 text-sm text-[#1D3528] tabular-nums">
            <span className="font-semibold">ჯამური საგამოცდო ქულა (2027 ფორმატი):</span>
            <span className="font-bold text-base">16 + 12 + 32 = 60 ქულა</span>
          </div>
        </div>
      )}

      {/* 2. სწორი და არასწორი პასუხების შეფასება */}
      {active === 'scoring' && (
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E1E2D7] bg-white p-5 space-y-2.5">
            <h2 className="inline-flex items-center gap-2 font-editorial text-lg font-bold text-[#8A5A16]">
              <Scale className="h-4.5 w-4.5" /> რედაქტირება (16 ქ.)
            </h2>
            <ul className="space-y-2 text-xs sm:text-sm leading-relaxed text-[#3B4A3F]">
              <li>• სწორად გასწორებული შეცდომა: <strong>+1 ქულა</strong></li>
              <li>• არასწორი ან ზედმეტი ცვლილება: <strong>−1 ქულა</strong> (ერთი შეცდომა ფასდება ერთხელ)</li>
              <li>• გამორჩენილი შეცდომა: <strong>0 ქულა</strong> (დამატებითი მინუსის გარეშე)</li>
              <li>• მხოლოდ ფრაგმენტების ამოწერა: <strong>0 ქულა</strong> (ოფიციალური წესით)</li>
              <li>• მინიმალური ქულა: <strong>0</strong></li>
            </ul>
          </div>

          <div className="rounded-2xl border border-[#E1E2D7] bg-white p-5 space-y-2.5">
            <h2 className="inline-flex items-center gap-2 font-editorial text-lg font-bold text-[#214C38]">
              <CheckCircle2 className="h-4.5 w-4.5" /> გააზრება (12 ქ.)
            </h2>
            <ul className="space-y-2 text-xs sm:text-sm leading-relaxed text-[#3B4A3F]">
              <li>• სწორი პასუხი: <strong>+1 ქულა</strong></li>
              <li>• არასწორი პასუხი: <strong>0 ქულა</strong> (ქულა არ აკლდება)</li>
              <li>• გამოტოვებული კითხვა: <strong>0 ქულა</strong></li>
              <li>• მაქსიმალური ქულა: <strong>12 ქულა</strong></li>
              <li>• მინიმალური ქულა: <strong>0</strong></li>
            </ul>
          </div>

          <div className="rounded-2xl border border-[#E1E2D7] bg-white p-5 space-y-2.5">
            <h2 className="inline-flex items-center gap-2 font-editorial text-lg font-bold text-[#1F564F]">
              <PenTool className="h-4.5 w-4.5" /> წერითი დავალება (32 ქ.)
            </h2>
            <ul className="space-y-2 text-xs sm:text-sm leading-relaxed text-[#3B4A3F]">
              <li>• ფასდება <strong>10 კრიტერიუმის</strong> ქულების ჯამით</li>
              <li>• <strong>150 სიტყვაზე ნაკლები</strong> ნაშრომისას ენობრივი კრიტერიუმები (№7–10) ფასდება <strong>0 ქულით</strong></li>
              <li>• მაქსიმალური ქულა: <strong>32 ქულა</strong></li>
              <li>• მინიმალური ქულა: <strong>0</strong></li>
            </ul>
          </div>
        </div>
      )}

      {/* 3. რედაქტირების შეფასების კრიტერიუმები */}
      {active === 'editing' && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-[#DFDAD0] bg-white p-5 space-y-1.5">
              <div className="text-xs font-bold text-[#8A5A16] tabular-nums">8 ქულა (2026 სქემა)</div>
              <h3 className="font-semibold text-[#1D3528]">
                მორფოლოგიურ-ორთოგრაფიული, სინტაქსური და მექანიკური შეცდომები
              </h3>
              <p className="text-xs leading-relaxed text-[#526358]">
                მაქსიმუმი — 8 ქულა; ფასდება ამ კატეგორიის შეცდომების სწორი გასწორება.
              </p>
            </div>
            <div className="rounded-2xl border border-[#DFDAD0] bg-white p-5 space-y-1.5">
              <div className="text-xs font-bold text-[#8A5A16] tabular-nums">2 ქულა (2026 სქემა)</div>
              <h3 className="font-semibold text-[#1D3528]">
                სტილისტური და ტექსტობრივი ხარვეზები
              </h3>
              <p className="text-xs leading-relaxed text-[#526358]">
                მაქსიმუმი — 2 ქულა; ფასდება სტილისტური და ტექსტობრივი უზუსტობების გასწორება.
              </p>
            </div>
            <div className="rounded-2xl border border-[#DFDAD0] bg-white p-5 space-y-1.5">
              <div className="text-xs font-bold text-[#8A5A16] tabular-nums">6 ქულა (2026 სქემა)</div>
              <h3 className="font-semibold text-[#1D3528]">პუნქტუაცია</h3>
              <p className="text-xs leading-relaxed text-[#526358]">
                მაქსიმუმი — 6 ქულა; ფასდება სასვენი ნიშნების სწორი განლაგება მთლიან ტექსტში.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#C3DBC9] bg-[#F2F8F3] p-4 sm:p-5 text-sm leading-relaxed text-[#1F3F2E] space-y-1.5">
            <div className="font-bold">ქულის გამოთვლის წესი (სრული ტექსტის შემოწმება):</div>
            <p className="text-xs sm:text-sm tabular-nums">
              თუ ტექსტში არის <strong>14</strong> შესასწორებელი შეცდომა, სწორად გასწორდა{' '}
              <strong>10</strong> (+10 ქ.) და არასწორად შეიცვალა <strong>4</strong> (−4 ქ.) —
              საბოლოო ქულაა <strong>10 − 4 = 6</strong>. გამორჩენილი შეცდომა დამატებით მინუსს
              არ იძლევა (0 ქ.) და არცერთი შეცდომა ორჯერ არ ფასდება. ოფიციალურ გამოცდაზე
              მხოლოდ ფრაგმენტების ამოწერა ფასდება <strong>0 ქულით</strong>.
            </p>
          </div>
        </div>
      )}

      {/* 4. გააზრების დავალებების შეფასება */}
      {active === 'comprehension' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E1E2D7] bg-white p-5 sm:p-6 space-y-2.5">
            <h2 className="inline-flex items-center gap-2 font-editorial text-lg font-bold text-[#214C38]">
              <FileText className="h-5 w-5 text-[#347653]" /> პუბლიცისტური / არამხატვრული ტექსტი (12 ქ.)
            </h2>
            <ul className="space-y-1.5 text-sm text-[#314135] tabular-nums">
              <li>• 2027 წლის ოფიციალური ფორმატით — <strong>მაქსიმუმ 12 ქულა</strong>.</li>
              <li>• თითოეული სწორი არჩევითი პასუხი = <strong>1 ქულა</strong>.</li>
              <li>• არასწორი ან გამოტოვებული პასუხი = <strong>0 ქულა</strong> (მინუს-ქულები არ მოქმედებს).</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-[#E1E2D7] bg-white p-5 sm:p-6 space-y-2.5">
            <h2 className="inline-flex items-center gap-2 font-editorial text-lg font-bold text-[#214C38]">
              <BookOpenCheck className="h-5 w-5 text-[#347653]" /> მხატვრული ტექსტის გააზრება
            </h2>
            <ul className="space-y-1.5 text-sm text-[#314135] tabular-nums">
              <li>• დახურული კითხვების შეფასების იგივე პრინციპი: სწორი = <strong>1 ქულა</strong>, არასწორი/გამოტოვებული = <strong>0 ქულა</strong>.</li>
              <li>• მინუს-ქულები არ მოქმედებს; თითოეული კითხვა ფასდება დამოუკიდებლად.</li>
              <li>• 2027 წლის ოფიციალურ საგამოცდო ტესტში მხატვრული ტექსტის გააზრება ჩანაცვლებულია პუბლიცისტური / სამეცნიერო-პოპულარული ნაწილით (12 ქ.), ხოლო მხატვრული ტექსტი ფასდება წერით დავალებაში (32 ქ.).</li>
            </ul>
          </div>
        </div>
      )}

      {/* 5. წერითი დავალების შეფასების კრიტერიუმები */}
      {active === 'essay' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 font-editorial text-xl font-bold text-[#214C38]">
              <PenTool className="h-5 w-5 text-[#347653]" /> წერითი დავალების 10 შეფასების კრიტერიუმი (32 ქ.)
            </h2>
            <span className="rounded-full bg-[#FCEFEE] border border-[#F2CECC] px-3 py-1 text-xs font-semibold text-[#8F2B27] tabular-nums">
              ზღვარი: მინიმუმ 150 სიტყვა
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {ESSAY_TEN_CRITERIA.map((c) => (
              <div key={c.num} className="flex items-start gap-3 rounded-2xl border border-[#E1E2D7] bg-white p-4">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#347653] text-xs font-bold text-white tabular-nums">
                  {c.num}
                </span>
                <div>
                  <div className="text-sm font-bold text-[#1D3528]">{c.title}</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#526358]">{c.detail}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl border border-[#E6D1A8] bg-[#FBF6EA] px-4 py-3 text-xs leading-relaxed text-[#5C441B]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#8A5A16]" />
            <span>
              <strong>ქულების სტატუსი:</strong> წერითი დავალების მაქსიმალური ქულაა{' '}
              <strong>32 ქულა</strong>. 2027 წლის ოფიციალური საგამოცდო ფორმატის ქვეკრიტერიუმების
              (№1–10) ზუსტი ქულობრივი წონები დასტურდება <em>naec.ge</em>-ზე გამოქვეყნებული
              საბოლოო შეფასების სქემით.
            </span>
          </div>
        </div>
      )}

      {/* 6. ეროვნული გამოცდის ოფიციალური შეფასების სქემები (საერთო ცხრილი) */}
      {active === 'schemes' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[#214C38]">
            <Table2 className="h-5 w-5 text-[#347653]" />
            <h2 className="font-editorial text-xl font-bold">
              ოფიციალური შეფასების სქემების შემაჯამებელი ცხრილი
            </h2>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#DFDAD0] bg-white">
            <table className="w-full min-w-[600px] text-left text-xs sm:text-sm">
              <thead className="bg-[#EEF5EF] text-[#1D3528]">
                <tr>
                  <th className="px-4 py-3 font-bold">დავალება</th>
                  <th className="px-4 py-3 font-bold">მაქს. ქულა</th>
                  <th className="px-4 py-3 font-bold">სქემის სტრუქტურა</th>
                  <th className="px-4 py-3 font-bold">ქულების დაკლება / ზღვარი</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEE6] text-[#314135] tabular-nums">
                <tr>
                  <td className="px-4 py-3 font-semibold text-[#1D3528]">I. ტექსტის რედაქტირება</td>
                  <td className="px-4 py-3 font-bold text-[#8A5A16]">16 ქ.</td>
                  <td className="px-4 py-3">8 (გრამ./ორთ./სინტ./მექ.) + 2 (სტილი) + 6 (პუნქტ.) — 2026 ოფიციალური სქემა</td>
                  <td className="px-4 py-3">არასწორი/ზედმეტი: −1; გამოტოვებული: 0; ფრაგმენტები: 0 ქ.</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-[#1D3528]">II. წაკითხულის გააზრება</td>
                  <td className="px-4 py-3 font-bold text-[#214C38]">12 ქ.</td>
                  <td className="px-4 py-3">პუბლიცისტური / სამეცნიერო-პოპულარული ტექსტი (2027 ფორმატი)</td>
                  <td className="px-4 py-3">სწორი: +1; არასწორი/გამოტოვებული: 0 (მინუსის გარეშე)</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-[#1D3528]">III. წერითი დავალება</td>
                  <td className="px-4 py-3 font-bold text-[#1F564F]">32 ქ.</td>
                  <td className="px-4 py-3">10 ძირითადი კრიტერიუმი (ქვეწონები ზუსტდება naec.ge-ზე)</td>
                  <td className="px-4 py-3">150 სიტყვაზე ნაკლებზე №7–10 კრიტერიუმები = 0 ქ.</td>
                </tr>
                <tr className="bg-[#FAF8F1] font-bold text-[#1D3528]">
                  <td className="px-4 py-3">სულ</td>
                  <td className="px-4 py-3">60 ქ.</td>
                  <td className="px-4 py-3">3 სთ 30 წთ (210 წთ)</td>
                  <td className="px-4 py-3">წყარო: შეფასებისა და გამოცდების ეროვნული ცენტრი (naec.ge)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
