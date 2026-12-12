import { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  Search,
  Zap,
  Mic,
  BookOpen,
  HelpCircle,
  Menu,
  X,
} from 'lucide-react';
import { getAppUrl } from '../lib/domain';
import { RewardMateLogo } from './RewardMateLogo';
import { useAuth } from '../contexts/AuthContext';

interface PublicHeaderProps {
  activePath?: 'home' | 'about' | 'contact' | 'terms' | 'brand';
  variant?: 'overlay' | 'solid';
  theme?: 'dark' | 'light';
  showAnnouncement?: boolean;
}

export function PublicHeader({
  activePath = 'home',
  variant = 'solid',
  theme = 'light',
  showAnnouncement = false,
}: PublicHeaderProps) {
  const { isAuthenticated } = useAuth();
  const [isResourcesOpen, setIsResourcesOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsResourcesOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isOverlay = variant === 'overlay';
  const isLight = theme === 'light';

  return (
    <>
      {showAnnouncement && (
        <div className="bg-[#0047FF] text-white text-center py-2 px-4 text-[10px] sm:text-xs font-bold tracking-wide flex items-center justify-center gap-1 z-[60] relative font-sans">
          <span className="hidden sm:inline">Australia&apos;s premier performance affiliate network.</span>
          <span className="sm:hidden">Australia&apos;s independent affiliate network.</span>
          <a
            href={getAppUrl('/register')}
            className="underline hover:text-blue-100 transition-colors flex items-center gap-0.5 ml-1"
          >
            Open account &rarr;
          </a>
        </div>
      )}

      <header
        className={
          isOverlay
            ? 'absolute top-10 sm:top-12 left-0 w-full z-50 bg-transparent font-sans'
            : isLight
            ? 'w-full bg-white py-5 border-b border-slate-200/80 relative z-50 font-sans'
            : 'w-full bg-[#070913] py-5 border-b border-white/5 relative z-50 font-sans'
        }
      >
        <div
          className={`max-w-7xl mx-auto px-6 sm:px-8 flex items-center justify-between relative ${
            isOverlay ? 'h-16 sm:h-20' : ''
          }`}
        >
          <a
            href="/"
            className="flex items-center cursor-pointer"
            onClick={(e) => {
              if (activePath === 'home') {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
          >
            <RewardMateLogo
              variant={isLight ? 'dark' : 'light'}
              imgClassName="h-6 sm:h-8 w-auto object-contain transition-all"
              tmClassName="text-[8px] sm:text-[9px]"
            />
          </a>

          <nav
            className={`hidden md:flex items-center space-x-3 text-sm font-bold transition-all ${
              isLight ? 'text-[#181818]' : 'text-white/90'
            }`}
          >
            <a
              href={activePath === 'home' ? '#features' : '/#features'}
              className={`transition-all py-1.5 px-3.5 rounded-full ${
                isLight
                  ? 'hover:bg-[#0052FF]/10 hover:text-[#0052FF]'
                  : 'hover:bg-white/10 hover:text-white'
              }`}
            >
              Features
            </a>
            <a
              href={activePath === 'home' ? '#pricing' : '/#pricing'}
              className={`transition-all py-1.5 px-3.5 rounded-full ${
                isLight
                  ? 'hover:bg-[#0052FF]/10 hover:text-[#0052FF]'
                  : 'hover:bg-white/10 hover:text-white'
              }`}
            >
              Pricing
            </a>

            {/* Resources Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsResourcesOpen((prev) => !prev)}
                className={`flex items-center gap-1 py-1.5 px-3.5 rounded-full text-sm font-bold transition-all cursor-pointer ${
                  isLight
                    ? isResourcesOpen
                      ? 'bg-[#0052FF]/10 text-[#0052FF]'
                      : 'hover:bg-[#0052FF]/10 hover:text-[#0052FF]'
                    : isResourcesOpen
                    ? 'bg-white/10 text-white'
                    : 'hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>Resources</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${
                    isResourcesOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isResourcesOpen && (
                <div className="absolute top-12 left-1/2 -translate-x-1/2 w-80 bg-white text-[#181818] rounded-[9px] p-5 rm-card-shadow border border-[#A2A2A2]/20 z-[100] animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="space-y-3 text-left">
                    <a
                      href={activePath === 'home' ? '#brands' : '/#brands'}
                      onClick={() => setIsResourcesOpen(false)}
                      className="flex items-start gap-4 p-2 rounded-[8px] hover:bg-[#FAFAFA] transition-colors group"
                    >
                      <Search className="h-5 w-5 text-[#0052FF] shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <h4 className="font-bold text-sm text-[#020202] group-hover:text-[#0052FF] transition-colors">
                          Advertiser directory
                        </h4>
                        <p className="text-xs text-[#3F3F3F] leading-relaxed">
                          Search and connect with brands across every industry.
                        </p>
                      </div>
                    </a>

                    <a
                      href={activePath === 'home' ? '#features' : '/#features'}
                      onClick={() => setIsResourcesOpen(false)}
                      className="flex items-start gap-4 p-2 rounded-[8px] hover:bg-[#FAFAFA] transition-colors group"
                    >
                      <Zap className="h-5 w-5 text-[#0052FF] shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <h4 className="font-bold text-sm text-[#020202] group-hover:text-[#0052FF] transition-colors">
                          Product releases
                        </h4>
                        <p className="text-xs text-[#3F3F3F] leading-relaxed">
                          Stay informed with our latest platform innovations and updates.
                        </p>
                      </div>
                    </a>

                    <a
                      href="#"
                      onClick={() => setIsResourcesOpen(false)}
                      className="flex items-start gap-4 p-2 rounded-[8px] hover:bg-[#FAFAFA] transition-colors group"
                    >
                      <Mic className="h-5 w-5 text-[#0052FF] shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <h4 className="font-bold text-sm text-[#020202] group-hover:text-[#0052FF] transition-colors">
                          Podcast
                        </h4>
                        <p className="text-xs text-[#3F3F3F] leading-relaxed">
                          Practical affiliate marketing advice and industry insights.
                        </p>
                      </div>
                    </a>

                    <a
                      href={activePath === 'home' ? '#faq' : '/#faq'}
                      onClick={() => setIsResourcesOpen(false)}
                      className="flex items-start gap-4 p-2 rounded-[8px] hover:bg-[#FAFAFA] transition-colors group"
                    >
                      <HelpCircle className="h-5 w-5 text-[#0052FF] shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <h4 className="font-bold text-sm text-[#020202] group-hover:text-[#0052FF] transition-colors">
                          FAQ
                        </h4>
                        <p className="text-xs text-[#3F3F3F] leading-relaxed">
                          Get quick answers about Reward Mate and affiliate best practices.
                        </p>
                      </div>
                    </a>

                    <a
                      href="/contact"
                      onClick={() => setIsResourcesOpen(false)}
                      className="flex items-start gap-4 p-2 rounded-[8px] hover:bg-[#FAFAFA] transition-colors group"
                    >
                      <BookOpen className="h-5 w-5 text-[#0052FF] shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <h4 className="font-bold text-sm text-[#020202] group-hover:text-[#0052FF] transition-colors">
                          Market Insights
                        </h4>
                        <p className="text-xs text-[#3F3F3F] leading-relaxed">
                          Expert affiliate marketing insights and industry trends.
                        </p>
                      </div>
                    </a>
                  </div>
                </div>
              )}
            </div>

            <a
              href="/about"
              className={`transition-all py-1.5 px-3.5 rounded-full ${
                isLight
                  ? activePath === 'about'
                    ? 'bg-[#0052FF]/10 text-[#0052FF]'
                    : 'hover:bg-[#0052FF]/10 hover:text-[#0052FF]'
                  : activePath === 'about'
                  ? 'bg-white/10 text-white'
                  : 'hover:bg-white/10 hover:text-white'
              }`}
            >
              Who we are
            </a>
          </nav>

          <div className="flex items-center space-x-3 sm:space-x-4">
            <div className="hidden sm:flex items-center space-x-3 sm:space-x-4">
              {isAuthenticated ? (
                <a
                  href="/dashboard"
                  className="bg-[#0052FF] text-white hover:bg-[#003ECC] px-5 py-2 sm:px-6 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all shadow-sm"
                >
                  Dashboard
                </a>
              ) : (
                <>
                  <a
                    href={getAppUrl('/login')}
                    className={`px-5 py-2 sm:px-6 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all shadow-sm ${
                      isLight
                        ? 'border border-slate-300 bg-white/80 text-[#020202] hover:bg-white hover:border-[#0052FF]/40 hover:text-[#0052FF]'
                        : 'border border-white/20 text-white hover:bg-white/10 hover:border-white/30'
                    }`}
                  >
                    Login
                  </a>
                  <a
                    href={getAppUrl('/register')}
                    className={`px-4 py-2 sm:px-6 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all shadow-sm ${
                      isLight
                        ? 'bg-[#0052FF] text-white hover:bg-[#003ECC]'
                        : 'bg-white text-black hover:bg-white/95'
                    }`}
                  >
                    Register
                  </a>
                </>
              )}
            </div>

            {/* Mobile Hamburger Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className={`md:hidden p-1.5 rounded-full transition-colors cursor-pointer ${
                isLight
                  ? 'text-[#181818] hover:text-[#0052FF] hover:bg-[#0052FF]/10'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
              aria-label="Open Menu"
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>

          {/* Mobile Dropdown Navigation Menu */}
          {mobileMenuOpen && (
            <div
              className={`absolute top-16 sm:top-20 left-6 right-6 sm:left-8 sm:right-8 backdrop-blur-xl rounded-[24px] p-8 sm:p-10 shadow-2xl flex flex-col space-y-6 md:hidden animate-in fade-in slide-in-from-top-4 duration-200 z-[100] overflow-hidden ${
                isLight
                  ? 'bg-white/95 border border-slate-200 text-[#020202]'
                  : 'bg-[#090b16]/90 border border-white/10 text-white'
              }`}
            >
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[240px] h-[100px] rounded-full bg-[radial-gradient(circle,#0052FF_0%,transparent_70%)] opacity-20 blur-xl pointer-events-none" />

              <nav className="flex flex-col space-y-5 relative z-10 text-left">
                <a
                  href={activePath === 'home' ? '#features' : '/#features'}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`text-lg font-bold tracking-tight transition-colors ${
                    isLight ? 'text-[#020202] hover:text-[#0052FF]' : 'text-white hover:text-[#38BDF8]'
                  }`}
                >
                  Features
                </a>
                <a
                  href={activePath === 'home' ? '#pricing' : '/#pricing'}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`text-lg font-bold tracking-tight transition-colors ${
                    isLight ? 'text-[#020202] hover:text-[#0052FF]' : 'text-white hover:text-[#38BDF8]'
                  }`}
                >
                  Pricing
                </a>
                <a
                  href="/about"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`text-lg font-bold tracking-tight transition-colors ${
                    isLight ? 'text-[#020202] hover:text-[#0052FF]' : 'text-white hover:text-[#38BDF8]'
                  }`}
                >
                  Who we are
                </a>
                <a
                  href={activePath === 'home' ? '#faq' : '/#faq'}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`text-lg font-bold tracking-tight transition-colors ${
                    isLight ? 'text-[#020202] hover:text-[#0052FF]' : 'text-white hover:text-[#38BDF8]'
                  }`}
                >
                  FAQ
                </a>
              </nav>

              <div
                className={`pt-6 border-t flex flex-col space-y-3 relative z-10 ${
                  isLight ? 'border-slate-200' : 'border-white/10'
                }`}
              >
                {isAuthenticated ? (
                  <a
                    href="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full bg-[#0052FF] hover:bg-[#003ECC] text-white py-3.5 rounded-full font-bold text-center transition-all shadow-lg flex items-center justify-center text-sm"
                  >
                    Dashboard
                  </a>
                ) : (
                  <>
                    <a
                      href={getAppUrl('/register')}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`w-full py-3.5 rounded-full font-bold text-center transition-all shadow-lg flex items-center justify-center text-sm ${
                        isLight
                          ? 'bg-[#0052FF] hover:bg-[#003ECC] text-white'
                          : 'bg-white hover:bg-white/90 text-black'
                      }`}
                    >
                      Register
                    </a>
                    <a
                      href={getAppUrl('/login')}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`w-full py-3.5 rounded-full font-bold text-center transition-all flex items-center justify-center text-sm ${
                        isLight
                          ? 'border border-slate-300 hover:border-[#0052FF]/40 text-[#020202]'
                          : 'border border-white/20 hover:border-white/40 text-white'
                      }`}
                    >
                      Log in
                    </a>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </header>
    </>
  );
}
