import { getAppUrl } from '../lib/domain';
import { RewardMateLogo } from './RewardMateLogo';

export function PublicFooter() {
  return (
    <footer className="bg-[#0052FF] text-white py-14 font-sans relative z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Column 1: Brand Summary + Circular Socials */}
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex items-center cursor-pointer"
              aria-label="Scroll to top"
            >
              <RewardMateLogo
                variant="light"
                imgClassName="h-6 sm:h-7 w-auto object-contain"
                tmClassName="text-[8px]"
              />
            </button>
            <p className="text-sm text-white/90 leading-relaxed max-w-xs">
              Australia&apos;s independent affiliate and performance marketing network connecting
              premier brands with high-intent publishers across APAC.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <a
                href="#"
                aria-label="Facebook"
                className="h-9 w-9 rounded-full border border-white/35 flex items-center justify-center text-white hover:bg-white/15 hover:border-white transition-colors"
              >
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                  <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95c4.56-.93 8-4.96 8-9.75z" />
                </svg>
              </a>
              <a
                href="#"
                aria-label="LinkedIn"
                className="h-9 w-9 rounded-full border border-white/35 flex items-center justify-center text-white hover:bg-white/15 hover:border-white transition-colors"
              >
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                  <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.779-1.75-1.75s.784-1.75 1.75-1.75 1.75.779 1.75 1.75-.784 1.75-1.75 1.75zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                </svg>
              </a>
              <a
                href="#"
                aria-label="X"
                className="h-9 w-9 rounded-full border border-white/35 flex items-center justify-center text-white hover:bg-white/15 hover:border-white transition-colors"
              >
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
            </div>
          </div>

          {/* Column 2: Solutions */}
          <div className="space-y-3.5">
            <h3 className="text-base font-bold text-white">Solutions</h3>
            <ul className="space-y-2.5 text-sm text-white/90">
              <li>
                <a
                  href={getAppUrl('/register/advertiser')}
                  className="hover:text-[#38BDF8] hover:underline transition-colors"
                >
                  Advertisers &amp; Brands
                </a>
              </li>
              <li>
                <a
                  href={getAppUrl('/register?role=publisher')}
                  className="hover:text-[#38BDF8] hover:underline transition-colors"
                >
                  Affiliate Partners
                </a>
              </li>
              <li>
                <a
                  href="/#solutions"
                  className="hover:text-[#38BDF8] hover:underline transition-colors"
                >
                  Marketing Agencies
                </a>
              </li>
              <li>
                <a
                  href="/#brands"
                  className="hover:text-[#38BDF8] hover:underline transition-colors"
                >
                  Brand Directory
                </a>
              </li>
              <li>
                <a
                  href="/#pricing"
                  className="hover:text-[#38BDF8] hover:underline transition-colors"
                >
                  Transparent Pricing
                </a>
              </li>
              <li>
                <a
                  href={getAppUrl('/login')}
                  className="hover:text-[#38BDF8] hover:underline transition-colors"
                >
                  Partner Portal Login
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: About Us */}
          <div className="space-y-3.5">
            <h3 className="text-base font-bold text-white">About us</h3>
            <ul className="space-y-2.5 text-sm text-white/90">
              <li>
                <a href="/about" className="hover:text-[#38BDF8] hover:underline transition-colors">
                  Who We Are
                </a>
              </li>
              <li>
                <a href="/#features" className="hover:text-[#38BDF8] hover:underline transition-colors">
                  How It Works
                </a>
              </li>
              <li>
                <a href="/#faq" className="hover:text-[#38BDF8] hover:underline transition-colors">
                  Frequently Asked Questions
                </a>
              </li>
              <li>
                <a href="/contact" className="hover:text-[#38BDF8] hover:underline transition-colors">
                  Contact Us
                </a>
              </li>
              <li>
                <a href="/terms" className="hover:text-[#38BDF8] hover:underline transition-colors">
                  Terms of Use
                </a>
              </li>
              <li>
                <a href="/terms" className="hover:text-[#38BDF8] hover:underline transition-colors">
                  Privacy Policy
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Regions & Support */}
          <div className="space-y-3.5">
            <h3 className="text-base font-bold text-white">Support &amp; Regions</h3>
            <ul className="space-y-2.5 text-sm text-white/90">
              <li>Australia (Primary)</li>
              <li>New Zealand</li>
              <li>Asia-Pacific</li>
              <li>
                <a
                  href="mailto:support@rewardmate.com.au"
                  className="hover:text-[#38BDF8] hover:underline transition-colors"
                >
                  support@rewardmate.com.au
                </a>
              </li>
              <li className="pt-1">
                <a
                  href="/contact"
                  className="inline-flex items-center justify-center rounded-full border border-white/50 px-4 py-1.5 text-xs font-medium text-white hover:bg-white hover:text-[#0052FF] transition-colors"
                >
                  Speak with our team
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal Bar */}
        <div className="mt-12 pt-6 border-t border-white/20 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-white/80">
          <div>&copy; {new Date().getFullYear()} Reward Mate. All rights reserved.</div>
          <div>ACN 700 041 676 &middot; Noosaville, QLD Australia</div>
        </div>
      </div>
    </footer>
  );
}
