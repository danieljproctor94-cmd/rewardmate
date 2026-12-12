import { getAppUrl } from '../../lib/domain';
import { Shield, Award, Zap } from 'lucide-react';
import { useSEO } from '../../hooks/useSEO';
import { PublicHeader } from '../../components/PublicHeader';
import { PublicFooter } from '../../components/PublicFooter';

export default function About() {
  useSEO({
    title: 'Who We Are | Reward Mate Australia',
    description:
      "Learn about the mission, values, and team behind Reward Mate, Australia's independent performance marketing and CPA affiliate network.",
    noIndex: false,
  });

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#181818] font-sans selection:bg-[#0052FF]/15 overflow-x-hidden flex flex-col">
      <PublicHeader activePath="about" />

      <main className="flex-1 pb-16">
        {/* Hero Card */}
        <section className="pt-9">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-[9px] bg-white rm-hero-shadow p-8 sm:p-12 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0052FF]/20 bg-[#0052FF]/[0.06] px-3 py-1 text-xs font-semibold text-[#0052FF] mb-4">
                Queensland Owned &amp; Operated
              </span>
              <h1 className="text-[30px] sm:text-[42px] leading-[1.2] sm:leading-[50px] font-extrabold tracking-tight text-[#020202]">
                Who{' '}
                <span className="bg-gradient-to-r from-[#0052FF] via-[#2563EB] to-[#38BDF8] bg-clip-text text-transparent">
                  We Are
                </span>
              </h1>
              <p className="mt-3 text-[15px] leading-[24px] tracking-[0.2px] text-[#3F3F3F] max-w-2xl mx-auto">
                Pioneering a fairer, more transparent performance marketing ecosystem for
                independent Australian brands and elite publishers.
              </p>
            </div>
          </div>
        </section>

        {/* Mission & Numbers Split Card */}
        <section className="pt-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-[9px] bg-white rm-card-shadow p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-7 space-y-4">
                <h2 className="text-[24px] font-bold text-[#020202] leading-snug">
                  Reimagining Affiliate Marketing Down Under
                </h2>
                <p className="text-[15px] leading-[26px] tracking-[0.2px] text-[#181818]">
                  Reward Mate was founded with a singular purpose: to challenge the status quo of
                  affiliate networks. Traditional networks are built on legacy tracking systems,
                  hidden platform fees, and delayed payouts. We set out to change that by delivering
                  real-time wallet payout logic and robust, first-party cookie technology.
                </p>
                <p className="text-[15px] leading-[26px] tracking-[0.2px] text-[#181818]">
                  Today, we connect premium Australian advertisers with elite content publishers,
                  bloggers, loyalty systems, and growth agencies. We work strictly on a risk-free
                  cost-per-acquisition model&mdash;meaning brands only pay when they get
                  conversions, and publishers get credited instantly.
                </p>
              </div>

              <div className="lg:col-span-5 bg-[#FAFAFA] border border-[#A2A2A2]/25 rounded-[9px] p-6 grid grid-cols-2 gap-4">
                <div className="bg-white rounded-[6px] p-4 rm-card-shadow text-center">
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#0052FF]">2026</div>
                  <div className="text-xs font-medium text-[#3F3F3F] mt-1">Founded</div>
                </div>
                <div className="bg-white rounded-[6px] p-4 rm-card-shadow text-center">
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#0052FF]">10,000+</div>
                  <div className="text-xs font-medium text-[#3F3F3F] mt-1">Publishers</div>
                </div>
                <div className="bg-white rounded-[6px] p-4 rm-card-shadow text-center">
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#0052FF]">1.2M+</div>
                  <div className="text-xs font-medium text-[#3F3F3F] mt-1">Referrals Tracked</div>
                </div>
                <div className="bg-white rounded-[6px] p-4 rm-card-shadow text-center">
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#10B981]">100%</div>
                  <div className="text-xs font-medium text-[#3F3F3F] mt-1">CPA Risk-Free</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Principles */}
        <section className="pt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-6">
              <h2 className="text-[24px] font-bold text-[#020202]">Our Core Principles</h2>
              <p className="text-[15px] text-[#3F3F3F] mt-1">
                Anchored on three foundational values that ensure trust, technology, and local
                alignment.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-[9px] bg-white rm-card-shadow p-7 space-y-3.5">
                <div className="h-11 w-11 rounded-[10px] bg-[#0052FF]/[0.08] flex items-center justify-center text-[#0052FF]">
                  <Shield className="h-5 w-5" />
                </div>
                <h3 className="text-[18px] font-bold text-[#020202]">Transparency First</h3>
                <p className="text-[15px] leading-[24px] text-[#3F3F3F]">
                  Zero hidden fees, clear campaign guidelines, and fully accessible referral
                  tracking audit trails for both brands and publishers.
                </p>
              </div>

              <div className="rounded-[9px] bg-white rm-card-shadow p-7 space-y-3.5">
                <div className="h-11 w-11 rounded-[10px] bg-[#0052FF]/[0.08] flex items-center justify-center text-[#0052FF]">
                  <Zap className="h-5 w-5" />
                </div>
                <h3 className="text-[18px] font-bold text-[#020202]">Technology Driven</h3>
                <p className="text-[15px] leading-[24px] text-[#3F3F3F]">
                  By designing first-party cookie attribution and automated ledger reconciliations,
                  we keep tracking accurate and payouts faster.
                </p>
              </div>

              <div className="rounded-[9px] bg-white rm-card-shadow p-7 space-y-3.5">
                <div className="h-11 w-11 rounded-[10px] bg-[#0052FF]/[0.08] flex items-center justify-center text-[#0052FF]">
                  <Award className="h-5 w-5" />
                </div>
                <h3 className="text-[18px] font-bold text-[#020202]">
                  Supporting Australian Business
                </h3>
                <p className="text-[15px] leading-[24px] text-[#3F3F3F]">
                  As a Queensland-owned and operated network, we dedicate local support lines to
                  regional brands and content publishers across Australia.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SWD-style Solid Brand CTA Banner */}
        <section className="pt-11">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-[10px] bg-[#0052FF] rm-banner-pattern rm-card-shadow px-6 py-10 sm:px-12 text-white flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="space-y-1.5 max-w-2xl">
                <h2 className="text-[26px] sm:text-[28px] font-bold leading-snug text-white">
                  Ready to partner with Reward Mate?
                </h2>
                <p className="text-[15px] text-white/90">
                  Create an account today and leverage our secure wallet payout logic and tracking
                  structures.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <a
                  href={getAppUrl('/register/advertiser')}
                  className="inline-flex items-center justify-center rounded-[30px] bg-white px-7 py-3 text-[15px] font-medium text-[#003ECC] shadow-sm hover:bg-[#FAFAFA] transition-colors"
                >
                  Become an Advertiser
                </a>
                <a
                  href={getAppUrl('/register')}
                  className="inline-flex items-center justify-center rounded-[30px] border-2 border-white px-6 py-2.5 text-[15px] font-medium text-white hover:bg-white/15 transition-colors"
                >
                  Become an Affiliate
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
