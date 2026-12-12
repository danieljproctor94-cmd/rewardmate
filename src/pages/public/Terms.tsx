import { getAppUrl } from '../../lib/domain';
import { FileText } from 'lucide-react';
import { useSEO } from '../../hooks/useSEO';
import { PublicHeader } from '../../components/PublicHeader';
import { PublicFooter } from '../../components/PublicFooter';

export default function Terms() {
  useSEO({
    title: 'Terms of Use | REWARD MATE PTY LTD',
    description:
      'Read the official website Terms of Use for REWARD MATE PTY LTD (Australian Company Number 700 041 676). Understand the legal parameters, copyright restrictions, and user guidelines for our marketing platform.',
    noIndex: false,
  });

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#181818] font-sans selection:bg-[#0052FF]/15 overflow-x-hidden flex flex-col">
      <PublicHeader activePath="terms" />

      <main className="flex-1 pb-16">
        {/* Hero Title Card */}
        <section className="pt-9">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-[9px] bg-white rm-hero-shadow p-8 sm:p-12 text-center space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0052FF]/20 bg-[#0052FF]/[0.06] px-3 py-1 text-xs font-semibold text-[#0052FF]">
                Legal Framework
              </span>
              <h1 className="text-[30px] sm:text-[42px] leading-[1.2] sm:leading-[50px] font-extrabold tracking-tight text-[#020202]">
                Terms of Use
              </h1>
              <p className="text-[15px] leading-[24px] text-[#3F3F3F] max-w-xl mx-auto">
                Welcome to Reward Mate. These terms govern your interaction with our public site and
                platform interfaces. Please review them carefully.
              </p>
              <p className="text-xs font-medium text-[#3F3F3F]">Last Updated: 07 July 2026</p>
            </div>
          </div>
        </section>

        {/* Content Section */}
        <section className="pt-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Quick Menu */}
            <aside className="lg:col-span-4 lg:sticky lg:top-36">
              <div className="rounded-[9px] bg-white rm-card-shadow p-6 space-y-4">
                <h3 className="font-bold text-base text-[#020202] flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#0052FF]" />
                  <span>Document Index</span>
                </h3>
                <ul className="space-y-2.5 text-sm font-medium text-[#3F3F3F]">
                  <li>
                    <a href="#permitted" className="hover:text-[#0052FF] transition-colors">
                      1. Permitted Use
                    </a>
                  </li>
                  <li>
                    <a href="#prohibited" className="hover:text-[#0052FF] transition-colors">
                      2. Prohibited Behavior
                    </a>
                  </li>
                  <li>
                    <a href="#ip" className="hover:text-[#0052FF] transition-colors">
                      3. Copyrights &amp; Trademarks
                    </a>
                  </li>
                  <li>
                    <a href="#user-materials" className="hover:text-[#0052FF] transition-colors">
                      4. Your Submitted Materials
                    </a>
                  </li>
                  <li>
                    <a href="#limitations" className="hover:text-[#0052FF] transition-colors">
                      5. Limitations of Liability
                    </a>
                  </li>
                  <li>
                    <a href="#governing-law" className="hover:text-[#0052FF] transition-colors">
                      6. Governing Jurisdiction
                    </a>
                  </li>
                </ul>
              </div>
            </aside>

            {/* Legal Text Card */}
            <div className="lg:col-span-8 rounded-[9px] bg-white rm-card-shadow p-6 sm:p-10 space-y-8 text-[15px] leading-[26px] tracking-[0.15px] text-[#181818]">
              <div className="space-y-3">
                <h2 className="text-[20px] font-bold text-[#020202]">Overview of Terms</h2>
                <p>
                  Welcome to our Website Terms of Use (&ldquo;Terms of Use&rdquo;) that govern your
                  access to each website that links to these terms (&ldquo;Site&rdquo;).{' '}
                  <strong>REWARD MATE PTY LTD (Australian Company Number 700 041 676)</strong>{' '}
                  (&ldquo;Reward Mate,&rdquo; &ldquo;we,&rdquo; &ldquo;us,&rdquo; or
                  &ldquo;our&rdquo;) operates this Site to provide online access to information
                  about Reward Mate and our performance tracking solutions, campaign management
                  portals, and marketing opportunities.
                </p>
                <p>
                  By accessing and using this Site, you explicitly agree to comply with these Terms
                  of Use and our Privacy Policy. If you register or interact as a platform member,
                  your activities are additionally governed by our Advertiser Standard Terms or
                  Affiliate Standard Terms, depending on your role.
                </p>
                <p>
                  We reserve the right to modify these Terms of Use at any time without prior
                  notice. Your continued use of the Site following any updates constitutes agreement
                  to follow and be bound by the modified Terms.
                </p>
              </div>

              <div id="permitted" className="space-y-3 pt-6 border-t border-slate-100">
                <h2 className="text-[20px] font-bold text-[#020202]">
                  1. Permitted Use of the Site
                </h2>
                <p>
                  You may use the Site, and the information, writing, images, and other materials you
                  see, hear, or otherwise experience on the Site (singly or collectively, the
                  &ldquo;Content&rdquo;) solely for your non-commercial, personal purposes and to
                  learn about Reward Mate performance tracking and affiliate solutions, and solely
                  in compliance with these Terms.
                </p>
              </div>

              <div id="prohibited" className="space-y-3 pt-6 border-t border-slate-100">
                <h2 className="text-[20px] font-bold text-[#020202]">2. Prohibited Behavior</h2>
                <p>By accessing the Site, you agree that you will not:</p>
                <ol className="list-decimal pl-5 space-y-2 text-[#3F3F3F]">
                  <li>Use the Site in violation of these Terms of Use or any applicable law;</li>
                  <li>
                    Copy, modify, create a derivative work from, reverse engineer, or reverse
                    assemble the Site, or otherwise attempt to discover any source code;
                  </li>
                  <li>
                    Sell, assign, sublicense, distribute, commercially exploit, or otherwise
                    transfer any right in the Content or tracking software to third parties;
                  </li>
                  <li>
                    Use or launch any automated systems, including without limitation
                    &ldquo;robots,&rdquo; &ldquo;spiders,&rdquo; or &ldquo;offline readers&rdquo;
                    that send more request messages to our servers in a given period of time than a
                    human can reasonably produce;
                  </li>
                  <li>Mirror, frame, or embed any portion of the Site on other web pages;</li>
                  <li>
                    Attempt to gain unauthorized access to the Reward Mate portals, database logs,
                    or API interfaces;
                  </li>
                  <li>
                    Use the Site for any purpose that is unlawful, defamatory, harassing, or
                    harmful.
                  </li>
                </ol>
              </div>

              <div id="ip" className="space-y-3 pt-6 border-t border-slate-100">
                <h2 className="text-[20px] font-bold text-[#020202]">
                  3. Copyrights and Trademarks
                </h2>
                <p>
                  The Site and its Content are protected by applicable intellectual property,
                  copyright, and trademark laws. All intellectual property in the Site, technology,
                  designs, and brand symbols belongs to Reward Mate. Except as explicitly permitted,
                  you are prohibited from copying, publishing, transmitting, or distributing any
                  content from this Site.
                </p>
                <p>
                  Reward Mate owns all copyrights to our platform code, database design, and visual
                  styling. Any suggestions, feature requests, or feedback you submit may be
                  incorporated into the Site without obligation or payment to you.
                </p>
              </div>

              <div id="user-materials" className="space-y-3 pt-6 border-t border-slate-100">
                <h2 className="text-[20px] font-bold text-[#020202]">
                  4. Your Submitted Materials
                </h2>
                <p>
                  You represent that you have all right, title, and authority to any materials or
                  application information you submit to Reward Mate. You warrant that your submitted
                  details are accurate, not fictitious, do not infringe on third-party intellectual
                  property, privacy, or publicity rights, and comply fully with our community rules.
                </p>
              </div>

              <div id="limitations" className="space-y-3 pt-6 border-t border-slate-100">
                <h2 className="text-[20px] font-bold text-[#020202]">
                  5. Disclaimers &amp; Limitations of Liability
                </h2>
                <p className="text-sm text-[#3F3F3F]">
                  REWARD MATE AND ITS PARTNERS MAKE NO REPRESENTATIONS ABOUT THE SUITABILITY,
                  ACCURACY, RELIABILITY, OR TIMELINESS OF THE SITE OR CONTENT. TO THE MAXIMUM EXTENT
                  PERMITTED BY APPLICABLE LAW, THE SITE AND ALL MATERIALS ARE PROVIDED &ldquo;AS
                  IS&rdquo; WITHOUT WARRANTY OF ANY KIND. WE DISCLAIM ALL WARRANTIES, EXPRESS OR
                  IMPLIED, INCLUDING THE WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
                  PURPOSE.
                </p>
                <p className="text-sm text-[#3F3F3F]">
                  IN NO EVENT SHALL REWARD MATE BE LIABLE FOR ANY DIRECT, INDIRECT, PUNITIVE,
                  SPECIAL, OR CONSEQUENTIAL DAMAGES (INCLUDING LOSS OF DATA, PROFITS, OR REVENUE)
                  ARISING FROM YOUR USE OF OR INABILITY TO USE THE SITE, WHETHER BASED ON CONTRACT,
                  TORT, OR NEGLIGENCE. IN ALL CASES, THE TOTAL AGGREGATE LIABILITY OF REWARD MATE
                  FOR ANY CLAIM SHALL BE LIMITED TO ONE HUNDRED AUSTRALIAN DOLLARS ($100 AUD).
                </p>
              </div>

              <div id="governing-law" className="space-y-3 pt-6 border-t border-slate-100">
                <h2 className="text-[20px] font-bold text-[#020202]">6. Governing Jurisdiction</h2>
                <p>
                  These Terms of Use, your use of the Site, and any disputes relating to Reward
                  Mate&apos;s services are governed by and will be interpreted in accordance with
                  the laws of the State of New South Wales, Australia. You agree to submit to the
                  exclusive jurisdiction of the state and federal courts located in Sydney, NSW, in
                  the event of any legal dispute.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SWD-style Brand CTA Banner */}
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
