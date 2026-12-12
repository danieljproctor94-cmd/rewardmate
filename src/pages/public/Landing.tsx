import { useState, useEffect } from 'react';
import { getAppUrl, slugify } from '../../lib/domain';
import {
  Check,
  ArrowRight,
  Star,
  Shield,
  TrendingUp,
  Briefcase,
  User,
  Presentation,
  X,
  ChevronDown,
  ChevronRight,
  Zap,
} from 'lucide-react';
import { useSEO } from '../../hooks/useSEO';
import { getAdvertisers } from '../../lib/mockDatabase';
import { PublicHeader } from '../../components/PublicHeader';
import { PublicFooter } from '../../components/PublicFooter';
import { HeroIntegrationsStrip } from '../../components/HeroIntegrationsStrip';
import { FounderIntroSection } from '../../components/FounderIntroSection';

export default function Landing() {
  const [activeTab, setActiveTab] = useState<'publishers' | 'advertisers'>('publishers');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [notification, setNotification] = useState<{ text: string; subText: string; type: string } | null>(null);
  const [showNotification, setShowNotification] = useState(false);
  const [brands, setBrands] = useState<any[]>([]);

  useEffect(() => {
    const fetchBrands = async () => {
      try {
        const list = await getAdvertisers();
        setBrands(list);
      } catch (err) {
        console.error('Error fetching brands in landing:', err);
      }
    };
    fetchBrands();
  }, []);

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Reward Mate',
    url: 'https://rewardmate.com.au',
    logo: 'https://rewardmate.com.au/rewardmate-logo-cropped.png',
    description:
      "Australia's independent affiliate marketing network connecting high-intent publishers with premier advertisers on a risk-free CPA basis.",
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'AU',
    },
    sameAs: ['https://twitter.com/rewardmate', 'https://www.linkedin.com/company/rewardmate'],
  };

  useSEO({
    title: "Reward Mate | Australia's Independent Affiliate & CPA Network",
    description:
      'Reward Mate connects premium Australian publishers with premier brands. Acquire customers on a 100% risk-free CPA affiliate basis or earn top revenues today.',
    schema,
  });

  useEffect(() => {
    const locations = [
      'Sydney, NSW',
      'Melbourne, VIC',
      'Brisbane, QLD',
      'Perth, WA',
      'Adelaide, SA',
      'Hobart, TAS',
      'Darwin, NT',
      'Gold Coast, QLD',
      'Newcastle, NSW',
      'Wollongong, NSW',
      'Geelong, VIC',
      'Canberra, ACT',
    ];
    const roles = ['Affiliate Partner', 'Affiliate', 'Publisher', 'Advertiser', 'Brand'];
    const times = [
      'just now',
      '2 minutes ago',
      '5 minutes ago',
      '12 minutes ago',
      '25 minutes ago',
      '45 minutes ago',
      '1 hour ago',
      '2 hours ago',
      '3 hours ago',
      '5 hours ago',
    ];

    const generateRandomNotification = () => {
      const isAggregated = Math.random() > 0.5;
      const loc = locations[Math.floor(Math.random() * locations.length)];

      if (isAggregated) {
        const count = Math.floor(Math.random() * 15) + 3;
        return {
          text: `${count} new affiliates joined today from ${loc}`,
          subText: 'Verified AU Sign-up',
          type: 'aggregate',
        };
      } else {
        const role = roles[Math.floor(Math.random() * roles.length)];
        const time = times[Math.floor(Math.random() * times.length)];
        return {
          text: `A new ${role} from ${loc} joined`,
          subText: `Verified AU · ${time}`,
          type: 'individual',
        };
      }
    };

    let timer1: any;
    let timer2: any;

    const showNext = () => {
      const nextNotif = generateRandomNotification();
      setNotification(nextNotif);
      setShowNotification(true);

      timer1 = setTimeout(() => {
        setShowNotification(false);
        timer2 = setTimeout(showNext, 4000);
      }, 4000);
    };

    const initialTimer = setTimeout(showNext, 2500);

    return () => {
      clearTimeout(initialTimer);
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, []);

  const fallbackBrands = [
    { name: 'AMEX Australia', payout: '$150 CPA', category: 'Finance' },
    { name: 'Origin Energy', payout: '$75 CPA', category: 'Utilities' },
    { name: 'Aussie Retail', payout: '8% RevShare', category: 'E-Commerce' },
    { name: 'Telco Direct', payout: '$60 CPA', category: 'Telecom' },
    { name: 'Pacific Travel', payout: '6% RevShare', category: 'Travel' },
    { name: 'CloudTech AU', payout: '$120 CPA', category: 'Software' },
  ];

  const faqs = [
    {
      q: 'What is Reward Mate?',
      a: "Reward Mate is Australia's independent affiliate marketing network. We connect brands looking for risk-free sales (Advertisers) with creators, media buyers, and website owners (Publishers) who promote those brands for a commission.",
    },
    {
      q: 'How does the tracking work?',
      a: "Our advanced tracking engine records unique affiliate codes when customers click publishers' links. If a click converts into a sale or lead, our system logs the transaction and payouts are processed instantly.",
    },
    {
      q: 'Is there a signup fee for Publishers?',
      a: 'No, joining as a publisher is 100% free. Publishers are paid directly for the traffic and sales they generate, with weekly withdrawals available.',
    },
    {
      q: 'How do Advertisers pay?',
      a: 'Advertisers set up a campaign budget and deposit funds into their wallet. They only pay when a conversion (e.g. sale, subscription, or qualified lead) is successfully tracked. No setup fees, no risks.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#181818] font-sans selection:bg-[#0052FF]/15 overflow-x-hidden flex flex-col">
      {/* Top Announcement Banner + Light Overlay Header */}
      <PublicHeader activePath="home" variant="overlay" theme="light" showAnnouncement />

      <main className="flex-1">
        {/* 1. LIGHT THEME HERO SECTION */}
        <section className="relative pt-36 pb-16 sm:pt-40 sm:pb-20 md:pt-44 md:pb-24 overflow-hidden bg-gradient-to-b from-[#EEF4FF] via-[#F9FBFF] to-[#FAFAFA] text-[#020202] border-b border-slate-200/70">
          {/* Soft Light Radial Blue Glows */}
          <div className="absolute -top-20 left-0 w-[620px] h-[620px] rounded-full bg-[radial-gradient(circle,#0052FF_0%,transparent_70%)] opacity-[0.08] blur-[90px] pointer-events-none" />
          <div className="absolute top-[18%] right-0 w-[600px] h-[600px] rounded-full bg-[radial-gradient(circle,#38BDF8_0%,transparent_70%)] opacity-[0.14] blur-[95px] pointer-events-none" />

          {/* Subtle Light Grid Overlay */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#0052FF08_1px,transparent_1px),linear-gradient(to_bottom,#0052FF08_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none" />

          <div className="max-w-6xl mx-auto px-6 sm:px-8 text-center relative z-10 space-y-10 sm:space-y-12">
            {/* Heading and Description */}
            <div className="space-y-4 sm:space-y-6">
              <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight leading-[1.12] sm:leading-[1.08] max-w-4xl mx-auto text-[#020202]">
                Australian Owned.
                <br />
                <span className="bg-gradient-to-r from-[#0052FF] via-[#0066FF] to-[#0284C7] bg-clip-text text-transparent">
                  Performance Marketing.
                </span>
              </h1>

              <p className="text-base sm:text-lg md:text-xl max-w-2xl mx-auto leading-relaxed text-[#3F3F3F]">
                Connecting premium Australian advertisers with elite publishers. Drive risk-free
                sales, leads, and conversions with the country&apos;s independent network.
              </p>
            </div>

            {/* Three Integrated Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 sm:pt-6 text-left max-w-5xl mx-auto">
              {/* Advertisers */}
              <div className="rounded-3xl p-6 sm:p-8 flex items-start gap-4 transition-all duration-300 bg-white border border-slate-200/80 rm-card-shadow text-[#020202] hover:border-[#0052FF]/35 hover:-translate-y-0.5">
                <div className="h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 transition-all bg-[#0052FF]/10 border border-[#0052FF]/20">
                  <Briefcase className="h-5 w-5 text-[#0052FF]" />
                </div>
                <div className="space-y-2">
                  <h3 className="font-extrabold text-lg leading-snug text-[#020202]">Advertisers</h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-[#3F3F3F]">
                    Turn brand partnerships into automated sales, tracked leads, and scaled profit.
                  </p>
                  <a
                    href={getAppUrl('/register/advertiser')}
                    className="inline-flex items-center text-xs font-bold transition-all pt-2 text-[#0052FF] hover:text-[#003ECC]"
                  >
                    Grow brand &rarr;
                  </a>
                </div>
              </div>

              {/* Affiliate Partners */}
              <div className="rounded-3xl p-6 sm:p-8 flex items-start gap-4 transition-all duration-300 bg-white border border-slate-200/80 rm-card-shadow text-[#020202] hover:border-[#0052FF]/35 hover:-translate-y-0.5">
                <div className="h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 transition-all bg-[#0052FF]/10 border border-[#0052FF]/20">
                  <User className="h-5 w-5 text-[#0052FF]" />
                </div>
                <div className="space-y-2">
                  <h3 className="font-extrabold text-lg leading-snug text-[#020202]">
                    Affiliate Partners
                  </h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-[#3F3F3F]">
                    Monetise your digital traffic and content with high-paying CPA campaigns.
                  </p>
                  <a
                    href={getAppUrl('/register?role=publisher')}
                    className="inline-flex items-center text-xs font-bold transition-all pt-2 text-[#0052FF] hover:text-[#003ECC]"
                  >
                    Start earning &rarr;
                  </a>
                </div>
              </div>

              {/* Agencies */}
              <div className="rounded-3xl p-6 sm:p-8 flex items-start gap-4 transition-all duration-300 bg-white border border-slate-200/80 rm-card-shadow text-[#020202] hover:border-[#0052FF]/35 hover:-translate-y-0.5">
                <div className="h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 transition-all bg-[#0052FF]/10 border border-[#0052FF]/20">
                  <Presentation className="h-5 w-5 text-[#0052FF]" />
                </div>
                <div className="space-y-2">
                  <h3 className="font-extrabold text-lg leading-snug text-[#020202]">Agencies</h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-[#3F3F3F]">
                    Scale client portfolios using tracking systems that simplify marketing
                    operations.
                  </p>
                  <a
                    href={getAppUrl('/register?role=publisher')}
                    className="inline-flex items-center text-xs font-bold transition-all pt-2 text-[#0052FF] hover:text-[#003ECC]"
                  >
                    Grow clients &rarr;
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 1B. PLATFORM INTEGRATIONS STRIP (MadeFine style) */}
        <HeroIntegrationsStrip />

        {/* 1C. FOUNDER INTRO SECTION (Daniel Proctor) */}
        <FounderIntroSection />

        {/* 2. PARTNER BRANDS STRIP (SWD 6-column tile strip) */}
        <section id="brands" className="pt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-[24px] font-bold text-[#020202]">Partner brands</h2>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0052FF]/20 bg-[#0052FF]/[0.06] px-3 py-1 text-xs font-semibold text-[#0052FF]">
                  Australia &amp; Global
                </span>
              </div>
              <a
                href={getAppUrl('/register')}
                className="inline-flex items-center gap-0.5 text-[15px] font-medium text-[#0052FF] hover:text-[#003ECC] transition-colors"
              >
                <span>View More</span>
                <ChevronRight className="h-4 w-4" />
              </a>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {brands.length > 0
                ? brands.slice(0, 6).map((b) => {
                    const name = b.business_name || b.full_name || 'Partner Brand';
                    const slug = slugify(name);
                    return (
                      <a
                        key={b.id}
                        href={`/affiliate-programs/${slug}`}
                        className="group block text-center"
                      >
                        <div className="h-28 rounded-[6px] bg-white p-4 rm-card-shadow flex items-center justify-center transition-transform duration-200 group-hover:-translate-y-0.5">
                          {b.avatar_url ? (
                            <img
                              src={b.avatar_url}
                              alt={name}
                              className="max-h-16 max-w-full object-contain rounded-[4px]"
                            />
                          ) : (
                            <div className="flex items-center gap-2">
                              <div className="h-9 w-9 rounded-full bg-[#0052FF]/10 text-[#0052FF] flex items-center justify-center font-bold text-sm">
                                {name.charAt(0).toUpperCase()}
                              </div>
                              <span className="font-bold text-sm text-[#020202] truncate max-w-[100px]">
                                {name}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="mt-2.5 flex items-center justify-center gap-1 text-[15px] font-semibold text-[#020202] group-hover:text-[#0052FF] transition-colors">
                          <Zap className="h-3.5 w-3.5 fill-current text-[#0052FF] shrink-0" />
                          <span className="truncate">{name}</span>
                        </div>
                        <div className="text-xs text-[#3F3F3F] mt-0.5 truncate">
                          {b.channels || 'Affiliate Program'}
                        </div>
                      </a>
                    );
                  })
                : fallbackBrands.map((item) => (
                    <a
                      key={item.name}
                      href={getAppUrl('/register?role=publisher')}
                      className="group block text-center"
                    >
                      <div className="h-28 rounded-[6px] bg-white p-4 rm-card-shadow flex items-center justify-center transition-transform duration-200 group-hover:-translate-y-0.5">
                        <span className="font-extrabold text-base tracking-tight text-[#020202] group-hover:text-[#0052FF] transition-colors">
                          {item.name}
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center justify-center gap-1 text-[15px] font-semibold text-[#020202] group-hover:text-[#0052FF] transition-colors">
                        <Zap className="h-3.5 w-3.5 fill-current text-[#0052FF] shrink-0" />
                        <span>{item.payout}</span>
                      </div>
                      <div className="text-xs text-[#3F3F3F] mt-0.5">{item.category}</div>
                    </a>
                  ))}
            </div>
          </div>
        </section>

        {/* 3. UNIFIED VALUE PROPS CARD (SWD "Save with Student Wow Deals" style + duotone line-art SVGs) */}
        <section className="pt-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-[9px] bg-white rm-card-shadow p-8 sm:p-10">
              <h2 className="text-[24px] font-bold text-[#020202] text-center mb-10">
                Grow with Reward Mate
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
                {/* Pillar 1 */}
                <div className="flex flex-col items-center">
                  <svg className="h-16 w-16 mb-4" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                    <rect x="14" y="18" width="38" height="28" rx="6" fill="#38BDF8" fillOpacity="0.35" />
                    <rect x="10" y="14" width="38" height="28" rx="6" fill="#FFFFFF" stroke="#020202" strokeWidth="2.2" />
                    <path d="M29 22L24 29H30L28 36L35 27H29L29 22Z" fill="#38BDF8" stroke="#020202" strokeWidth="1.8" strokeLinejoin="round" />
                    <path d="M51 12L54 9M54 16H57" stroke="#0052FF" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  <h3 className="text-lg font-bold text-[#020202]">High-converting payouts</h3>
                  <p className="mt-2 text-[15px] leading-[24px] text-[#3F3F3F] max-w-xs">
                    Unlock top CPA and RevShare commissions from leading Australian brands today
                  </p>
                  <a
                    href={getAppUrl('/register?role=publisher')}
                    className="mt-4 text-[16px] font-medium text-[#020202] underline decoration-[#0052FF] decoration-2 underline-offset-4 hover:text-[#0052FF] transition-colors"
                  >
                    Browse affiliate offers
                  </a>
                </div>

                {/* Pillar 2 */}
                <div className="flex flex-col items-center">
                  <svg className="h-16 w-16 mb-4" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                    <circle cx="35" cy="34" r="17" fill="#38BDF8" fillOpacity="0.35" />
                    <rect x="18" y="12" width="24" height="40" rx="5" fill="#FFFFFF" stroke="#020202" strokeWidth="2.2" />
                    <path d="M25 26L29 30L37 22" stroke="#0052FF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    <line x1="25" y1="38" x2="35" y2="38" stroke="#020202" strokeWidth="2" strokeLinecap="round" />
                    <line x1="25" y1="44" x2="31" y2="44" stroke="#020202" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  <h3 className="text-lg font-bold text-[#020202]">Real-time tracking</h3>
                  <p className="mt-2 text-[15px] leading-[24px] text-[#3F3F3F] max-w-xs">
                    First-party attribution and instant wallet reconciliation with zero guesswork
                  </p>
                  <a
                    href="#features"
                    className="mt-4 text-[16px] font-medium text-[#020202] underline decoration-[#0052FF] decoration-2 underline-offset-4 hover:text-[#0052FF] transition-colors"
                  >
                    See how tracking works
                  </a>
                </div>

                {/* Pillar 3 */}
                <div className="flex flex-col items-center">
                  <svg className="h-16 w-16 mb-4" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                    <path d="M22 14H40L52 28L36 48L18 32L22 14Z" fill="#38BDF8" fillOpacity="0.35" />
                    <path d="M18 12H36L48 26L32 46L14 30L18 12Z" fill="#FFFFFF" stroke="#020202" strokeWidth="2.2" strokeLinejoin="round" />
                    <circle cx="24" cy="21" r="2.5" fill="#0052FF" />
                    <path d="M27 32C27 29.8 29.5 28.5 31 30.2C32.5 28.5 35 29.8 35 32C35 35 31 37.5 31 37.5C31 37.5 27 35 27 32Z" fill="#38BDF8" stroke="#020202" strokeWidth="1.6" />
                  </svg>
                  <h3 className="text-lg font-bold text-[#020202]">100% free to join</h3>
                  <p className="mt-2 text-[15px] leading-[24px] text-[#3F3F3F] max-w-xs">
                    Be part of Australia&apos;s independent community of brands and creators
                  </p>
                  <a
                    href={getAppUrl('/register')}
                    className="mt-4 text-[16px] font-medium text-[#020202] underline decoration-[#0052FF] decoration-2 underline-offset-4 hover:text-[#0052FF] transition-colors"
                  >
                    Join now, it&apos;s free!
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. TAILORED FOR YOUR GROWTH (Publisher / Advertiser Switcher + Live Feed Card) */}
        <section id="features" className="pt-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
              <div>
                <h2 className="text-[24px] font-bold text-[#020202]">Tailored for your growth</h2>
                <p className="text-[15px] text-[#3F3F3F] mt-1">
                  Select whether you are a publisher monetising traffic or a brand scaling sales.
                </p>
              </div>

              {/* Pill Switcher */}
              <div className="inline-flex p-1 bg-white border border-[#A2A2A2]/30 rounded-full w-fit shadow-2xs">
                <button
                  type="button"
                  onClick={() => setActiveTab('publishers')}
                  className={`px-5 py-2 rounded-full text-sm font-medium transition-colors cursor-pointer ${
                    activeTab === 'publishers'
                      ? 'bg-[#0052FF] text-white'
                      : 'text-[#3F3F3F] hover:text-[#020202]'
                  }`}
                >
                  For Publishers
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('advertisers')}
                  className={`px-5 py-2 rounded-full text-sm font-medium transition-colors cursor-pointer ${
                    activeTab === 'advertisers'
                      ? 'bg-[#0052FF] text-white'
                      : 'text-[#3F3F3F] hover:text-[#020202]'
                  }`}
                >
                  For Advertisers
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left Feature Card */}
              <div className="lg:col-span-6 rounded-[9px] bg-white rm-card-shadow p-6 sm:p-8 flex flex-col justify-between">
                <div className="space-y-5">
                  {activeTab === 'publishers' ? (
                    <>
                      <div className="h-11 w-11 rounded-[10px] bg-[#0052FF]/[0.08] flex items-center justify-center text-[#0052FF]">
                        <TrendingUp className="h-5 w-5" />
                      </div>
                      <h3 className="text-[22px] font-bold text-[#020202] leading-snug">
                        Monetise your traffic at high payouts
                      </h3>
                      <p className="text-[15px] leading-[24px] text-[#3F3F3F]">
                        Partner with premier Australian advertisers in retail, finance, utilities,
                        and telecom. Access custom promo codes, instant tracking links, and high CPA
                        commissions.
                      </p>
                      <ul className="space-y-3 pt-1">
                        {[
                          'Weekly payouts in AUD with low minimum threshold',
                          'Instant, easy-to-use custom link generator',
                          'Dynamic tracking engine ensuring 100% payout credit',
                          'Free local support and dedicated affiliate management',
                        ].map((item) => (
                          <li key={item} className="flex items-start gap-2.5 text-[15px] text-[#181818]">
                            <Check className="h-5 w-5 text-[#0052FF] shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <>
                      <div className="h-11 w-11 rounded-[10px] bg-[#0052FF]/[0.08] flex items-center justify-center text-[#0052FF]">
                        <Shield className="h-5 w-5" />
                      </div>
                      <h3 className="text-[22px] font-bold text-[#020202] leading-snug">
                        Pay only for verified sales and conversions
                      </h3>
                      <p className="text-[15px] leading-[24px] text-[#3F3F3F]">
                        Eliminate wasted ad spend. Stop buying unverified impressions or clicks.
                        Choose CPA, CPC, or RevShare and pay strictly for completed conversions.
                      </p>
                      <ul className="space-y-3 pt-1">
                        {[
                          'Custom campaign builder with real-time budget controls',
                          'Direct access to vetted Australian publishers and creators',
                          'Built-in fraud protection filter guarding your wallet',
                          'Comprehensive reporting dashboards showing ROI and EPC',
                        ].map((item) => (
                          <li key={item} className="flex items-start gap-2.5 text-[15px] text-[#181818]">
                            <Check className="h-5 w-5 text-[#0052FF] shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>

                <div className="pt-6 mt-6 border-t border-slate-100 flex flex-wrap gap-3">
                  <a
                    href={
                      activeTab === 'publishers'
                        ? getAppUrl('/register?role=publisher')
                        : getAppUrl('/register/advertiser')
                    }
                    className="rm-btn-primary px-6 py-2.5 text-[15px]"
                  >
                    {activeTab === 'publishers' ? 'Join as Publisher' : 'Launch a Campaign'}
                  </a>
                  <a href="/about" className="rm-btn-outline px-6 py-2.5 text-[15px]">
                    How It Works
                  </a>
                </div>
              </div>

              {/* Right Live Feed Preview Card */}
              <div className="lg:col-span-6 rounded-[9px] bg-white rm-card-shadow p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#3F3F3F]">
                      <Star className="h-4 w-4 text-[#0052FF] fill-[#0052FF]/20" />
                      <span>Real-time Network Feed</span>
                    </div>
                    <span className="rounded-full border border-[#0052FF]/20 bg-[#0052FF]/[0.06] text-[#0052FF] text-xs font-semibold px-3 py-1">
                      Live Feed
                    </span>
                  </div>

                  <div className="space-y-3.5">
                    <div className="flex justify-between items-center bg-[#FAFAFA] border border-[#A2A2A2]/25 rounded-[8px] p-4">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-11 rounded-full bg-[#0052FF]/10 text-[#0052FF] flex items-center justify-center font-bold text-xs shrink-0">
                          AMEX
                        </div>
                        <div>
                          <div className="text-[15px] font-bold text-[#020202]">
                            American Express Gold
                          </div>
                          <div className="text-xs text-[#3F3F3F]">Financial Offer &middot; Active</div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[15px] font-bold text-[#0052FF]">$150.00 Payout</div>
                        <div className="text-xs text-[#3F3F3F]">per conversion</div>
                      </div>
                    </div>

                    <div className="flex justify-between items-center bg-[#FAFAFA] border border-[#A2A2A2]/25 rounded-[8px] p-4">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-11 rounded-full bg-[#10B981]/15 text-[#10B981] flex items-center justify-center font-bold text-xs shrink-0">
                          OE
                        </div>
                        <div>
                          <div className="text-[15px] font-bold text-[#020202]">
                            Origin Energy Connection
                          </div>
                          <div className="text-xs text-[#3F3F3F]">Utility Offer &middot; Active</div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[15px] font-bold text-[#10B981]">$75.00 Payout</div>
                        <div className="text-xs text-[#3F3F3F]">per connection</div>
                      </div>
                    </div>

                    <div className="flex justify-between items-center bg-[#FAFAFA] border border-[#A2A2A2]/25 rounded-[8px] p-4">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-11 rounded-full bg-[#38BDF8]/20 text-[#0052FF] flex items-center justify-center font-bold text-xs shrink-0">
                          AU
                        </div>
                        <div>
                          <div className="text-[15px] font-bold text-[#020202]">
                            Australian Retail Direct
                          </div>
                          <div className="text-xs text-[#3F3F3F]">E-Commerce &middot; Active</div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[15px] font-bold text-[#0052FF]">8.5% RevShare</div>
                        <div className="text-xs text-[#3F3F3F]">per tracked order</div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-5 border-t border-slate-100 mt-6 flex justify-between items-center">
                  <div>
                    <div className="text-xs text-[#3F3F3F]">Estimated Network EPC</div>
                    <div className="text-lg font-bold text-[#020202]">$1.84 AUD</div>
                  </div>
                  <a
                    href={getAppUrl('/login')}
                    className="text-[#0052FF] hover:text-[#003ECC] text-sm font-medium inline-flex items-center gap-1"
                  >
                    <span>View network offers</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. TRANSPARENT PRICING MODEL */}
        <section id="pricing" className="pt-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-6">
              <h2 className="text-[24px] font-bold text-[#020202]">Transparent pricing model</h2>
              <p className="text-[15px] text-[#3F3F3F] mt-1">
                No setup fees or hidden surprises. Choose the path that fits your growth.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Publisher Plan */}
              <div className="rounded-[9px] bg-white rm-card-shadow p-7 flex flex-col justify-between">
                <div>
                  <span className="inline-block rounded-full border border-[#0052FF]/20 bg-[#0052FF]/[0.06] px-3 py-1 text-xs font-semibold text-[#0052FF] mb-3">
                    Publishers
                  </span>
                  <div className="text-[28px] font-extrabold text-[#020202]">Always Free</div>
                  <p className="text-[15px] leading-[24px] text-[#3F3F3F] mt-2 mb-6">
                    Monetise your blog, newsletter, social channels, or comparison site with zero
                    platform fees.
                  </p>
                  <ul className="border-t border-slate-100 pt-5 space-y-3">
                    {[
                      'Access all active AU campaigns',
                      'Instant click tracking links',
                      'Weekly AUD payout withdrawals',
                    ].map((feat) => (
                      <li key={feat} className="flex items-center gap-2.5 text-sm text-[#181818]">
                        <Check className="h-4 w-4 text-[#0052FF] shrink-0" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <a
                  href={getAppUrl('/register?role=publisher')}
                  className="mt-7 w-full rm-btn-outline py-2.5 text-[15px]"
                >
                  Join as Publisher
                </a>
              </div>

              {/* Advertiser Standard (Popular) */}
              <div className="rounded-[9px] bg-white border-2 border-[#0052FF] rm-card-shadow p-7 flex flex-col justify-between relative">
                <span className="absolute -top-3.5 right-6 bg-[#0052FF] text-white text-xs font-semibold px-3.5 py-1 rounded-full">
                  Most Popular
                </span>
                <div>
                  <span className="inline-block rounded-full border border-[#0052FF]/20 bg-[#0052FF]/[0.06] px-3 py-1 text-xs font-semibold text-[#0052FF] mb-3">
                    Advertiser Standard
                  </span>
                  <div className="text-[28px] font-extrabold text-[#020202]">1.5% Commission</div>
                  <p className="text-[15px] leading-[24px] text-[#3F3F3F] mt-2 mb-6">
                    Start listing campaigns instantly. Pay a 1.5% network fee strictly on approved
                    conversions.
                  </p>
                  <ul className="border-t border-slate-100 pt-5 space-y-3">
                    {[
                      'Unlimited active affiliate offers',
                      'Built-in fraud protection system',
                      'Pre-funded wallet balance control',
                    ].map((feat) => (
                      <li key={feat} className="flex items-center gap-2.5 text-sm text-[#181818]">
                        <Check className="h-4 w-4 text-[#0052FF] shrink-0" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <a
                  href={getAppUrl('/register/advertiser')}
                  className="mt-7 w-full rm-btn-primary py-2.5 text-[15px]"
                >
                  Start Listing Campaigns
                </a>
              </div>

              {/* Advertiser Enterprise */}
              <div className="rounded-[9px] bg-white rm-card-shadow p-7 flex flex-col justify-between">
                <div>
                  <span className="inline-block rounded-full border border-[#0052FF]/20 bg-[#0052FF]/[0.06] px-3 py-1 text-xs font-semibold text-[#0052FF] mb-3">
                    Advertiser Enterprise
                  </span>
                  <div className="text-[28px] font-extrabold text-[#020202]">1% Commission</div>
                  <p className="text-[15px] leading-[24px] text-[#3F3F3F] mt-2 mb-6">
                    For high-volume brands spending &gt; $10k/month with discounted rates and custom
                    support.
                  </p>
                  <ul className="border-t border-slate-100 pt-5 space-y-3">
                    {[
                      'Dedicated Queensland account manager',
                      'API & webhook conversion triggers',
                      'Custom publisher recruitment',
                    ].map((feat) => (
                      <li key={feat} className="flex items-center gap-2.5 text-sm text-[#181818]">
                        <Check className="h-4 w-4 text-[#0052FF] shrink-0" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <a
                  href={getAppUrl('/register/advertiser')}
                  className="mt-7 w-full rm-btn-outline py-2.5 text-[15px]"
                >
                  Inquire Enterprise
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* 6. SOLID BRAND CTA BANNER */}
        <section className="pt-11">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-[10px] bg-[#0052FF] rm-banner-pattern rm-card-shadow px-6 py-10 sm:px-12 text-white flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="space-y-1.5 max-w-2xl">
                <h2 className="text-[26px] sm:text-[28px] font-bold leading-snug text-white">
                  Ready to grow with Reward Mate?
                </h2>
                <p className="text-[15px] text-white/90 leading-relaxed">
                  Join thousands of Australian advertisers and publishers driving verified
                  performance conversions in minutes.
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
                  href={getAppUrl('/register?role=publisher')}
                  className="inline-flex items-center justify-center rounded-[30px] border-2 border-white px-6 py-2.5 text-[15px] font-medium text-white hover:bg-white/15 transition-colors"
                >
                  Become an Affiliate
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* 7. FAQ SECTION */}
        <section id="faq" className="pt-14 pb-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-4 rounded-[9px] bg-white rm-card-shadow p-6 sm:p-8 space-y-4">
                <h2 className="text-[24px] font-bold text-[#020202]">
                  Frequently asked questions
                </h2>
                <p className="text-[15px] leading-[25px] text-[#3F3F3F]">
                  Everything you need to know about setting up campaigns, tracking referrals, and
                  receiving payouts on Reward Mate.
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  <a href="/contact" className="rm-btn-primary px-6 py-2.5 text-sm">
                    Contact Support
                  </a>
                  <a href="/about" className="rm-btn-outline px-6 py-2.5 text-sm">
                    Who We Are
                  </a>
                </div>
              </div>

              <div className="lg:col-span-8 space-y-3.5">
                {faqs.map((faq, idx) => (
                  <div
                    key={faq.q}
                    className="rounded-[9px] bg-white rm-card-shadow overflow-hidden transition-all"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                      className="w-full px-6 py-5 text-left font-bold text-[16px] text-[#020202] flex justify-between items-center gap-4 hover:text-[#0052FF] transition-colors cursor-pointer"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        className={`h-5 w-5 text-[#0052FF] shrink-0 transition-transform duration-200 ${
                          openFaq === idx ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {openFaq === idx && (
                      <div className="px-6 pb-5 pt-1 text-[15px] leading-[25px] text-[#3F3F3F] border-t border-slate-100">
                        {faq.a}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />

      {/* Social Proof Notification */}
      {notification && (
        <div
          className={`fixed bottom-6 left-6 z-50 max-w-sm w-[calc(100vw-3rem)] bg-white border border-[#A2A2A2]/25 rounded-full py-3 px-4 pr-5 rm-card-shadow flex items-center gap-3 transition-all duration-500 ease-out text-[#181818] ${
            showNotification
              ? 'translate-y-0 opacity-100'
              : 'translate-y-12 opacity-0 pointer-events-none'
          }`}
        >
          <div className="h-9 w-9 shrink-0 relative">
            <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-[#10B981] text-white flex items-center justify-center text-[8px] font-bold border border-white shadow-xs z-10">
              ✓
            </span>
            <div className="h-9 w-9 rounded-full bg-[#0052FF]/[0.08] text-[#0052FF] flex items-center justify-center">
              <Zap className="h-4 w-4 fill-current" />
            </div>
          </div>

          <div className="space-y-0.5 pr-1">
            <p className="text-xs font-semibold leading-snug text-[#020202]">
              {notification.text}
            </p>
            <p className="text-[11px] font-medium text-[#3F3F3F]">{notification.subText}</p>
          </div>

          <button
            type="button"
            onClick={() => setShowNotification(false)}
            className="text-[#3F3F3F] hover:text-[#020202] shrink-0 ml-auto p-1 rounded-full hover:bg-[#FAFAFA] transition-colors cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
