import React from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  Headphones,
  Target,
  Timer,
} from 'lucide-react';
import type { AppRoute } from '../types/prepex';

interface AboutViewProps {
  onNavigate: (route: AppRoute) => void;
}

export function AboutView({ onNavigate }: AboutViewProps) {
  const pillars = [
    {
      icon: BookOpen,
      title: '9-კომპონენტიანი ანალიზი',
      desc: 'თითოეული თავი მოიცავს მოკლე და ვრცელ შინაარსს, აუდიოტექსტს, ლექსიკონს, პერსონაჟებს, მთავარ სათქმელს, საკვანძო ეპიზოდებს, მხატვრულ ხერხებსა და თემატურ ანალიზს.',
    },
    {
      icon: Headphones,
      title: 'აუდიოსწავლება',
      desc: 'ჩაშენებული MP3 აუდიოფლეიერი სიჩქარის მართვით, გადახვევით და ბოლო გაჩერების ავტომატური დამახსოვრებით — მოსახერხებელია ნებისმიერ დროს.',
    },
    {
      icon: Timer,
      title: 'გამოცდის რეალური ფორმატი',
      desc: 'დროზე შეზღუდული სიმულაციები, 7 ტიპის დავალება, წინასწარი გადამოწმება, სერვერზე დათვლილი ქულები და დეტალური განმარტებები.',
    },
    {
      icon: Bot,
      title: 'PIPO AI ასისტენტი',
      desc: 'ჭკვიანი ვირტუალური დამხმარე, რომელიც იცნობს PREPEX-ის ბიბლიოთეკას, პასუხობს ქართულ ენაზე და გეხმარება სწავლის პროცესში.',
    },
  ];

  return (
    <div className="space-y-12 animate-prepex-in max-w-5xl mx-auto">
      <section className="rounded-[2rem] border border-[#E1E2D7] bg-white p-8 sm:p-12 space-y-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#347653]">
          ჩვენ შესახებ
        </p>
        <h1 className="font-editorial text-3xl sm:text-5xl font-bold leading-tight text-[#214C38]">
          PREPEX — ქართული ენისა და ლიტერატურის თანამედროვე სასწავლო სივრცე
        </h1>
        <p className="max-w-3xl text-base sm:text-lg leading-relaxed text-[#5F6C62]">
          PREPEX შექმნილია აბიტურიენტებისთვის, რომელთაც სურთ ერთიანი ეროვნული გამოცდებისთვის სისტემური, მშვიდი და შედეგიანი მომზადება. ჩვენ ვაერთიანებთ აკადემიურად ზუსტ სასწავლო მასალებს, პრაქტიკულ სავარჯიშოებს, აუდიოჩანაწერებსა და გამოცდის სიმულაციას ერთ სუფთა პლატფორმაში.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('practice')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#347653] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#214C38]"
          >
            პრაქტიკის დაწყება <ArrowUpRight size={16} />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="rounded-full border border-[#214C38]/20 bg-[#FBF8F0] px-6 py-3 text-sm font-semibold text-[#214C38] transition hover:bg-[#DDEBDD]"
          >
            დაგვიკავშირდი
          </button>
        </div>
      </section>

      <section className="space-y-6">
        <div className="space-y-1">
          <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#214C38]">
            როგორ გეხმარება PREPEX
          </h2>
          <p className="text-sm text-[#6E7A70]">
            ყველაფერი, რაც საჭიროა ენისა და ლიტერატურის სიღრმისეული გააზრებისთვის.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {pillars.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-3xl border border-[#E1E2D7] bg-white p-6 sm:p-7 space-y-3"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DDEBDD] text-[#347653]">
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="font-editorial text-xl font-semibold text-[#214C38]">{title}</h3>
              <p className="text-sm leading-relaxed text-[#6E7A70]">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-[#214C38]/15 bg-gradient-to-br from-[#DDEBDD] via-[#EAF2E8] to-[#FBF8F0] p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#347653]">
            <Target size={15} /> ჩვენი მიზანი
          </div>
          <h2 className="font-editorial text-2xl font-bold text-[#214C38]">
            ყოველდღიური მცირე ნაბიჯებით — დიდ შედეგამდე
          </h2>
          <p className="text-sm leading-relaxed text-[#4F5D52]">
            პირადი სტრეკი, აქტივობის კალენდარი და შენახული გამოცდის ისტორია გეხმარება შეინარჩუნო მოტივაცია და დაინახო რეალური პროგრესი ყოველ კვირა.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('exam')}
          className="rounded-full bg-[#214C38] px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-[#347653] shrink-0"
        >
          სრული სიმულაცია
        </button>
      </section>
    </div>
  );
}
