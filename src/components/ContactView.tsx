import React, { useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Mail,
  MessageSquare,
  Send,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AppRoute, AuthUser } from '../types/prepex';

interface ContactViewProps {
  user: AuthUser | null;
  onNavigate: (route: AppRoute) => void;
}

export function ContactView({ user, onNavigate }: ContactViewProps) {
  const [name, setName] = useState(user ? `${user.firstName} ${user.lastName}`.trim() : '');
  const [email, setEmail] = useState(user?.email || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, subject, message }),
      });
      setSent(true);
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეტყობინების გაგზავნა ვერ მოხერხდა.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8 animate-prepex-in max-w-5xl mx-auto">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#347653]">
          დაკავშირება
        </p>
        <h1 className="mt-1 font-editorial text-3xl sm:text-4xl font-bold text-[#214C38]">
          კონტაქტი
        </h1>
        <p className="mt-2 max-w-2xl text-sm sm:text-base text-[#6E7A70] leading-relaxed">
          გაქვს შეკითხვა სასწავლო მასალებთან, გამოცდის სიმულაციასთან ან ტექნიკურ მხარესთან დაკავშირებით? მოგვწერე და აუცილებლად გიპასუხებთ.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 rounded-3xl border border-[#E1E2D7] bg-white p-6 sm:p-8">
          {sent ? (
            <div className="py-10 text-center space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EAF5EF] text-[#266349]">
                <CheckCircle2 size={28} />
              </div>
              <h2 className="font-editorial text-2xl font-bold text-[#214C38]">
                შეტყობინება მიღებულია!
              </h2>
              <p className="mx-auto max-w-md text-sm text-[#5F6C62] leading-relaxed">
                მადლობა დაკავშირებისთვის. თქვენი წერილი წარმატებით შეინახა და ადმინისტრაცია მალე გაეცნობა.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="rounded-full border border-[#214C38]/20 px-6 py-2.5 text-sm font-semibold text-[#214C38] hover:bg-[#DDEBDD]"
              >
                ახალი შეტყობინების გაგზავნა
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-editorial text-xl font-semibold text-[#214C38] flex items-center gap-2">
                <MessageSquare size={18} className="text-[#347653]" /> მოგვწერე შეტყობინება
              </h2>

              {error && (
                <div className="rounded-xl border border-[#F2CECC] bg-[#FCEFEE] px-4 py-3 text-sm text-[#992F2B]">
                  {error}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A574D] mb-1.5">
                    სახელი და გვარი *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="მაგ: ნინო ბერიძე"
                    className="w-full rounded-xl border border-[#E1E2D7] bg-[#FBF8F0]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#347653] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A574D] mb-1.5">
                    ელფოსტა *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="example@mail.ge"
                    className="w-full rounded-xl border border-[#E1E2D7] bg-[#FBF8F0]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#347653] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A574D] mb-1.5">
                  თემა
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="მაგ: სასწავლო მასალის დამატების თხოვნა"
                  className="w-full rounded-xl border border-[#E1E2D7] bg-[#FBF8F0]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#347653] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A574D] mb-1.5">
                  შეტყობინება *
                </label>
                <textarea
                  rows={5}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="დაწერე შენი შეკითხვა ან შეთავაზება..."
                  className="w-full rounded-xl border border-[#E1E2D7] bg-[#FBF8F0]/50 px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:border-[#347653] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-full bg-[#347653] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#214C38] disabled:opacity-50"
              >
                <Send size={15} />
                {submitting ? 'იგზავნება...' : 'გაგზავნა'}
              </button>
            </form>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-3xl border border-[#214C38]/15 bg-gradient-to-br from-[#DDEBDD] via-[#EAF2E8] to-[#FBF8F0] p-6 space-y-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#347653] shadow-xs">
              <Bot size={22} />
            </div>
            <h3 className="font-editorial text-lg font-bold text-[#214C38]">
              სწრაფი დახმარება PIPO-სთან
            </h3>
            <p className="text-sm leading-relaxed text-[#4F5D52]">
              სასწავლო კითხვებზე, ტერმინებსა და პლატფორმაზე ნავიგაციისთვის გამოიყენე ქვედა მარჯვენა კუთხეში არსებული PIPO AI ასისტენტი — იგი მყისიერად გიპასუხებს.
            </p>
          </div>

          <div className="rounded-3xl border border-[#E1E2D7] bg-white p-6 space-y-3">
            <h3 className="font-editorial text-lg font-semibold text-[#214C38] flex items-center gap-2">
              <Mail size={18} className="text-[#347653]" /> ხშირი თემები
            </h3>
            <ul className="space-y-2.5 text-sm text-[#5F6C62]">
              <li className="border-b border-[#ECEEE6] pb-2.5">
                პაროლის აღდგენა შეგიძლია „შესვლა“ ფანჯრიდან „დაგავიწყდა პაროლი?“ ბმულით.
              </li>
              <li className="border-b border-[#ECEEE6] pb-2.5">
                ახალი სავარჯიშოებისა და ნაწარმოებებისთვის გადადი{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('practice')}
                  className="font-semibold text-[#347653] hover:underline"
                >
                  პრაქტიკის
                </button>{' '}
                გვერდზე.
              </li>
              <li>
                სრული ტესტის გასავლელად ეწვიე{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('exam')}
                  className="font-semibold text-[#347653] hover:underline"
                >
                  გამოცდის სიმულაციას
                </button>
                .
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
