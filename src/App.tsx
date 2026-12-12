import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { isAppDomain } from './lib/domain';
import { useAuth } from './contexts/AuthContext';
import { trackAffiliateClick } from './lib/networkApi';
import { Toaster, toast } from 'sonner';

import Landing from './pages/public/Landing';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import AdvertiserRegister from './pages/AdvertiserRegister';
import About from './pages/public/About';
import Contact from './pages/public/Contact';
import Terms from './pages/public/Terms';
import Onboarding from './pages/Onboarding';
import BrandAffiliatePage from './pages/public/BrandAffiliatePage';

export default function App() {
  useEffect(() => {
    // 1. Enforce HTTPS protocol in production
    if (
      window.location.protocol === 'http:' &&
      !window.location.hostname.includes('localhost') &&
      !window.location.hostname.includes('127.0.0.1')
    ) {
      window.location.replace(window.location.href.replace('http:', 'https:'));
      return;
    }

    // 2. Clear legacy mock campaigns storage cache if version mismatches
    try {
      if (localStorage.getItem('rewardmate_cache_version') !== 'v4') {
        localStorage.removeItem('rewardmate_mock_campaigns');
        localStorage.removeItem('rewardmate_mock_clicks');
        localStorage.removeItem('rewardmate_mock_conversions');
        localStorage.removeItem('rewardmate_mock_affiliate_links');
        localStorage.setItem('rewardmate_cache_version', 'v4');
      }
    } catch (e) {
      console.warn('Storage cache migration error:', e);
    }
  }, []);

  const { isAuthenticated, loading, isImpersonating, stopImpersonating, profile } = useAuth();
  const isApp = isAppDomain();

  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen bg-[#FAFAFA] text-[#181818]">
        <div className="h-8 w-8 rounded-full border-4 border-[#0052FF]/20 border-t-[#0052FF] animate-spin"></div>
      </div>
    );
  }

  return (
    <>
      {isImpersonating && (
        <div className="bg-[#003ECC] border-b border-white/15 text-white py-2 px-4 shadow-md sticky top-0 z-50 flex items-center justify-between font-sans text-xs">
          <div className="flex items-center gap-2 mx-auto">
            <span className="h-2 w-2 rounded-full bg-[#38BDF8] animate-ping"></span>
            <span>Impersonating user: <strong>{profile?.full_name || profile?.email}</strong> ({profile?.user_type})</span>
            <button
              onClick={stopImpersonating}
              className="ml-4 bg-white hover:bg-[#FAFAFA] text-[#003ECC] font-semibold px-3.5 py-1 rounded-full transition-all cursor-pointer shadow-sm text-xs"
            >
              Exit Impersonation
            </button>
          </div>
        </div>
      )}
      <Toaster 
        position="top-center" 
        closeButton
        toastOptions={{
          style: {
            background: '#ffffff',
            color: '#181818',
            border: '1px solid rgba(162, 162, 162, 0.25)',
            borderRadius: '9px',
            boxShadow: '0 0 10px rgba(0, 0, 0, 0.14)',
            fontFamily: '"Poppins", sans-serif',
          },
          classNames: {
            toast: 'font-sans',
            success: '!border-emerald-200 bg-emerald-50/70 text-emerald-800',
            error: '!border-red-200 bg-red-50/70 text-red-800',
          }
        }}
      />

      <Routes>
        {/* Click Tracking Redirect handler */}
        <Route path="/click/:code" element={<ClickRedirect />} />
        <Route path="/r/:code" element={<ClickRedirect />} />

        {/* Public Marketing Routes */}
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/affiliate-programs/:brandSlug" element={<BrandAffiliatePage />} />

        {/* App Portal Routes */}
        <Route path="/login" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <Login />} />
        <Route path="/register" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <Login />} />
        <Route path="/register/advertiser" element={<AdvertiserRegister />} />
        <Route 
          path="/dashboard" 
          element={
            isAuthenticated ? (
              (profile?.user_type === 'publisher' || profile?.user_type === 'advertiser') && (!profile.onboarding_completed || !profile.business_name || !profile.website || profile.approval_status === 'pending') ? (
                <Onboarding onOnboardingComplete={() => {
                  window.location.reload();
                }} />
              ) : (
                <Dashboard />
              )
            ) : (
              <Navigate to="/login" replace />
            )
          } 
        />

        {/* Root Redirect handler based on domain */}
        <Route 
          path="/" 
          element={
            isApp ? (
              isAuthenticated ? <Navigate to="/dashboard" replace /> : <Login />
            ) : (
              <Landing />
            )
          } 
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

// ----------------------------------------------------
// CLICK TRACKING REDIRECT COMPONENT
// ----------------------------------------------------
function ClickRedirect() {
  const { code } = useParams<{ code: string }>();
  const [searchParams] = useSearchParams();
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('Verifying affiliate tracking link...');

  useEffect(() => {
    const performRedirect = async () => {
      if (!code) {
        setErrorMsg('Missing referral tracking code.');
        return;
      }
      try {
        const sub1 = searchParams.get('sub1');
        const sub2 = searchParams.get('sub2');
        const deepUrl = searchParams.get('url');

        const result = await trackAffiliateClick(code, {
          sub1,
          sub2,
          destinationUrl: deepUrl,
        });

        if (!result.ok || !result.redirect_url) {
          setErrorMsg(result.error || 'This affiliate link could not be verified or is inactive.');
          return;
        }

        // Persist first-party attribution cookie & localStorage backup for ITP resilience
        if (result.click_id) {
          const days = result.cookie_window_days || 30;
          const expires = new Date(Date.now() + days * 864e5).toUTCString();
          document.cookie = `rm_click_id=${encodeURIComponent(result.click_id)}; expires=${expires}; path=/; SameSite=Lax`;
          try {
            localStorage.setItem(
              'rm_click_attribution',
              JSON.stringify({ click_id: result.click_id, code, sub1, ts: Date.now() })
            );
          } catch {
            // ignore storage errors
          }
        }

        setStatusMsg(`Redirecting you to ${result.campaign_name || 'partner merchant'}...`);
        toast.success(`Referral tracked! Redirecting to ${result.campaign_name || 'merchant'}...`);
        setTimeout(() => {
          window.location.replace(result.redirect_url!);
        }, 450);
      } catch (err: any) {
        console.error('Click tracking error:', err);
        setErrorMsg(err?.message || 'Invalid tracking link token.');
      }
    };

    performRedirect();
  }, [code, searchParams]);

  return (
    <div className="flex flex-col justify-center items-center h-screen bg-[#FAFAFA] text-[#181818] font-sans p-6">
      <div className="bg-white rounded-[9px] rm-card-shadow p-8 sm:p-10 max-w-md w-full text-center">
        {errorMsg ? (
          <div className="space-y-3">
            <div className="text-red-600 font-bold text-lg">Link Unavailable</div>
            <p className="text-[#3F3F3F] text-sm">{errorMsg}</p>
            <a href="/" className="inline-flex rm-btn-primary px-6 py-2.5 text-sm mt-2">
              Return to Reward Mate
            </a>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="h-10 w-10 rounded-full border-4 border-[#0052FF]/20 border-t-[#0052FF] animate-spin mx-auto"></div>
            <div className="text-base font-bold text-[#0052FF]">{statusMsg}</div>
            <p className="text-[#3F3F3F] text-sm">You are being securely redirected to our partner store.</p>
          </div>
        )}
      </div>
    </div>
  );
}
