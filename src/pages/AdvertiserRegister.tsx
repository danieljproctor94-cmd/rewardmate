import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Layers, Mail, Lock, User, Briefcase, Eye, EyeOff, Globe, Phone, FileText, CheckCircle2, ChevronRight, ChevronLeft } from 'lucide-react';
import { toast } from 'sonner';
import { getLandingUrl } from '../lib/domain';
import { useSEO } from '../hooks/useSEO';
import { RewardMateLogo } from '../components/RewardMateLogo';
import { fetchWebsiteFaviconUrl } from '../lib/favicon';

export default function AdvertiserRegister() {
  const { signUp } = useAuth();
  const navigate = useNavigate();

  useSEO({
    title: "Advertiser Registration | Reward Mate Australia",
    description: "Launch your performance marketing campaigns on Reward Mate. Complete our Advertiser registration form to connect with elite publishers and drive CPA conversions.",
    noIndex: false
  });

  // Steps state
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [isRegistered, setIsRegistered] = useState(false);

  // Form Fields
  const [companyName, setCompanyName] = useState('');
  const [tradingName, setTradingName] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [abnNumber, setAbnNumber] = useState('');
  const [category, setCategory] = useState('retail');

  const [fullName, setFullName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const [monthlyBudget, setMonthlyBudget] = useState('under_1000');
  const [targetRegion, setTargetRegion] = useState('australia');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);

  // Validation
  const validateStep = () => {
    if (step === 1) {
      if (!companyName) {
        toast.error('Please enter your Company Name.');
        return false;
      }
      if (!websiteUrl) {
        toast.error('Please enter your Website URL.');
        return false;
      }
      if (!abnNumber) {
        toast.error('Please enter your Business Number (ABN/ACN).');
        return false;
      }
    } else if (step === 2) {
      if (!fullName) {
        toast.error('Please enter your Full Name.');
        return false;
      }
      if (!email) {
        toast.error('Please enter your Business Email.');
        return false;
      }
      if (!phone) {
        toast.error('Please enter your Business Phone Number.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (validateStep()) {
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    setStep(step - 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step !== 3) return;

    if (!password) {
      toast.error('Please enter a password.');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    if (!agreeTerms) {
      toast.error('You must agree to the Reward Mate Advertiser Agreement.');
      return;
    }

    setLoading(true);
    try {
      const defaultFavicon = await fetchWebsiteFaviconUrl(websiteUrl);

      // Register through AuthContext
      await signUp(email, password, fullName, 'advertiser', {
        business_name: companyName,
        website: websiteUrl,
        avatar_url: defaultFavicon || undefined,
        channels: category,
        traffic: monthlyBudget,
        contact_email: email,
        contact_phone: phone,
        contact_role: jobTitle,
        abn: abnNumber,
        onboarding_completed: true,
        approval_status: 'pending'
      });
      
      // Store additional merchant metadata in localStorage for simulation
      const merchantData = {
        companyName,
        tradingName: tradingName || companyName,
        websiteUrl,
        abnNumber,
        category,
        jobTitle,
        phone,
        monthlyBudget,
        targetRegion,
        registeredAt: new Date().toISOString()
      };
      localStorage.setItem(`rewardmate_advertiser_meta_${email}`, JSON.stringify(merchantData));

      setIsRegistered(true);
    } catch (err: any) {
      toast.error(err.message || 'An error occurred during registration.');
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
            Advertiser Partner Program
          </span>
          <h2 className="text-4xl md:text-[42px] font-extrabold leading-[1.18] tracking-tight text-white">
            Grow Your Brand on <span className="text-[#38BDF8]">Performance.</span>
          </h2>
          <p className="text-white/90 text-[15px] leading-[24px]">
            Acquire high-intent customers on a risk-free cost-per-acquisition basis. Pay only when our publishers generate verified sales or leads.
          </p>
          <div className="space-y-3.5 pt-2">
            <div className="flex items-center space-x-3 text-[15px] text-white/95">
              <div className="h-6 w-6 rounded-full bg-white/20 border border-white/30 flex items-center justify-center font-bold text-[#38BDF8] text-xs shrink-0">✓</div>
              <span>No setup, monthly, or platform subscription fees</span>
            </div>
            <div className="flex items-center space-x-3 text-[15px] text-white/95">
              <div className="h-6 w-6 rounded-full bg-white/20 border border-white/30 flex items-center justify-center font-bold text-[#38BDF8] text-xs shrink-0">✓</div>
              <span>Connect with thousands of premium verified publishers</span>
            </div>
            <div className="flex items-center space-x-3 text-[15px] text-white/95">
              <div className="h-6 w-6 rounded-full bg-white/20 border border-white/30 flex items-center justify-center font-bold text-[#38BDF8] text-xs shrink-0">✓</div>
              <span>Track, manage, and credit referrals in real time</span>
            </div>
          </div>
        </div>

        <div className="text-white/75 text-xs relative z-10">
          &copy; {new Date().getFullYear()} Reward Mate. All rights reserved.
        </div>
      </div>

      {/* Right panel: Multi-step Signup Form */}
      <div className="flex items-center justify-center p-4 sm:p-10 relative overflow-y-auto overflow-x-hidden bg-[#FAFAFA] h-full w-full">
        <div className="w-full max-w-md bg-white rounded-[9px] rm-hero-shadow p-7 sm:p-9 space-y-6 animate-in fade-in duration-500 relative z-10 my-auto">
          {isRegistered ? (
            <div className="text-center space-y-6 py-6 animate-in fade-in zoom-in duration-300 font-sans text-[#181818]">
              <div className="h-16 w-16 bg-amber-50 rounded-full flex items-center justify-center text-amber-500 mx-auto border border-amber-200">
                <CheckCircle2 className="h-8 w-8 animate-pulse" />
              </div>
              
              <div className="space-y-3 text-center">
                <h1 className="text-2xl font-extrabold text-[#020202] leading-tight">Application Submitted</h1>
                <p className="text-sm text-[#181818] leading-relaxed font-medium">
                  Your account is pending. Please allow 24-48 hours for our team to review the application.
                </p>
                <p className="text-xs text-[#3F3F3F]">
                  An administrator will manually verify your company and website details. You will receive an email notification once your advertiser account is activated.
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  onClick={() => navigate('/dashboard')}
                  className="rm-btn-primary px-6 h-11 text-sm"
                >
                  Proceed to Portal
                </button>
                <a
                  href={getLandingUrl('/')}
                  className="rm-btn-outline px-6 h-11 text-sm"
                >
                  Return to Home
                </a>
              </div>
            </div>
          ) : (
            <>
              <div className="text-center lg:text-left">
                <a href={getLandingUrl('/')} className="flex items-center justify-center lg:justify-start space-x-3 mb-5 lg:hidden cursor-pointer">
                  <RewardMateLogo variant="dark" imgClassName="h-6 sm:h-7 w-auto object-contain" tmClassName="text-[8px] sm:text-[9px]" />
                </a>

                <h1 className="text-[26px] sm:text-[28px] font-extrabold text-[#020202] tracking-tight">
                  Advertiser Account
                </h1>
                <p className="text-[#3F3F3F] text-sm mt-1">
                  Onboard your brand to launch performance campaigns
                </p>

                {/* Step Indicators */}
                <div className="flex items-center justify-between mt-5 max-w-xs mx-auto lg:mx-0">
                  <div className={`flex items-center space-x-1.5 text-xs font-semibold ${step >= 1 ? 'text-[#0052FF]' : 'text-[#3F3F3F]/60'}`}>
                    <span className={`h-6 w-6 rounded-full flex items-center justify-center text-xs ${step >= 1 ? 'bg-[#0052FF] text-white' : 'bg-[#FAFAFA] border border-[#A2A2A2]/35'}`}>1</span>
                    <span>Profile</span>
                  </div>
                  <div className="h-[1px] bg-slate-200 flex-1 mx-2.5" />
                  <div className={`flex items-center space-x-1.5 text-xs font-semibold ${step >= 2 ? 'text-[#0052FF]' : 'text-[#3F3F3F]/60'}`}>
                    <span className={`h-6 w-6 rounded-full flex items-center justify-center text-xs ${step >= 2 ? 'bg-[#0052FF] text-white' : 'bg-[#FAFAFA] border border-[#A2A2A2]/35'}`}>2</span>
                    <span>Contact</span>
                  </div>
                  <div className="h-[1px] bg-slate-200 flex-1 mx-2.5" />
                  <div className={`flex items-center space-x-1.5 text-xs font-semibold ${step >= 3 ? 'text-[#0052FF]' : 'text-[#3F3F3F]/60'}`}>
                    <span className={`h-6 w-6 rounded-full flex items-center justify-center text-xs ${step >= 3 ? 'bg-[#0052FF] text-white' : 'bg-[#FAFAFA] border border-[#A2A2A2]/35'}`}>3</span>
                    <span>Program</span>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 pt-1">
                
                {/* STEP 1: Company Profile */}
                {step === 1 && (
                  <div className="space-y-3.5">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#3F3F3F]">Company Legal Name *</label>
                      <div className="relative">
                        <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3F3F3F]" />
                        <input 
                          type="text" 
                          placeholder="e.g. Acme Corporation Pty Ltd"
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 pl-11 pr-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#3F3F3F]">Trading Name (Optional)</label>
                      <div className="relative">
                        <Layers className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3F3F3F]" />
                        <input 
                          type="text" 
                          placeholder="e.g. Acme Store"
                          value={tradingName}
                          onChange={(e) => setTradingName(e.target.value)}
                          className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 pl-11 pr-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#3F3F3F]">ABN / ACN Number *</label>
                      <div className="relative">
                        <FileText className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3F3F3F]" />
                        <input 
                          type="text" 
                          placeholder="e.g. 11 222 333 444"
                          value={abnNumber}
                          onChange={(e) => setAbnNumber(e.target.value)}
                          className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 pl-11 pr-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#3F3F3F]">Website URL *</label>
                      <div className="relative">
                        <Globe className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3F3F3F]" />
                        <input 
                          type="url" 
                          placeholder="e.g. https://www.acmestore.com.au"
                          value={websiteUrl}
                          onChange={(e) => setWebsiteUrl(e.target.value)}
                          className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 pl-11 pr-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#3F3F3F]">Primary Industry Category *</label>
                      <select 
                        value={category} 
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 px-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                      >
                        <option value="retail">E-Commerce &amp; Retail</option>
                        <option value="fashion">Fashion &amp; Apparel</option>
                        <option value="finance">Finance &amp; Insurance</option>
                        <option value="travel">Travel &amp; Tourism</option>
                        <option value="tech">Software &amp; Technology</option>
                        <option value="health">Health &amp; Beauty</option>
                        <option value="other">Other / Multi-Category</option>
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={handleNext}
                      className="w-full rm-btn-primary h-12 text-[15px] gap-1.5 mt-4"
                    >
                      <span>Continue to Contact Info</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {/* STEP 2: Main Contact Information */}
                {step === 2 && (
                  <div className="space-y-3.5">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#3F3F3F]">Full Name *</label>
                      <div className="relative">
                        <User className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3F3F3F]" />
                        <input 
                          type="text" 
                          placeholder="e.g. Jane Smith"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 pl-11 pr-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#3F3F3F]">Job Title / Position</label>
                      <div className="relative">
                        <Layers className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3F3F3F]" />
                        <input 
                          type="text" 
                          placeholder="e.g. Marketing Director"
                          value={jobTitle}
                          onChange={(e) => setJobTitle(e.target.value)}
                          className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 pl-11 pr-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#3F3F3F]">Business Email Address *</label>
                      <div className="relative">
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3F3F3F]" />
                        <input 
                          type="email" 
                          placeholder="e.g. marketing@acmestore.com.au"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 pl-11 pr-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#3F3F3F]">Contact Phone Number *</label>
                      <div className="relative">
                        <Phone className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3F3F3F]" />
                        <input 
                          type="tel" 
                          placeholder="e.g. 02 9999 8888"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 pl-11 pr-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-3">
                      <button
                        type="button"
                        onClick={handleBack}
                        className="rm-btn-outline h-11 text-sm gap-1"
                      >
                        <ChevronLeft className="h-4 w-4" />
                        <span>Back</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleNext}
                        className="rm-btn-primary h-11 text-sm gap-1"
                      >
                        <span>Continue</span>
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 3: Objectives & Password Configuration */}
                {step === 3 && (
                  <div className="space-y-3.5">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#3F3F3F]">Estimated Monthly Marketing Budget</label>
                      <select 
                        value={monthlyBudget} 
                        onChange={(e) => setMonthlyBudget(e.target.value)}
                        className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 px-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                      >
                        <option value="under_1000">Less than $1,000 / month</option>
                        <option value="1000_5000">$1,000 - $5,000 / month</option>
                        <option value="5000_20000">$5,000 - $20,000 / month</option>
                        <option value="over_20000">More than $20,000 / month</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#3F3F3F]">Primary Target Region</label>
                      <select 
                        value={targetRegion} 
                        onChange={(e) => setTargetRegion(e.target.value)}
                        className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 px-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                      >
                        <option value="australia">Australia / APAC (Primary)</option>
                        <option value="global">Global / International</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#3F3F3F]">Create Account Password *</label>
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

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#3F3F3F]">Confirm Account Password *</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3F3F3F]" />
                        <input 
                          type={showPassword ? 'text' : 'password'} 
                          placeholder="••••••••••••"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 pl-11 pr-11 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
                          required
                        />
                      </div>
                    </div>

                    <div className="flex items-start space-x-2.5 pt-1">
                      <input 
                        type="checkbox"
                        id="agree"
                        checked={agreeTerms}
                        onChange={(e) => setAgreeTerms(e.target.checked)}
                        className="h-4 w-4 rounded border-[#A2A2A2]/50 text-[#0052FF] focus:ring-[#0052FF] mt-0.5 cursor-pointer"
                      />
                      <label htmlFor="agree" className="text-xs text-[#3F3F3F] leading-normal select-none cursor-pointer">
                        I agree to the <span className="text-[#0052FF] hover:underline font-semibold">Reward Mate Advertiser Program Agreement</span> and authorize verification of our corporate entities.
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-3">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleBack}
                        className="rm-btn-outline h-11 text-sm gap-1 disabled:opacity-50"
                      >
                        <ChevronLeft className="h-4 w-4" />
                        <span>Back</span>
                      </button>
                      <button
                        type="submit"
                        disabled={loading}
                        className="bg-[#10B981] hover:bg-emerald-600 text-white font-medium h-11 rounded-full text-sm flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {loading ? (
                          <div className="h-5 w-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                        ) : (
                          <>
                            <CheckCircle2 className="h-4 w-4" />
                            <span>Submit Request</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

              </form>

              {/* Toggle login link */}
              <div className="text-center text-sm text-[#3F3F3F] pt-3 border-t border-slate-100">
                Already registered?{' '}
                <a href={getLandingUrl('/login')} className="text-[#0052FF] font-semibold hover:underline">
                  Sign in to Portal
                </a>
              </div>
            </>
          )}

        </div>
      </div>

    </div>
  );
}
