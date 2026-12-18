import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Globe,
  KeyRound,
  Mail,
  Play,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  firePostbackConversion,
  trackAffiliateClick,
} from '../../lib/networkApi';
import type {
  AdvertiserTrackingKey,
  BrandIntegrationStatus,
} from '../../lib/networkApi';
import type { AffiliateLink, Campaign } from '../../lib/mockDatabase';

interface BrandTrackingHealthPanelProps {
  brand: any;
  tracking?: AdvertiserTrackingKey;
  brandCampaigns: Campaign[];
  brandLinks: AffiliateLink[];
  liveClickCount: number;
  liveConversionCount: number;
  syncing: boolean;
  onSyncBrand: () => Promise<void>;
  onTestCompleted: () => Promise<void>;
  onEmailBrand: () => void;
}

export function getTrackingStatusBadgeMeta(status?: BrandIntegrationStatus) {
  switch (status) {
    case 'verified':
      return {
        label: 'Verified',
        fullLabel: 'Tracking Verified',
        pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dotClass: 'bg-emerald-500',
        Icon: CheckCircle2,
      };
    case 'partial':
      return {
        label: 'Clicks Only',
        fullLabel: 'Clicks Active · Pixel Pending',
        pillClass: 'bg-sky-50 text-sky-700 border-sky-200',
        dotClass: 'bg-sky-500',
        Icon: Activity,
      };
    case 'warning':
      return {
        label: 'Not Detected',
        fullLabel: 'Pixel Not Detected',
        pillClass: 'bg-amber-50 text-amber-700 border-amber-200',
        dotClass: 'bg-amber-500',
        Icon: AlertTriangle,
      };
    case 'missing':
      return {
        label: 'Issue',
        fullLabel: 'Action Needed',
        pillClass: 'bg-rose-50 text-rose-700 border-rose-200',
        dotClass: 'bg-rose-500',
        Icon: XCircle,
      };
    default:
      return {
        label: 'Not Checked',
        fullLabel: 'Not Checked Yet',
        pillClass: 'bg-slate-100 text-slate-600 border-slate-200',
        dotClass: 'bg-slate-400',
        Icon: Clock,
      };
  }
}

