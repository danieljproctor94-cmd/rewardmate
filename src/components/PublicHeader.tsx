import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Search,
  Zap,
  Mic,
  BookOpen,
  HelpCircle,
  Menu,
  X,
  User,
  Globe,
  Briefcase,
  TrendingUp,
  Presentation,
  Tag,
  Shield,
  Sparkles,
} from 'lucide-react';
import { getAppUrl } from '../lib/domain';
import { RewardMateLogo } from './RewardMateLogo';
import { useAuth } from '../contexts/AuthContext';

interface PublicHeaderProps {
  activePath?: 'home' | 'about' | 'contact' | 'terms' | 'brand';
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onSearchSubmit?: (query: string) => void;
  showSubbar?: boolean;
}

export function PublicHeader({
  activePath = 'home',
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  showSubbar = true,
}: PublicHeaderProps) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [isResourcesOpen, setIsResourcesOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState(searchQuery ?? '');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentSearch = searchQuery !== undefined ? searchQuery : localSearch;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsResourcesOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchInput = (val: string) => {
    setLocalSearch(val);
    onSearchChange?.(val);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSearchSubmit) {
      onSearchSubmit(currentSearch);
    } else if (currentSearch.trim()) {
      navigate(`/?q=${encodeURIComponent(currentSearch.trim())}#brands`);
    } else {
      navigate('/#brands');
    }
  };

  const subbarItems = [
    { label: 'Australia', href: '/#brands', icon: Globe, isRegion: true },
    { label: 'All Programs', href: '/#brands', icon: Sparkles },
    { label: 'Advertisers', href: '/#solutions', icon: Briefcase },
    { label: 'Publishers', href: '/#features', icon: TrendingUp },
    { label: 'Agencies', href: '/#solutions', icon: Presentation },
    { label: 'Pricing', href: '/#pricing', icon: Tag },
    { label: 'FAQ', href: '/#faq', icon: HelpCircle },
    { label: 'Who We Are', href: '/about', icon: Shield, active: activePath === 'about' },
  ];

  return (
    <header className="sticky top-0 z-40 w-full font-sans">
      {/* Row 1: Primary Brand Navigation Bar (SWD solid brand bar in RewardMate #0052FF) */}
      <div className="bg-[#0052FF] text-white h-[68px]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-3">
          {/* Left: Brand Wordmark */}
          <a
            href="/"
            className="flex items-center shrink-0 cursor-pointer"
            aria-label="Reward Mate Home"
          >
            <RewardMateLogo
              variant="light"
              imgClassName="h-6 sm:h-7 w-auto object-contain"
              tmClassName="text-[8px] sm:text-[9px]"
            />
          </a>

          {/* Center-Left: Inline Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1 text-[15px] font-medium text-white/95">
            <a
              href="/#features"
              className="px-3.5 py-2 rounded-full hover:bg-white/15 transition-colors"
            >
              Features
            </a>
            <a
              href="/#pricing"
              className="px-3.5 py-2 rounded-full hover:bg-white/15 transition-colors"
            >
              Pricing
            </a>

            {/* Resources Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsResourcesOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-[15px] font-medium transition-colors cursor-pointer ${
                  isResourcesOpen ? 'bg-white/20 text-white' : 'hover:bg-white/15'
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
                <div className="absolute top-[52px] left-1/2 -translate-x-1/2 w-80 bg-white text-[#181818] rounded-[9px] p-4 rm-card-shadow border border-[#A2A2A2]/20 z-50">
                  <div className="space-y-1.5 text-left">
                    <a
                      href="/#brands"
                      onClick={() => setIsResourcesOpen(false)}
                      className="flex items-start gap-3.5 p-2.5 rounded-[8px] hover:bg-[#FAFAFA] transition-colors group"
                    >
                      <Search className="h-4 w-4 text-[#0052FF] shrink-0 mt-1" />
                      <div>
                        <div className="font-semibold text-sm text-[#020202] group-hover:text-[#0052FF] transition-colors">
                          Advertiser Directory
                        </div>
                        <p className="text-xs text-[#3F3F3F] leading-relaxed">
                          Search and connect with brands across every industry.
                        </p>
                      </div>
                    </a>

                    <a
                      href="/#features"
                      onClick={() => setIsResourcesOpen(false)}
                      className="flex items-start gap-3.5 p-2.5 rounded-[8px] hover:bg-[#FAFAFA] transition-colors group"
                    >
                      <Zap className="h-4 w-4 text-[#0052FF] shrink-0 mt-1" />
                      <div>
                        <div className="font-semibold text-sm text-[#020202] group-hover:text-[#0052FF] transition-colors">
                          Platform Features
                        </div>
                        <p className="text-xs text-[#3F3F3F] leading-relaxed">
                          Real-time tracking, custom links, and automated payouts.
                        </p>
                      </div>
                    </a>

                    <a
                      href="/#faq"
                      onClick={() => setIsResourcesOpen(false)}
                      className="flex items-start gap-3.5 p-2.5 rounded-[8px] hover:bg-[#FAFAFA] transition-colors group"
                    >
                      <HelpCircle className="h-4 w-4 text-[#0052FF] shrink-0 mt-1" />
                      <div>
                        <div className="font-semibold text-sm text-[#020202] group-hover:text-[#0052FF] transition-colors">
                          FAQ & Help
                        </div>
                        <p className="text-xs text-[#3F3F3F] leading-relaxed">
                          Quick answers about Reward Mate and CPA marketing.
                        </p>
                      </div>
                    </a>

                    <a
                      href="/about"
                      onClick={() => setIsResourcesOpen(false)}
                      className="flex items-start gap-3.5 p-2.5 rounded-[8px] hover:bg-[#FAFAFA] transition-colors group"
                    >
                      <BookOpen className="h-4 w-4 text-[#0052FF] shrink-0 mt-1" />
                      <div>
                        <div className="font-semibold text-sm text-[#020202] group-hover:text-[#0052FF] transition-colors">
                          Who We Are
                        </div>
                        <p className="text-xs text-[#3F3F3F] leading-relaxed">
                          Learn about our Queensland-owned independent network.
                        </p>
                      </div>
                    </a>

                    <a
                      href="/contact"
                      onClick={() => setIsResourcesOpen(false)}
                      className="flex items-start gap-3.5 p-2.5 rounded-[8px] hover:bg-[#FAFAFA] transition-colors group"
                    >
                      <Mic className="h-4 w-4 text-[#0052FF] shrink-0 mt-1" />
                      <div>
                        <div className="font-semibold text-sm text-[#020202] group-hover:text-[#0052FF] transition-colors">
                          Partner Support
                        </div>
                        <p className="text-xs text-[#3F3F3F] leading-relaxed">
                          Speak directly with our Australian partnerships team.
                        </p>
                      </div>
                    </a>
                  </div>
                </div>
              )}
            </div>

            <a
              href="/about"
              className={`px-3.5 py-2 rounded-full transition-colors ${
                activePath === 'about' ? 'bg-white/20 text-white' : 'hover:bg-white/15'
              }`}
            >
              Who we are
            </a>
            <a
              href="/contact"
              className={`px-3.5 py-2 rounded-full transition-colors ${
                activePath === 'contact' ? 'bg-white/20 text-white' : 'hover:bg-white/15'
              }`}
            >
              Contact
            </a>
          </nav>

          {/* Center-Right: Translucent Pill Search Bar (SWD signature) */}
          <form
            onSubmit={handleFormSubmit}
            className="hidden md:flex items-center relative flex-1 max-w-[230px] xl:max-w-[260px]"
          >
            <Search className="h-4 w-4 text-white/80 absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={currentSearch}
              onChange={(e) => handleSearchInput(e.target.value)}
              placeholder="Search brands..."
              aria-label="Search partner brands"
              className="h-9 w-full rounded-full border border-white/30 bg-white/15 pl-9 pr-4 text-sm text-white placeholder:text-white/80 focus:outline-none focus:bg-white/25 focus:border-white/60 transition-all"
            />
          </form>

          {/* Right: Auth Actions & Mobile Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            {isAuthenticated ? (
              <a
                href="/dashboard"
                className="hidden sm:inline-flex items-center justify-center rounded-full border-2 border-white px-5 py-1.5 text-[15px] font-medium text-white hover:bg-white hover:text-[#0052FF] transition-colors"
              >
                Dashboard
              </a>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <a
                  href={getAppUrl('/login')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[15px] font-medium text-white/95 hover:bg-white/15 transition-colors"
                >
                  <User className="h-4 w-4" />
                  <span>Login</span>
                </a>
                <a
                  href={getAppUrl('/register')}
                  className="inline-flex items-center justify-center rounded-full border-2 border-white px-5 py-1.5 text-[15px] font-medium text-white hover:bg-white hover:text-[#0052FF] transition-colors"
                >
                  Join now
                </a>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden p-2 text-white/90 hover:text-white hover:bg-white/15 rounded-full transition-colors cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: Quick Category Subbar (SWD signature white chip bar with top inset shadow) */}
      {showSubbar && (
        <div className="bg-white border-b border-slate-200/80 rm-subbar-shadow">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
            <div className="flex items-center justify-start lg:justify-center gap-2.5 overflow-x-auto no-scrollbar">
              {subbarItems.map((item) => {
                const Icon = item.icon;
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    className={`inline-flex items-center gap-2 rounded-[10px] border px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-all shadow-2xs ${
                      item.active
                        ? 'border-[#0052FF] bg-[#0052FF]/[0.06] text-[#0052FF]'
                        : 'border-[#A2A2A2]/30 bg-white text-[#020202] hover:border-[#0052FF]/45 hover:text-[#0052FF]'
                    }`}
                  >
                    <Icon className="h-4 w-4 text-[#0052FF] shrink-0" />
                    <span>{item.label}</span>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-slate-200 rm-card-shadow px-4 py-5 space-y-4">
          <form onSubmit={handleFormSubmit} className="relative md:hidden">
            <Search className="h-4 w-4 text-[#3F3F3F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={currentSearch}
              onChange={(e) => handleSearchInput(e.target.value)}
              placeholder="Search partner brands..."
              className="h-11 w-full rounded-full border border-[#A2A2A2]/35 bg-[#FAFAFA] pl-10 pr-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white"
            />
          </form>

          <nav className="flex flex-col space-y-1 text-[15px] font-medium text-[#020202]">
            <a
              href="/#features"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-[8px] hover:bg-[#FAFAFA] hover:text-[#0052FF]"
            >
              Features
            </a>
            <a
              href="/#pricing"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-[8px] hover:bg-[#FAFAFA] hover:text-[#0052FF]"
            >
              Pricing
            </a>
            <a
              href="/#faq"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-[8px] hover:bg-[#FAFAFA] hover:text-[#0052FF]"
            >
              FAQ
            </a>
            <a
              href="/about"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-[8px] hover:bg-[#FAFAFA] hover:text-[#0052FF]"
            >
              Who we are
            </a>
            <a
              href="/contact"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-[8px] hover:bg-[#FAFAFA] hover:text-[#0052FF]"
            >
              Contact
            </a>
          </nav>

          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2.5">
            {isAuthenticated ? (
              <a
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full rm-btn-primary h-11 text-sm"
              >
                Go to Dashboard
              </a>
            ) : (
              <>
                <a
                  href={getAppUrl('/register')}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full rm-btn-primary h-11 text-sm"
                >
                  Join now
                </a>
                <a
                  href={getAppUrl('/login')}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full rm-btn-outline h-11 text-sm"
                >
                  Login
                </a>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
