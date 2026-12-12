import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Layers, Mail, Lock, User, Briefcase, Eye, EyeOff, Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { getLandingUrl } from '../lib/domain';
import { useSEO } from '../hooks/useSEO';
import { supabase } from '../supabaseClient';
import { RewardMateLogo } from '../components/RewardMateLogo';

export default function Login() {
  const { signIn, signUp, isMock } = useAuth();
  const navigate = useNavigate();

  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [role, setRole] = useState<'advertiser' | 'publisher'>('publisher');

  useSEO({
    title: isRegister ? "Sign Up | Reward Mate Affiliate Portal" : "Sign In | Reward Mate Affiliate Portal",
    description: "Access your Reward Mate performance dashboard. Register or log in to manage your CPA campaigns, track link clicks, and claim affiliate payouts.",
    noIndex: false
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  // Directly sign in to sandbox for local demonstration
  const handleMockLogin = async (mockEmail: string) => {
    setLoading(true);
    try {
      await signIn(mockEmail, 'sandbox');
      navigate('/dashboard');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      if (isMock) {
        toast.info('Google login is simulated in Sandbox mode.');
        await handleMockLogin('google-publisher@rewardmate.com.au');
      } else {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: window.location.origin + '/dashboard'
          }
        });
        if (error) throw error;
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || (isRegister && (!fullName.trim() || !businessName.trim()))) {
      toast.error('Please fill in all required fields including your Business Name.');
      return;
    }

    setLoading(true);
    try {
      if (isRegister) {
        await signUp(email, password, fullName.trim(), role, {
          business_name: businessName.trim(),
        });
        if (isMock) {
          toast.success('Registration successful! Redirecting to dashboard...');
          navigate('/dashboard');
        } else {
          setIsRegister(false);
        }
      } else {
        await signIn(email, password);
        navigate('/dashboard');
      }
    } catch (err) {
      // handled in context
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen lg:h-screen w-full grid lg:grid-cols-2 text-[#181818] font-sans selection:bg-[#0052FF]/15 bg-[#FAFAFA] overflow-x-hidden relative">
      
      {/* Mobile Go Back Button */}
      <div className="absolute top-6 left-6 lg:hidden z-20">
        <a 
          href={getLandingUrl('/')} 
          className="flex items-center space-x-1.5 px-4 py-2 rounded-full bg-white border border-[#A2A2A2]/30 text-xs font-medium text-[#181818] hover:border-[#0052FF] hover:text-[#0052FF] transition-colors shadow-2xs"
        >
          <span>←</span>
          <span>Go Back</span>
        </a>
      </div>

      {/* Left panel: Info/Branding (SWD solid brand panel in RewardMate #0052FF) */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-[#0052FF] rm-banner-pattern relative overflow-hidden text-white">
        <a href={getLandingUrl('/')} className="flex items-center space-x-3 cursor-pointer relative z-10">
          <RewardMateLogo variant="light" imgClassName="h-7 sm:h-8 w-auto object-contain" tmClassName="text-[9px] sm:text-[10px]" />
        </a>

        <div className="relative z-10 space-y-6 max-w-lg">
          <span className="inline-flex items-center rounded-full bg-white/15 border border-white/25 px-3.5 py-1 text-xs font-semibold text-white">
            Australia &amp; APAC Affiliate Network
          </span>
          <h2 className="text-4xl md:text-[42px] font-extrabold leading-[1.18] tracking-tight text-white">
            Australia&apos;s Independent{' '}
            <span className="text-[#38BDF8]">Performance Network.</span>
          </h2>
          <p className="text-white/90 text-[15px] leading-[24px]">
            Acquire high-intent customers on a risk-free cost-per-acquisition basis, or generate premium revenues from your digital content.
          </p>
          <div className="space-y-3.5 pt-2">
            <div className="flex items-center space-x-3 text-[15px] text-white/95">
              <div className="h-6 w-6 rounded-full bg-white/20 border border-white/30 flex items-center justify-center font-bold text-[#38BDF8] text-xs shrink-0">✓</div>
              <span>Pay strictly for tracked sales/leads (Advertisers)</span>
            </div>
            <div className="flex items-center space-x-3 text-[15px] text-white/95">
              <div className="h-6 w-6 rounded-full bg-white/20 border border-white/30 flex items-center justify-center font-bold text-[#38BDF8] text-xs shrink-0">✓</div>
              <span>Access highest paying CPA offers in Australia (Publishers)</span>
            </div>
            <div className="flex items-center space-x-3 text-[15px] text-white/95">
              <div className="h-6 w-6 rounded-full bg-white/20 border border-white/30 flex items-center justify-center font-bold text-[#38BDF8] text-xs shrink-0">✓</div>
              <span>Real-time wallet payout logic with zero delay</span>
            </div>
          </div>
        </div>

        <div className="text-white/75 text-xs relative z-10">
          &copy; {new Date().getFullYear()} Reward Mate. All rights reserved.
        </div>
      </div>

      {/* Right panel: Login forms */}
      <div className="flex items-center justify-center p-4 sm:p-10 relative overflow-y-auto overflow-x-hidden bg-[#FAFAFA] h-full w-full">
        <div className="w-full max-w-md bg-white rounded-[9px] rm-hero-shadow p-7 sm:p-9 space-y-6 animate-in fade-in duration-500 relative z-10 my-auto">
          
          <div className="text-center lg:text-left">
            <a href={getLandingUrl('/')} className="flex items-center justify-center lg:justify-start space-x-3 mb-5 lg:hidden cursor-pointer">
              <RewardMateLogo variant="dark" imgClassName="h-6 sm:h-7 w-auto object-contain" tmClassName="text-[8px] sm:text-[9px]" />
            </a>

            <h1 className="text-[26px] sm:text-[28px] font-extrabold text-[#020202] tracking-tight">
              {isRegister ? 'Create your account' : 'Welcome back'}
            </h1>
            <p className="text-[#3F3F3F] text-sm mt-1.5">
              {isRegister ? 'Join as an Advertiser or Publisher to get started' : 'Sign in to access your Reward Mate portal'}
            </p>
          </div>

          {/* Social Sign-in Button */}
          <div className="space-y-4">
            <button
              onClick={handleGoogleLogin}
              type="button"
              className="w-full border border-[#A2A2A2]/35 bg-white hover:bg-[#FAFAFA] hover:border-[#0052FF]/45 text-[#181818] font-medium h-11 rounded-full text-sm flex items-center justify-center gap-2.5 transition-all cursor-pointer"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
              <span>{isRegister ? 'Register with Google' : 'Continue with Google'}</span>
            </button>

            <div className="flex items-center">
              <div className="border-t border-slate-200 flex-grow"></div>
              <span className="px-3 text-xs font-medium text-[#3F3F3F]">or continue with email</span>
              <div className="border-t border-slate-200 flex-grow"></div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <>
                {/* Full name field */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#3F3F3F]">Full Name <span className="text-rose-500">*</span></label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3F3F3F]" />
                    <input 
                      type="text" 
                      placeholder="e.g. John Doe"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 pl-11 pr-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                      required
                    />
                  </div>
                </div>

                {/* Business name field (required — used for affiliate ref) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#3F3F3F]">Business Name <span className="text-rose-500">*</span></label>
                  <div className="relative">
                    <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3F3F3F]" />
                    <input 
                      type="text" 
                      placeholder="e.g. Student Wow Deals"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 pl-11 pr-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                      required
                    />
                  </div>
                  <p className="text-[11px] text-[#3F3F3F]/80 pl-2">Used to generate your personal affiliate referral links.</p>
                </div>

                {/* Role Switcher */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#3F3F3F]">Account Type</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setRole('publisher')}
                      className={`h-14 rounded-[10px] border flex flex-col justify-center items-center font-semibold text-xs transition-all cursor-pointer ${role === 'publisher' ? 'border-[#0052FF] bg-[#0052FF]/[0.06] text-[#0052FF]' : 'border-[#A2A2A2]/30 bg-[#FAFAFA] text-[#3F3F3F] hover:border-[#0052FF]/45'}`}
                    >
                      <Briefcase className="h-4 w-4 mb-1" />
                      Publisher / Affiliate
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/register/advertiser')}
                      className="h-14 rounded-[10px] border flex flex-col justify-center items-center font-semibold text-xs border-[#A2A2A2]/30 bg-[#FAFAFA] text-[#3F3F3F] hover:border-[#0052FF]/45 hover:text-[#0052FF] transition-all cursor-pointer"
                    >
                      <Layers className="h-4 w-4 mb-1" />
                      Advertiser / Brand
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Email field */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#3F3F3F]">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3F3F3F]" />
                <input 
                  type="email" 
                  placeholder="e.g. name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 pl-11 pr-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                  required
                />
              </div>
            </div>

            {/* Password field */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-xs font-semibold text-[#3F3F3F]">Password</label>
                {!isRegister && (
                  <button type="button" className="text-xs font-medium text-[#0052FF] hover:underline cursor-pointer">
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3F3F3F]" />
                <input 
                  type={showPassword ? 'text' : 'password'} 
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 pl-11 pr-11 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                  required
                />
                <button 
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#3F3F3F] hover:text-[#020202] transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
 
            {/* Remember Me Checkbox */}
            {!isRegister && (
              <div className="flex items-center pt-1 select-none">
                <input
                  id="remember_me"
                  name="remember_me"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="appearance-none h-4.5 w-4.5 bg-[#FAFAFA] border border-[#A2A2A2]/45 rounded-md checked:bg-[#0052FF] checked:border-[#0052FF] transition-all relative cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0052FF]/20 flex items-center justify-center after:content-[''] after:absolute after:w-1 after:h-2 after:border-r-2 after:border-b-2 after:border-white after:rotate-45 after:-translate-y-[1px] after:opacity-0 checked:after:opacity-100 shrink-0"
                />
                <label htmlFor="remember_me" className="ml-2.5 block text-xs font-medium text-[#3F3F3F] cursor-pointer">
                  Remember me
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rm-btn-primary h-12 text-[15px] disabled:opacity-50 mt-2"
            >
              {loading ? (
                <div className="h-5 w-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
              ) : (
                isRegister ? 'Create Account' : 'Sign In'
              )}
            </button>
          </form>

          {/* Toggle form type */}
          <div className="text-center text-sm text-[#3F3F3F]">
            {isRegister ? (
              <>
                Already have an account?{' '}
                <button onClick={() => setIsRegister(false)} className="text-[#0052FF] font-semibold hover:underline cursor-pointer">
                  Sign In
                </button>
              </>
            ) : (
              <>
                New to Reward Mate?{' '}
                <button onClick={() => setIsRegister(true)} className="text-[#0052FF] font-semibold hover:underline cursor-pointer">
                  Create Account
                </button>
              </>
            )}
          </div>

          {/* Sandbox Helper panel */}
          {isMock && (
            <div className="bg-[#FAFAFA] border border-[#A2A2A2]/25 rounded-[9px] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-[#0052FF]">Sandbox Simulation Mode</div>
                <span className="bg-[#0052FF]/[0.08] text-[#0052FF] text-[11px] font-semibold rounded-full px-2.5 py-0.5">Active</span>
              </div>
              <p className="text-xs text-[#3F3F3F] leading-relaxed">
                Click any role below to preview the portal instantly:
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => handleMockLogin('advertiser@rewardmate.com.au')}
                  className="bg-white hover:bg-[#0052FF] text-[#0052FF] hover:text-white border border-[#0052FF]/30 py-2 rounded-full text-xs font-medium text-center transition-colors cursor-pointer"
                >
                  Advertiser
                </button>
                <button
                  onClick={() => handleMockLogin('publisher@rewardmate.com.au')}
                  className="bg-white hover:bg-[#0052FF] text-[#0052FF] hover:text-white border border-[#0052FF]/30 py-2 rounded-full text-xs font-medium text-center transition-colors cursor-pointer"
                >
                  Publisher
                </button>
                <button
                  onClick={() => handleMockLogin('admin@rewardmate.com.au')}
                  className="bg-white hover:bg-[#0052FF] text-[#0052FF] hover:text-white border border-[#0052FF]/30 py-2 rounded-full text-xs font-medium text-center transition-colors cursor-pointer"
                >
                  Admin
                </button>
              </div>
            </div>
          )}

        </div>
      </div>

    </div>
  );
}
