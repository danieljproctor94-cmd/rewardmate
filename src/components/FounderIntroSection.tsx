import { Award } from 'lucide-react';

export function FounderIntroSection() {
  return (
    <section
      id="founder"
      className="w-full bg-white py-16 sm:py-20 mt-14 border-y border-slate-200/70"
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center text-left">
          {/* Left Column: Founder Award Photo */}
          <div className="lg:col-span-5">
            <img
              src="/daniel-proctor-award.jpg"
              alt="Daniel Proctor — Founder of Reward Mate"
              width={600}
              height={500}
              className="w-full aspect-[1.2] object-cover rounded-[32px] shadow-lg border border-slate-100"
            />
          </div>

          {/* Right Column: Founder Story & Business Excellence Card */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <span className="inline-block text-xs font-extrabold uppercase tracking-widest text-[#0052FF] mb-2">
                About the Founder
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-[#020202] tracking-tight">
                Hey, I&apos;m Daniel Proctor
              </h2>
            </div>

            <div className="space-y-4 text-sm sm:text-base leading-relaxed text-[#3F3F3F]">
              <p>
                Since 2015, I&apos;ve lived and breathed performance marketing as a hands-on
                affiliate, entrepreneur, and business owner. Working across hundreds of campaigns,
                I saw firsthand how underserved local brands and publishers were by clunky,
                expensive legacy networks built for overseas markets.
              </p>
              <p>
                I started Reward Mate with a clear mission: to deliver the best possible affiliate
                management and tracking technology for Australasian businesses. From accurate
                server-to-server attribution and seamless e-commerce integrations to hands-on
                local partnership support, Reward Mate gives Australian and New Zealand brands a
                faster, fairer, and more transparent way to scale risk-free revenue.
              </p>
            </div>

            {/* Credentials Sub-Card */}
            <div className="bg-slate-50 border border-slate-100 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
              <div className="flex items-center gap-4">
                <div className="h-11 w-11 rounded-2xl bg-[#0052FF]/10 text-[#0052FF] flex items-center justify-center shrink-0">
                  <Award className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-[#020202]">
                    Business Excellence
                  </h3>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mt-0.5">
                    Award-Winning Industry Performance
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/70 bg-white px-3 py-2 sm:max-w-[220px] shrink-0">
                <img
                  src="/business-excellence-winners.avif"
                  alt="Business Excellence Awards Winners"
                  className="h-8 sm:h-9 w-auto object-contain"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
