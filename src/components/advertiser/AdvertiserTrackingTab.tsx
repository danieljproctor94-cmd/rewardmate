import { useEffect, useState } from 'react';
import type { AffiliateLink, Campaign } from '../../lib/mockDatabase';
import {
  getAdvertiserTrackingKey,
  rotateAdvertiserPostbackSecret,
  updateAdvertiserCookieWindow,
  updateAdvertiserDefaultCurrency,
  trackAffiliateClick,
  firePostbackConversion,
  getPublicTrackingOrigin,
  SUPPORTED_TRACKING_CURRENCIES,
} from '../../lib/networkApi';
import type { AdvertiserTrackingKey } from '../../lib/networkApi';
import {
  Code,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Play,
  RefreshCw,
  Check,
  Terminal,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';

interface AdvertiserTrackingTabProps {
  advertiserId: string;
  campaigns: Campaign[];
  affiliateLinks: AffiliateLink[];
  onConversionRecorded: () => Promise<void>;
}

export function AdvertiserTrackingTab({
  advertiserId,
  campaigns,
  affiliateLinks,
  onConversionRecorded,
}: AdvertiserTrackingTabProps) {
  const [trackingKey, setTrackingKey] = useState<AdvertiserTrackingKey | null>(null);
  const [loading, setLoading] = useState(true);
  const [showSecret, setShowSecret] = useState(false);
  const [cookieDays, setCookieDays] = useState(30);
  const [storeCurrency, setStoreCurrency] = useState('AUD');
  const [savingWindow, setSavingWindow] = useState(false);
  const [savingCurrency, setSavingCurrency] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [copiedBlock, setCopiedBlock] = useState<string | null>(null);
  const [installTab, setInstallTab] = useState<'custom' | 'shopify' | 'woocommerce' | 's2s'>('custom');

  // Live tester state
  const [testLinkCode, setTestLinkCode] = useState('');
  const [testOrderId, setTestOrderId] = useState(`TEST-${Math.floor(100000 + Math.random() * 900000)}`);
  const [testAmount, setTestAmount] = useState('250.00');
  const [testCurrency, setTestCurrency] = useState('AUD');
  const [testStatus, setTestStatus] = useState<'pending' | 'approved'>('pending');
  const [firingTest, setFiringTest] = useState(false);
  const [testOutput, setTestOutput] = useState<string | null>(null);

  const advertiserCampaignIds = new Set(campaigns.map((c) => c.id));
  const brandLinks = affiliateLinks.filter((l) => advertiserCampaignIds.has(l.campaign_id));

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const key = await getAdvertiserTrackingKey(advertiserId);
        setTrackingKey(key);
        if (key) {
          setCookieDays(key.cookie_window_days || 30);
          const curr = (key.default_currency || 'AUD').toUpperCase();
          setStoreCurrency(curr);
          setTestCurrency(curr);
        }
      } catch (err: any) {
        toast.error(err?.message || 'Failed to load tracking credentials.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [advertiserId]);

  useEffect(() => {
    if (!testLinkCode && brandLinks.length > 0) {
      setTestLinkCode(brandLinks[0].code);
    }
  }, [brandLinks, testLinkCode]);

  const origin = getPublicTrackingOrigin();
  const secretDisplay = trackingKey?.postback_secret || 'Loading...';
  const maskedSecret = trackingKey
    ? `${trackingKey.postback_secret.slice(0, 12)}••••••••••••${trackingKey.postback_secret.slice(-4)}`
    : '••••••••••••';

  const activeSecretPlaceholder = showSecret ? secretDisplay : 'YOUR_POSTBACK_SECRET';

  const rewardMateTagSnippet = `<script src="${origin}/rm-pixel.js" async></script>`;

  const postbackUrlTemplate = `${origin}/api/postback?secret=${activeSecretPlaceholder}&click_id={rm_click_id}&order_id={order_id}&amount={order_total}&currency=${storeCurrency}`;

  const customConversionSnippet = `<script>
  // Call on your Order Confirmation / Thank You page after payment succeeds
  window.addEventListener('load', function () {
    if (window.RewardMate) {
      window.RewardMate.trackConversion({
        secret: '${activeSecretPlaceholder}',
        orderId: 'ORDER_12345',          // Unique order ID or Stripe session_id
        amount: 240.00,                  // Order total
        currency: '${storeCurrency}',    // Non-AUD auto-converts to AUD
        coupon: ''                       // Optional promo code
      });
    }
  });
</script>`;

  const stripeLinkHelperSnippet = `// Optional for Stripe Payment Links (buy.stripe.com/...):
// Append ?client_reference_id=<rm_click_id> so Stripe saves the click ID on the paid checkout session
const clickId = window.RewardMate?.getClickId?.();
const checkoutUrl = clickId
  ? 'https://buy.stripe.com/YOUR_LINK?client_reference_id=' + encodeURIComponent(clickId)
  : 'https://buy.stripe.com/YOUR_LINK';`;

  const shopifyCheckoutSnippet = `<!-- Paste on your Shopify Order Status / Checkout Thank You script -->
<script>
  window.addEventListener('load', function () {
    if (window.RewardMate) {
      window.RewardMate.trackConversion({
        secret: '${activeSecretPlaceholder}',
        orderId: '{{ order.order_number }}',
        amount: {{ total_price | money_without_currency }},
        coupon: '{{ discount_applications[0].title }}',
        currency: '{{ currency | default: "${storeCurrency}" }}'
      });
    }
  });
</script>`;

  const wooCheckoutSnippet = `<?php
// Add to your WordPress child theme functions.php (or Code Snippets plugin)
add_action('woocommerce_thankyou', function ($order_id) {
  $order = wc_get_order($order_id);
  if (!$order) return;
  $coupons = $order->get_coupon_codes();
  $coupon  = !empty($coupons) ? esc_js($coupons[0]) : '';
  ?>
  <script>
    window.addEventListener('load', function () {
      if (window.RewardMate) {
        window.RewardMate.trackConversion({
          secret: '<?php echo esc_js("${activeSecretPlaceholder}"); ?>',
          orderId: '<?php echo esc_js($order->get_order_number()); ?>',
          amount: <?php echo floatval($order->get_total()); ?>,
          coupon: '<?php echo $coupon; ?>',
          currency: '<?php echo esc_js($order->get_currency() ?: "${storeCurrency}"); ?>'
        });
      }
    });
  </script>
  <?php
});`;

  const copyText = async (id: string, text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedBlock(id);
    toast.success(`${label} copied!`);
    setTimeout(() => setCopiedBlock(null), 1800);
  };

  const handleRotateSecret = async () => {
    if (!confirm('Rotating your postback secret will invalidate your previous key immediately. Continue?')) {
      return;
    }
    setRotating(true);
    try {
      const next = await rotateAdvertiserPostbackSecret(advertiserId);
      setTrackingKey(next);
      toast.success('New postback secret generated!');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to rotate secret key.');
    } finally {
      setRotating(false);
    }
  };

  const handleSaveWindow = async () => {
    setSavingWindow(true);
    try {
      await updateAdvertiserCookieWindow(advertiserId, cookieDays);
      toast.success(`Attribution cookie window updated to ${cookieDays} days!`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update attribution window.');
    } finally {
      setSavingWindow(false);
    }
  };

  const handleSaveCurrency = async (nextCurrency: string) => {
    setStoreCurrency(nextCurrency);
    setTestCurrency(nextCurrency);
    setSavingCurrency(true);
    try {
      await updateAdvertiserDefaultCurrency(advertiserId, nextCurrency);
      toast.success(
        nextCurrency === 'AUD'
          ? 'Store currency set to AUD.'
          : `Store currency set to ${nextCurrency} — sales will auto-convert to AUD at live FX rates.`
      );
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update store currency.');
    } finally {
      setSavingCurrency(false);
    }
  };

  const handleFireTestConversion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingKey?.postback_secret) {
      toast.error('Tracking secret not loaded.');
      return;
    }
    if (!testLinkCode) {
      toast.error('Select an affiliate link to test (approve at least one affiliate first).');
      return;
    }

    setFiringTest(true);
    setTestOutput(null);
    try {
      // Step 1: Fire real tracked click
      const clickRes = await trackAffiliateClick(testLinkCode, { sub1: 'integration_test' });
      if (!clickRes.ok || !clickRes.click_id) {
        throw new Error(clickRes.error || 'Click tracking test failed');
      }

      // Step 2: Fire real postback conversion referencing that click_id
      const postbackRes = await firePostbackConversion({
        secret: trackingKey.postback_secret,
        clickId: clickRes.click_id,
        transactionId: testOrderId.trim() || `TEST-${Date.now()}`,
        saleAmount: Number(testAmount) || 0,
        status: testStatus,
        currency: testCurrency,
        attributionMethod: 'click',
      });

      setTestOutput(JSON.stringify({ click: clickRes, postback: postbackRes }, null, 2));
      if (postbackRes?.ok) {
        toast.success(
          postbackRes.duplicate
            ? 'Duplicate order ID detected (idempotency verified!)'
            : `Live test conversion recorded! Payout: $${Number(postbackRes.payout).toFixed(2)} AUD`
        );
        setTestOrderId(`TEST-${Math.floor(100000 + Math.random() * 900000)}`);
        await onConversionRecorded();
      } else {
        toast.error(postbackRes?.error || 'Postback returned an error.');
      }
    } catch (err: any) {
      setTestOutput(JSON.stringify({ ok: false, error: err?.message }, null, 2));
      toast.error(err?.message || 'Test conversion failed.');
    } finally {
      setFiringTest(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-[9px] rm-card-shadow p-10 text-center text-xs text-[#3F3F3F]">
        Loading tracking credentials...
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300 font-sans">
      <div>
        <h3 className="text-lg font-bold text-[#020202]">Tracking, Pixel &amp; S2S Postback API</h3>
        <p className="text-xs text-[#3F3F3F]">
          Connect your storefront (Shopify, WooCommerce, or custom checkout) to track real-time
          clicks and sales.
        </p>
      </div>

      {/* 1. API Secret & Cookie Window */}
      <div className="bg-white rounded-[9px] rm-card-shadow p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-[#020202] flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#0052FF]" />
              <span>Advertiser Postback Secret Key</span>
            </h4>
            <p className="text-xs text-[#3F3F3F]">
              Authenticate server-to-server postbacks and checkout conversion tags. Keep this secret
              private.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRotateSecret}
            disabled={rotating}
            className="rm-btn-outline h-9 px-4 text-xs gap-1.5 shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${rotating ? 'animate-spin' : ''}`} />
            <span>Rotate Secret</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 bg-[#FAFAFA] border border-[#A2A2A2]/30 rounded-[9px] p-3">
          <code className="text-xs font-mono font-semibold text-[#020202] flex-1 break-all px-2 py-1">
            {showSecret ? secretDisplay : maskedSecret}
          </code>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowSecret((p) => !p)}
              className="h-8 px-3 rounded-full border border-[#A2A2A2]/35 bg-white text-xs font-medium text-[#181818] hover:border-[#0052FF] inline-flex items-center gap-1 cursor-pointer"
            >
              {showSecret ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{showSecret ? 'Hide' : 'Reveal'}</span>
            </button>
            <button
              type="button"
              onClick={() => copyText('secret', secretDisplay, 'Postback secret')}
              className="rm-btn-primary h-8 px-3.5 text-xs gap-1"
            >
              {copiedBlock === 'secret' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>Copy</span>
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAFAFA] border border-slate-100 rounded-xl p-3.5">
            <div className="flex items-center gap-2 text-xs text-[#3F3F3F]">
              <ShieldCheck className="h-4 w-4 text-[#10B981] shrink-0" />
              <span>Attribution Cookie Window (Days):</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={365}
                value={cookieDays}
                onChange={(e) => setCookieDays(Number(e.target.value))}
                className="w-20 h-9 px-3 rounded-full border border-[#A2A2A2]/35 bg-white text-xs font-semibold text-[#020202] text-center focus:outline-none focus:border-[#0052FF]"
              />
              <button
                type="button"
                onClick={handleSaveWindow}
                disabled={savingWindow}
                className="rm-btn-primary h-9 px-4 text-xs disabled:opacity-50"
              >
                {savingWindow ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAFAFA] border border-slate-100 rounded-xl p-3.5">
            <div>
              <div className="text-xs font-semibold text-[#020202]">Store Currency</div>
              <div className="text-[10px] text-slate-500">
                Non-AUD orders auto-convert to AUD at live FX rates.
              </div>
            </div>
            <select
              value={storeCurrency}
              disabled={savingCurrency}
              onChange={(e) => handleSaveCurrency(e.target.value)}
              className="h-9 px-3.5 rounded-full border border-[#A2A2A2]/35 bg-white text-xs font-bold text-[#020202] focus:outline-none focus:border-[#0052FF] cursor-pointer disabled:opacity-50"
            >
              {SUPPORTED_TRACKING_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 2. STEP 1 — REWARD MATE WEBSITE TAG (<head>) */}
      <div className="bg-white rounded-[9px] rm-card-shadow border-l-4 border-[#0052FF] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-full bg-[#0052FF] text-white text-[10px] font-extrabold uppercase tracking-wider">
                Step 1
              </span>
              <h4 className="text-sm font-extrabold text-[#020202] flex items-center gap-1.5">
                <Code className="h-4 w-4 text-[#0052FF]" />
                <span>Reward Mate Website Tag (Required on All Pages)</span>
              </h4>
              {trackingKey?.pixel_detected && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-extrabold">
                  Detected on Site ✓
                </span>
              )}
            </div>
            <p className="text-xs text-[#3F3F3F]">
              Paste this tag once inside the <code className="font-mono text-[#0052FF]">&lt;head&gt;</code> of your website (works on React, WordPress, Shopify, WooCommerce, Webflow, Squarespace &amp; custom sites). It saves <code className="font-mono">rm_click_id</code> into a {cookieDays}-day first-party cookie.
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyText('rm_tag', rewardMateTagSnippet, 'Reward Mate Website Tag')}
            className="rm-btn-primary h-9 px-4 text-xs gap-1.5 shrink-0 self-start sm:self-center"
          >
            {copiedBlock === 'rm_tag' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedBlock === 'rm_tag' ? 'Copied Tag!' : 'Copy Website Tag'}</span>
          </button>
        </div>

        <pre className="bg-[#0b1020] text-[#38BDF8] text-xs font-mono p-4 rounded-[8px] overflow-x-auto select-all">
          {rewardMateTagSnippet}
        </pre>
      </div>

      {/* 3. STEP 2 — CONVERSION TRACKING BY PLATFORM */}
      <div className="bg-white rounded-[9px] rm-card-shadow p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-extrabold uppercase tracking-wider">
                Step 2
              </span>
              <h4 className="text-sm font-extrabold text-[#020202] flex items-center gap-1.5">
                <Terminal className="h-4 w-4 text-[#0052FF]" />
                <span>Conversion Tracking Code</span>
              </h4>
            </div>
            <p className="text-xs text-[#3F3F3F]">
              Choose your storefront or checkout platform below to record completed sales and attribute commissions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-full self-start">
            {(
              [
                { id: 'custom', label: 'Custom / Stripe / React' },
                { id: 'shopify', label: 'Shopify' },
                { id: 'woocommerce', label: 'WooCommerce' },
                { id: 's2s', label: 'S2S Postback API' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setInstallTab(t.id)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                  installTab === t.id
                    ? 'bg-[#0052FF] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {installTab === 'custom' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Thank-You / Order Confirmation Page Call
              </span>
              <button
                type="button"
                onClick={() => copyText('custom_conv', customConversionSnippet, 'Conversion snippet')}
                className="text-xs font-semibold text-[#0052FF] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedBlock === 'custom_conv' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>Copy Snippet</span>
              </button>
            </div>
            <pre className="bg-[#0b1020] text-slate-200 text-[11px] font-mono p-4 rounded-[8px] overflow-x-auto leading-relaxed">
              {customConversionSnippet}
            </pre>

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  Using Stripe Payment Links? Pass <code className="font-mono text-[#0052FF]">client_reference_id</code>
                </span>
                <button
                  type="button"
                  onClick={() => copyText('stripe_ref', stripeLinkHelperSnippet, 'Stripe helper snippet')}
                  className="text-xs font-semibold text-[#0052FF] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedBlock === 'stripe_ref' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>Copy Helper</span>
                </button>
              </div>
              <pre className="bg-[#0b1020] text-emerald-300 text-[11px] font-mono p-4 rounded-[8px] overflow-x-auto leading-relaxed">
                {stripeLinkHelperSnippet}
              </pre>
            </div>
          </div>
        )}

        {installTab === 'shopify' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Shopify Order Confirmation / Checkout Script
              </span>
              <button
                type="button"
                onClick={() => copyText('shopify_conv', shopifyCheckoutSnippet, 'Shopify conversion snippet')}
                className="text-xs font-semibold text-[#0052FF] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedBlock === 'shopify_conv' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>Copy Snippet</span>
              </button>
            </div>
            <pre className="bg-[#0b1020] text-slate-200 text-[11px] font-mono p-4 rounded-[8px] overflow-x-auto leading-relaxed">
              {shopifyCheckoutSnippet}
            </pre>
          </div>
        )}

        {installTab === 'woocommerce' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                WooCommerce Thank-You Hook (<code className="font-mono">functions.php</code>)
              </span>
              <button
                type="button"
                onClick={() => copyText('woo_conv', wooCheckoutSnippet, 'WooCommerce snippet')}
                className="text-xs font-semibold text-[#0052FF] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedBlock === 'woo_conv' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>Copy PHP Snippet</span>
              </button>
            </div>
            <pre className="bg-[#0b1020] text-slate-200 text-[11px] font-mono p-4 rounded-[8px] overflow-x-auto leading-relaxed">
              {wooCheckoutSnippet}
            </pre>
          </div>
        )}

        {installTab === 's2s' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Server-to-Server (S2S) Postback URL (Zapier, Make, Stripe Webhook, Backend)
              </span>
              <button
                type="button"
                onClick={() => copyText('s2s', postbackUrlTemplate, 'S2S Postback URL')}
                className="text-xs font-semibold text-[#0052FF] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedBlock === 's2s' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>Copy URL</span>
              </button>
            </div>
            <p className="text-xs text-[#3F3F3F] leading-relaxed">
              Fire a <code className="font-mono text-[#0052FF]">GET</code> or{' '}
              <code className="font-mono text-[#0052FF]">POST</code> request from your server when an
              order is paid. Supports both <code className="font-mono">click_id</code> and clickless{' '}
              <code className="font-mono">coupon</code> attribution with automatic deduplication on{' '}
              <code className="font-mono">order_id</code> and live FX conversion into AUD.
            </p>
            <pre className="bg-[#0b1020] text-[#38BDF8] text-[11px] font-mono p-4 rounded-[8px] overflow-x-auto whitespace-pre-wrap break-all">
              {postbackUrlTemplate}
            </pre>
          </div>
        )}
      </div>

      {/* 3. Live End-to-End Conversion Simulator */}
      <div className="bg-white rounded-[9px] rm-card-shadow p-6 space-y-5">
        <div>
          <h4 className="text-sm font-bold text-[#020202] flex items-center gap-2">
            <Play className="h-4 w-4 text-[#10B981]" />
            <span>Live Tracking &amp; Postback Verifier</span>
          </h4>
          <p className="text-xs text-[#3F3F3F] mt-1">
            Simulate a full customer journey (affiliate click &rarr; merchant postback) against your
            live database to confirm tracking and commission math before launch.
          </p>
        </div>

        {brandLinks.length === 0 ? (
          <div className="bg-[#FAFAFA] border border-[#A2A2A2]/25 rounded-[8px] p-4 text-xs text-[#3F3F3F]">
            No affiliate tracking links exist for your campaigns yet. Approve an affiliate in the{' '}
            <strong>Affiliates</strong> tab so a tracking code is generated, then run a live test
            here.
          </div>
        ) : (
          <form onSubmit={handleFireTestConversion} className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
            <div className="md:col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-[#3F3F3F]">Affiliate Link Code</label>
              <select
                value={testLinkCode}
                onChange={(e) => setTestLinkCode(e.target.value)}
                className="w-full h-10 px-3.5 rounded-full border border-[#A2A2A2]/35 bg-[#FAFAFA] text-xs font-mono text-[#020202] focus:outline-none focus:border-[#0052FF]"
              >
                {brandLinks.map((l) => (
                  <option key={l.id} value={l.code}>
                    {l.code} ({l.campaign?.name || 'Campaign'})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#3F3F3F]">Order ID</label>
              <input
                type="text"
                value={testOrderId}
                onChange={(e) => setTestOrderId(e.target.value)}
                className="w-full h-10 px-3.5 rounded-full border border-[#A2A2A2]/35 bg-[#FAFAFA] text-xs font-mono text-[#020202] focus:outline-none focus:border-[#0052FF]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#3F3F3F]">Sale Amount</label>
              <input
                type="number"
                step="0.01"
                value={testAmount}
                onChange={(e) => setTestAmount(e.target.value)}
                className="w-full h-10 px-3.5 rounded-full border border-[#A2A2A2]/35 bg-[#FAFAFA] text-xs text-[#020202] focus:outline-none focus:border-[#0052FF]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#3F3F3F]">Currency</label>
              <select
                value={testCurrency}
                onChange={(e) => setTestCurrency(e.target.value)}
                className="w-full h-10 px-3 rounded-full border border-[#A2A2A2]/35 bg-[#FAFAFA] text-xs font-bold text-[#020202] focus:outline-none focus:border-[#0052FF] cursor-pointer"
              >
                {SUPPORTED_TRACKING_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={testStatus}
                onChange={(e) => setTestStatus(e.target.value as 'pending' | 'approved')}
                className="h-10 px-3 rounded-full border border-[#A2A2A2]/35 bg-[#FAFAFA] text-xs font-medium text-[#020202]"
              >
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
              </select>
              <button
                type="submit"
                disabled={firingTest}
                className="flex-1 rm-btn-primary h-10 px-4 text-xs gap-1.5 whitespace-nowrap disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{firingTest ? 'Firing...' : 'Run Test'}</span>
              </button>
            </div>
          </form>
        )}

        {testOutput && (
          <pre className="bg-[#0b1020] text-emerald-300 text-[11px] font-mono p-4 rounded-[8px] overflow-x-auto max-h-60">
            {testOutput}
          </pre>
        )}
      </div>
    </div>
  );
}
