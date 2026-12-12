import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../supabaseClient';
import { fetchWebsiteFaviconUrl } from '../lib/favicon';
import { toast } from 'sonner';
import { 
  LogOut, ClipboardList, Globe, BarChart3, Radio, FileCheck, AlertCircle 
} from 'lucide-react';

export default function Onboarding({ onOnboardingComplete }: { onOnboardingComplete: () => void }) {
  const { profile, signOut, isMock } = useAuth();
  const isBrand = profile?.user_type === 'advertiser';
  const [businessName, setBusinessName] = useState(profile?.business_name || '');
  const [website, setWebsite] = useState(profile?.website || '');
  const [channels, setChannels] = useState(profile?.channels || (isBrand ? 'Retail & E-commerce' : 'Social Media'));
  const [traffic, setTraffic] = useState(profile?.traffic || (isBrand ? 'Under $5,000' : 'Under 10,000 views'));
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(profile?.approval_status === 'pending');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName || !website) {
      toast.error('Please complete all questions.');
      return;
    }

    setLoading(true);
    try {
      const resolvedBrandAvatar =
        isBrand && !profile?.avatar_url
          ? await fetchWebsiteFaviconUrl(website)
          : profile?.avatar_url || '';

      if (isMock) {
        // Mock update
        const storedProfiles = JSON.parse(localStorage.getItem('rewardmate_mock_profiles') || '[]');
        const updated = storedProfiles.map((p: any) => {
          if (p.id === profile?.id) {
            return {
              ...p,
              business_name: businessName,
              website: website,
              avatar_url: p.avatar_url || resolvedBrandAvatar || p.avatar_url,
              channels: channels,
              traffic: traffic,
              onboarding_completed: true,
              approval_status: p.approval_status === 'approved' ? 'approved' : 'pending'
            };
          }
          return p;
        });
        localStorage.setItem('rewardmate_mock_profiles', JSON.stringify(updated));
        toast.success('Application submitted successfully!');
        setSubmitted(true);
        onOnboardingComplete();
      } else {
        // Supabase update
        // We save the details inside profiles table if the columns are set up, else fallback
        let saveError = null;
        try {
          const updatePayload: Record<string, any> = {
            approval_status: profile?.approval_status === 'approved' ? 'approved' : 'pending',
            full_name: profile?.full_name || businessName,
            business_name: businessName,
            website: website,
            channels: channels,
            traffic: traffic,
            onboarding_completed: true,
          };
          if (isBrand && !profile?.avatar_url && resolvedBrandAvatar) {
            updatePayload.avatar_url = resolvedBrandAvatar;
          }
          const { error } = await supabase
            .from('profiles')
            .update(updatePayload as any)
            .eq('id', profile?.id);
          if (error) {
            saveError = error;
          }
        } catch (err) {
          saveError = err;
        }

        if (saveError) {
          console.warn("Profiles custom columns are missing, falling back to profile status update.", saveError);
          // Fallback: update only columns we are sure exist
          const { error: fallbackErr } = await supabase
            .from('profiles')
            .update({
              approval_status: profile?.approval_status === 'approved' ? 'approved' : 'pending',
              full_name: profile?.full_name || businessName,
            } as any)
            .eq('id', profile?.id);
          if (fallbackErr) throw fallbackErr;
        }

        // Also save detailed onboarding in user metadata for safety
        const { error: metaErr } = await supabase.auth.updateUser({
          data: {
            business_name: businessName,
            website: website,
            channels: channels,
            traffic: traffic,
            onboarding_completed: true
          }
        });
        if (metaErr) throw metaErr;

        toast.success('Application submitted successfully!');
        setSubmitted(true);
        onOnboardingComplete();
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };



  if (submitted || profile?.approval_status === 'pending') {
    return (
      <div className="min-h-screen bg-[#FAFAFA] text-[#181818] flex flex-col justify-center items-center p-6 font-sans">
        <div className="bg-white rounded-[9px] rm-hero-shadow p-8 max-w-md w-full space-y-6">
          <div className="h-16 w-16 bg-amber-50 rounded-full flex items-center justify-center text-amber-500 mx-auto border border-amber-200">
            <AlertCircle className="h-8 w-8 animate-pulse" />
          </div>

          <div className="space-y-2 text-center">
            <h1 className="text-[22px] font-extrabold text-[#020202] leading-tight">
              Application Pending Review
            </h1>
            <p className="text-sm text-[#3F3F3F] leading-relaxed">
              Your account is pending. Please allow 24-48 hours for our team to review the application.
            </p>
          </div>

          <div className="border border-[#A2A2A2]/25 bg-[#FAFAFA] rounded-[8px] p-4 space-y-2.5 text-xs font-medium text-[#3F3F3F]">
            <div className="flex justify-between items-center py-1.5 border-b border-slate-200/70">
              <span>{isBrand ? 'Brand Name' : 'Business Name'}</span>
              <span className="text-[#020202] font-semibold">{profile?.business_name || businessName || 'Reward Partner'}</span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-slate-200/70">
              <span>Website URL</span>
              <span className="text-[#0052FF] underline truncate max-w-[200px]">{profile?.website || website || 'Check Submitted Details'}</span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-slate-200/70">
              <span>{isBrand ? 'Industry Category' : 'Marketing Channels'}</span>
              <span className="text-[#020202] font-semibold">{profile?.channels || channels || 'Retail'}</span>
            </div>
            <div className="flex justify-between items-center py-1.5">
              <span>{isBrand ? 'Est. Monthly Budget' : 'Monthly Traffic'}</span>
              <span className="text-[#020202] font-semibold">{profile?.traffic || traffic || '$5,000'}</span>
            </div>
          </div>

          <div className="space-y-3 pt-1 text-center">
            <p className="text-xs text-[#3F3F3F]">
              You will receive full portal dashboard access once your {isBrand ? 'brand' : 'profile'} is approved.
            </p>
            <button
              onClick={signOut}
              className="w-full rm-btn-outline h-11 text-sm gap-2"
            >
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#181818] flex flex-col justify-center items-center p-6 font-sans">
      <div className="bg-white rounded-[9px] rm-hero-shadow p-8 max-w-lg w-full space-y-6 text-left">
        <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
          <div className="h-11 w-11 bg-[#0052FF]/[0.08] rounded-[10px] flex items-center justify-center text-[#0052FF] shrink-0">
            <ClipboardList className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-[#020202] leading-tight">
              {profile?.approval_status === 'approved' ? 'Complete Your Account Setup' : isBrand ? 'Brand Onboarding' : 'Publisher Onboarding'}
            </h1>
            <p className="text-xs text-[#3F3F3F] mt-0.5">
              {profile?.approval_status === 'approved' 
                ? 'Your application is approved! Please complete these final setup details to access your dashboard.' 
                : isBrand ? 'Provide brand details to apply for advertiser network membership.' : 'Provide details to apply for active network membership.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm text-[#3F3F3F]">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#3F3F3F]">
              {isBrand ? 'Company or Brand Name' : 'Business or Brand Name'} <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder={isBrand ? "e.g. Mattel Shop" : "e.g. Student Wow Deals"}
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 px-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
              required
            />
            {!isBrand && (
              <p className="text-[11px] text-[#3F3F3F]/80 pl-2">
                Required — used as your affiliate ref on tracking links.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#3F3F3F] flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-[#0052FF]" /> {isBrand ? 'Website or Online Store URL' : 'Website or Social Media URL'}
            </label>
            <input
              type="url"
              placeholder={isBrand ? "https://shop.mattel.com" : "https://www.yourdomain.com.au"}
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 px-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#3F3F3F] flex items-center gap-1.5">
                <Radio className="h-3.5 w-3.5 text-[#0052FF]" /> {isBrand ? 'Primary Industry Category' : 'Primary Marketing Channel'}
              </label>
              {isBrand ? (
                <select
                  value={channels}
                  onChange={(e) => setChannels(e.target.value)}
                  className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 px-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all cursor-pointer"
                >
                  <option>Retail &amp; E-commerce</option>
                  <option>Finance &amp; Insurance</option>
                  <option>Travel &amp; Tourism</option>
                  <option>Health &amp; Beauty</option>
                  <option>Technology &amp; Services</option>
                </select>
              ) : (
                <select
                  value={channels}
                  onChange={(e) => setChannels(e.target.value)}
                  className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 px-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all cursor-pointer"
                >
                  <option>Social Media</option>
                  <option>Content Blog</option>
                  <option>Email Marketing</option>
                  <option>Cashback &amp; Loyalty</option>
                  <option>Coupon &amp; Deals Site</option>
                </select>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#3F3F3F] flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5 text-[#0052FF]" /> {isBrand ? 'Est. Monthly Ad Budget' : 'Est. Monthly Traffic'}
              </label>
              {isBrand ? (
                <select
                  value={traffic}
                  onChange={(e) => setTraffic(e.target.value)}
                  className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 px-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all cursor-pointer"
                >
                  <option>Under $5,000</option>
                  <option>$5,000 - $25,000</option>
                  <option>$25,000 - $100,000</option>
                  <option>Over $100,000</option>
                </select>
              ) : (
                <select
                  value={traffic}
                  onChange={(e) => setTraffic(e.target.value)}
                  className="w-full bg-[#FAFAFA] border border-[#A2A2A2]/35 rounded-full h-11 px-4 text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all cursor-pointer"
                >
                  <option>Under 10,000 views</option>
                  <option>10,000 - 50,000 views</option>
                  <option>50,000 - 100,000 views</option>
                  <option>Over 100,000 views</option>
                </select>
              )}
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full rm-btn-primary h-12 text-[15px] disabled:opacity-50 gap-2"
            >
              {loading ? (
                <div className="h-5 w-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
              ) : (
                <>
                  <FileCheck className="h-4 w-4" />
                  <span>Apply Now</span>
                </>
              )}
            </button>
          </div>
        </form>

        <div className="border-t border-slate-100 pt-4 flex justify-between items-center text-xs font-medium text-[#3F3F3F]">
          <span>{isBrand ? 'Company Details Secure' : 'ABN Required for Payouts'}</span>
          <button 
            onClick={signOut}
            className="text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
          >
            Cancel &amp; Logout
          </button>
        </div>
      </div>
    </div>
  );
}