export function formatRelativeSyncTime(iso?: string | null): string {
  if (!iso) return 'Never synced';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function BrandTrackingHealthPanel({
  brand,
  tracking,
  brandCampaigns,
  brandLinks,
  liveClickCount,
  liveConversionCount,
  syncing,
  onSyncBrand,
  onTestCompleted,
  onEmailBrand,
}: BrandTrackingHealthPanelProps) {
  const [testingE2E, setTestingE2E] = useState(false);

  const status: BrandIntegrationStatus =
    tracking?.integration_status ||
    (liveConversionCount > 0
      ? 'verified'
      : liveClickCount > 0
      ? 'partial'
      : 'not_checked');

  const meta = getTrackingStatusBadgeMeta(status);
  const StatusIcon = meta.Icon;
  const details = tracking?.last_sync_details || {};
  const clickCount = Math.max(liveClickCount, Number(details.click_count || 0));
  const convCount = Math.max(liveConversionCount, Number(details.conversion_count || 0));

  const handleCopySecret = () => {
    if (!tracking?.postback_secret) return;
    navigator.clipboard?.writeText(tracking.postback_secret).catch(() => {});
    toast.success('Brand postback secret copied!');
  };

  const handleRunLiveE2ETest = async () => {
    if (!tracking?.postback_secret) {
      toast.error('Sync tracking first to provision this brand’s postback secret key.');
      return;
    }
    if (brandLinks.length === 0) {
      toast.error('This brand needs at least one affiliate tracking link before running a live test conversion.');
      return;
    }
    const ok = window.confirm(
      `Run a live tracking test (1 test click + 1 pending test conversion of $1.00 AUD) for ${brand.business_name || brand.full_name}? You can reject/void the test conversion afterwards.`
    );
    if (!ok) return;

    setTestingE2E(true);
    try {
      const link = brandLinks[0];
      const clickRes = await trackAffiliateClick(link.code, { sub1: 'admin_health_check' });
      if (!clickRes.ok || !clickRes.click_id) {
        throw new Error(clickRes.error || 'Click tracking test failed.');
      }
      const postbackRes = await firePostbackConversion({
        secret: tracking.postback_secret,
        clickId: clickRes.click_id,
        transactionId: `RM-CHECK-${Date.now()}`,
        saleAmount: 1.0,
        status: 'pending',
        currency: 'AUD',
        attributionMethod: 'click',
      });
      if (!postbackRes?.ok) {
        throw new Error(postbackRes?.error || 'Postback endpoint rejected test conversion.');
      }
      toast.success(
        `End-to-end tracking verified for ${brand.business_name || brand.full_name}! Click + Postback succeeded.`
      );
      await onTestCompleted();
      await onSyncBrand();
    } catch (err: any) {
      toast.error(err?.message || 'Live tracking test failed.');
    } finally {
      setTestingE2E(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4 space-y-4">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 ${meta.pillClass}`}>
            <StatusIcon className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-xs font-extrabold text-[#020202] uppercase tracking-wider">
                Tracking Integration &amp; Sync Status
              </h4>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${meta.pillClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                {meta.fullLabel}
              </span>
              {tracking?.platform_detected && (
                <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-600">
                  {tracking.platform_detected}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
              {tracking?.last_sync_summary ||
                'Click "Sync & Verify" to scan the brand’s live website for rm-pixel.js and audit click/postback telemetry.'}
            </p>
            <div className="text-[10px] text-slate-400 font-semibold mt-0.5">
              Last checked: {formatRelativeSyncTime(tracking?.last_sync_checked_at)}
              {tracking?.pixel_url_checked ? ` · Scanned ${tracking.pixel_url_checked}` : ''}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={syncing}
            onClick={onSyncBrand}
            className="h-8 px-3.5 rounded-full bg-[#0052FF] hover:bg-[#003ECC] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Checking...' : 'Sync & Verify'}
          </button>

          {brandLinks.length > 0 && tracking?.postback_secret && (
            <button
              type="button"
              disabled={testingE2E}
              onClick={handleRunLiveE2ETest}
              className="h-8 px-3 rounded-full bg-white border border-slate-200 hover:border-emerald-300 hover:text-emerald-700 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              title="Fires 1 real click + 1 pending $1 test postback to verify end-to-end tracking"
            >
              <Play className="h-3 w-3" />
              {testingE2E ? 'Testing...' : 'Test Postback'}
            </button>
          )}

          {status !== 'verified' && (
            <button
              type="button"
              onClick={onEmailBrand}
              className="h-8 px-3 rounded-full bg-white border border-slate-200 hover:border-[#0052FF]/40 text-slate-700 hover:text-[#0052FF] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Mail className="h-3 w-3" /> Email Brand
            </button>
          )}
        </div>
      </div>

      {/* 5-Point Live Diagnostic Checklist */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-[11px]">
        {/* 1. Storefront Reachable */}
        <div className="rounded-xl bg-white border border-slate-200/80 p-3 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Globe className="h-3 w-3" /> Storefront
            </span>
            {tracking?.site_reachable === true ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            ) : tracking?.site_reachable === false ? (
              <XCircle className="h-3.5 w-3.5 text-rose-500" />
            ) : (
              <Clock className="h-3.5 w-3.5 text-slate-300" />
            )}
          </div>
          <div className="font-bold text-slate-800 truncate">
            {tracking?.site_reachable === true
              ? `Online (${tracking.site_http_status || 200})`
              : tracking?.site_reachable === false
              ? details.fetch_error || 'Unreachable'
              : brand.website
              ? 'Ready to scan'
              : 'No URL set'}
          </div>
          <div className="text-[10px] text-slate-500 truncate">
            {tracking?.platform_detected || (brand.website || 'Add website URL')}
          </div>
        </div>

        {/* 2. Attribution Pixel */}
        <div className="rounded-xl bg-white border border-slate-200/80 p-3 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase text-slate-400">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3 w-3" /> Pixel Tag
            </span>
            {tracking?.pixel_detected ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            ) : tracking?.last_sync_checked_at ? (
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
            ) : (
              <Clock className="h-3.5 w-3.5 text-slate-300" />
            )}
          </div>
          <div className="font-bold text-slate-800">
            {tracking?.pixel_detected
              ? 'rm-pixel.js Found'
              : tracking?.last_sync_checked_at
              ? 'Not Detected'
              : 'Not Scanned'}
          </div>
          <div className="text-[10px] text-slate-500 truncate">
            {tracking?.pixel_detected
              ? 'First-party tag active'
              : 'Check storefront <head>'}
          </div>
        </div>

        {/* 3. Postback Secret Key */}
        <div className="rounded-xl bg-white border border-slate-200/80 p-3 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase text-slate-400">
            <span className="inline-flex items-center gap-1">
              <KeyRound className="h-3 w-3" /> API Secret
            </span>
            {tracking?.postback_secret ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Clock className="h-3.5 w-3.5 text-slate-300" />
            )}
          </div>
          <div className="font-bold text-slate-800 flex items-center justify-between gap-1">
            <span>{tracking?.postback_secret ? 'Provisioned' : 'Not Created'}</span>
            {tracking?.postback_secret && (
              <button
                type="button"
                onClick={handleCopySecret}
                className="text-[10px] text-[#0052FF] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                title="Copy brand postback secret"
              >
                <Copy className="h-2.5 w-2.5" /> Copy
              </button>
            )}
          </div>
          <div className="text-[10px] text-slate-500">
            {tracking?.cookie_window_days ? `${tracking.cookie_window_days}-day cookie window` : '30-day default'}
          </div>
        </div>

        {/* 4. Click Tracking */}
        <div className="rounded-xl bg-white border border-slate-200/80 p-3 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Activity className="h-3 w-3" /> Clicks
            </span>
            {clickCount > 0 ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Clock className="h-3.5 w-3.5 text-slate-300" />
            )}
          </div>
          <div className="font-bold text-slate-800">
            {clickCount} Click{clickCount === 1 ? '' : 's'}
          </div>
          <div className="text-[10px] text-slate-500 truncate">
            {details.last_click_at
              ? `Last: ${formatRelativeSyncTime(details.last_click_at)}`
              : `${brandCampaigns.filter((c) => c.status === 'active').length} active camp · ${brandLinks.length} links`}
          </div>
        </div>

        {/* 5. Conversions / Postbacks */}
        <div className="rounded-xl bg-white border border-slate-200/80 p-3 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase text-slate-400">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3" /> Postbacks
            </span>
            {convCount > 0 ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Clock className="h-3.5 w-3.5 text-slate-300" />
            )}
          </div>
          <div className="font-bold text-slate-800">
            {convCount} Sale{convCount === 1 ? '' : 's'}
          </div>
          <div className="text-[10px] text-slate-500 truncate">
            {details.last_conversion_at
              ? `Last: ${formatRelativeSyncTime(details.last_conversion_at)}`
              : 'Awaiting first postback'}
          </div>
        </div>
      </div>
    </div>
  );
}
