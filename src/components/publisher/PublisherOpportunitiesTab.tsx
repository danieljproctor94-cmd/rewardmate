import { useEffect, useState } from 'react';
import type { AffiliateLink, Campaign, ProgramApplication } from '../../lib/mockDatabase';
import { buildTrackingUrl, getCouponCodes } from '../../lib/networkApi';
import type { CouponCode } from '../../lib/networkApi';
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Sparkles,
  Tag,
  ArrowRight,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';

interface PublisherOpportunitiesTabProps {
  publisherId: string;
  campaigns: Campaign[];
  myLinks: AffiliateLink[];
  applications: ProgramApplication[];
  onGenerateLink: (campaignId: string) => Promise<AffiliateLink | null>;
  onApplyCampaign: (campaignId: string) => Promise<void>;
}

export function PublisherOpportunitiesTab({
  publisherId,
  campaigns,
  myLinks,
  applications,
  onGenerateLink,
  onApplyCampaign,
}: PublisherOpportunitiesTabProps) {
  const [coupons, setCoupons] = useState<CouponCode[]>([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [deepUrl, setDeepUrl] = useState('');
  const [sub1, setSub1] = useState('');
  const [sub2, setSub2] = useState('');
  const [generatedUrl, setGeneratedUrl] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCouponId, setCopiedCouponId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const approvedCampaignIds = new Set<string>([
    ...myLinks.map((l) => l.campaign_id),
    ...applications.filter((a) => a.status === 'approved').map((a) => a.campaign_id),
  ]);

  const approvedCampaigns = campaigns.filter((c) => approvedCampaignIds.has(c.id));
  const unjoinedOpportunities = campaigns.filter(
    (c) =>
      c.status === 'active' &&
      !approvedCampaignIds.has(c.id) &&
      !applications.some((a) => a.campaign_id === c.id)
  );

  useEffect(() => {
    if (!selectedCampaignId && approvedCampaigns.length > 0) {
      setSelectedCampaignId(approvedCampaigns[0].id);
    }
  }, [approvedCampaigns, selectedCampaignId]);

  useEffect(() => {
    const loadCoupons = async () => {
      try {
        const list = await getCouponCodes('publisher', publisherId);
        setCoupons(list);
      } catch (err) {
        console.error('Failed to load promo codes:', err);
      }
    };
    loadCoupons();
  }, [publisherId]);

  const handleBuildDeepLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCampaignId) {
      toast.error('Select an approved campaign first.');
      return;
    }

    setGenerating(true);
    try {
      let link = myLinks.find((l) => l.campaign_id === selectedCampaignId) || null;
      if (!link) {
        link = await onGenerateLink(selectedCampaignId);
      }
      if (!link) return;

      const built = buildTrackingUrl(link.code, {
        sub1: sub1.trim() || undefined,
        sub2: sub2.trim() || undefined,
        deepUrl: deepUrl.trim() || undefined,
      });
      setGeneratedUrl(built);
      toast.success('Tracked deep link generated!');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to generate tracking link.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300 font-sans">
      {/* 1. Deep Link & SubID Builder */}
      <div className="bg-white rounded-[9px] rm-card-shadow p-6 sm:p-8 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-[#020202] flex items-center gap-2">
              <Link2 className="h-5 w-5 text-[#0052FF]" />
              <span>Deep Link &amp; SubID Tracking Builder</span>
            </h3>
            <p className="text-xs text-[#3F3F3F] mt-1">
              Link directly to any product page on a partner store and attach SubID tags to track
              channel performance.
            </p>
          </div>
        </div>

        {approvedCampaigns.length === 0 ? (
          <div className="bg-[#FAFAFA] border border-[#A2A2A2]/25 rounded-[8px] p-5 text-xs text-[#3F3F3F]">
            You do not have any approved brand campaigns yet. Apply to an opportunity below or in
            the Advertisers tab to unlock deep linking.
          </div>
        ) : (
          <form onSubmit={handleBuildDeepLink} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#3F3F3F]">Approved Campaign *</label>
                <select
                  value={selectedCampaignId}
                  onChange={(e) => setSelectedCampaignId(e.target.value)}
                  className="w-full h-11 px-4 rounded-full border border-[#A2A2A2]/35 bg-[#FAFAFA] text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white"
                >
                  {approvedCampaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (
                      {c.payout_type === 'revshare'
                        ? `${c.payout_amount}%`
                        : `$${Number(c.payout_amount).toFixed(2)} ${c.payout_type.toUpperCase()}`}
                      )
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#3F3F3F]">
                  Custom Product / Destination URL (Optional)
                </label>
                <input
                  type="url"
                  value={deepUrl}
                  onChange={(e) => setDeepUrl(e.target.value)}
                  placeholder="https://brand-store.com.au/product/item"
                  className="w-full h-11 px-4 rounded-full border border-[#A2A2A2]/35 bg-[#FAFAFA] text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#3F3F3F]">SubID 1 (Channel / Placement)</label>
                <input
                  type="text"
                  value={sub1}
                  onChange={(e) => setSub1(e.target.value)}
                  placeholder="e.g. instagram_bio"
                  className="w-full h-11 px-4 rounded-full border border-[#A2A2A2]/35 bg-[#FAFAFA] text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#3F3F3F]">SubID 2 (Creative / Campaign)</label>
                <input
                  type="text"
                  value={sub2}
                  onChange={(e) => setSub2(e.target.value)}
                  placeholder="e.g. winter_reel_01"
                  className="w-full h-11 px-4 rounded-full border border-[#A2A2A2]/35 bg-[#FAFAFA] text-sm text-[#181818] focus:outline-none focus:border-[#0052FF] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={generating}
                className="rm-btn-primary h-11 px-6 text-sm gap-2 disabled:opacity-50"
              >
                <Zap className="h-4 w-4" />
                <span>{generating ? 'Building...' : 'Build Tracked Link'}</span>
              </button>
            </div>
          </form>
        )}

        {generatedUrl && (
          <div className="bg-[#0052FF]/[0.05] border border-[#0052FF]/25 rounded-[9px] p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <code className="text-xs font-mono font-semibold text-[#020202] break-all flex-1">
              {generatedUrl}
            </code>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(generatedUrl);
                  setCopiedUrl(true);
                  toast.success('Tracking URL copied!');
                  setTimeout(() => setCopiedUrl(false), 2000);
                }}
                className="rm-btn-primary h-9 px-4 text-xs gap-1.5"
              >
                {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedUrl ? 'Copied' : 'Copy URL'}</span>
              </button>
              <a
                href={generatedUrl}
                target="_blank"
                rel="noreferrer"
                className="rm-btn-outline h-9 px-3.5 text-xs gap-1"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Test</span>
              </a>
            </div>
          </div>
        )}
      </div>

      {/* 2. Promo & Coupon Codes */}
      <div className="bg-white rounded-[9px] rm-card-shadow p-6 sm:p-8 space-y-5">
        <div>
          <h3 className="text-lg font-bold text-[#020202] flex items-center gap-2">
            <Tag className="h-5 w-5 text-[#0052FF]" />
            <span>Affiliate Promo &amp; Coupon Codes</span>
          </h3>
          <p className="text-xs text-[#3F3F3F] mt-1">
            Exclusive codes assigned to you automatically attribute conversions—even without a link
            click.
          </p>
        </div>

        {coupons.length === 0 ? (
          <div className="bg-[#FAFAFA] border border-[#A2A2A2]/25 rounded-[8px] p-6 text-center text-xs text-[#3F3F3F]">
            No active promo codes assigned yet. Ask partner brands via Messages for an exclusive
            vanity code!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {coupons.map((cp) => (
              <div
                key={cp.id}
                className="border border-[#A2A2A2]/30 rounded-[9px] p-4 bg-[#FAFAFA] flex flex-col justify-between space-y-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-extrabold text-sm text-[#0052FF] bg-white border border-[#0052FF]/25 px-3 py-1 rounded-[6px]">
                      {cp.code}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${
                        cp.publisher_id
                          ? 'bg-[#10B981]/15 text-[#10B981]'
                          : 'bg-[#0052FF]/10 text-[#0052FF]'
                      }`}
                    >
                      {cp.publisher_id ? 'Exclusive to You' : 'Network Code'}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-[#020202] pt-1">
                    {cp.campaign?.name || 'Partner Campaign'}
                  </div>
                  <p className="text-xs text-[#3F3F3F]">
                    {cp.discount_description || 'Verified affiliate discount offer'}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between">
                  <span className="text-[11px] text-[#3F3F3F] font-medium">
                    Uses: <strong>{cp.uses_count}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(cp.code);
                      setCopiedCouponId(cp.id);
                      toast.success(`Copied promo code ${cp.code}!`);
                      setTimeout(() => setCopiedCouponId(null), 1800);
                    }}
                    className="text-xs font-semibold text-[#0052FF] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedCouponId === cp.id ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy Code
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Recommended Campaigns to Join */}
      <div className="bg-white rounded-[9px] rm-card-shadow p-6 sm:p-8 space-y-5">
        <div>
          <h3 className="text-lg font-bold text-[#020202] flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#0052FF]" />
            <span>High-Converting Opportunities</span>
          </h3>
          <p className="text-xs text-[#3F3F3F] mt-1">
            Active Australian partner programs you haven&apos;t joined yet.
          </p>
        </div>

        {unjoinedOpportunities.length === 0 ? (
          <div className="bg-[#FAFAFA] border border-[#A2A2A2]/25 rounded-[8px] p-6 text-center text-xs text-[#3F3F3F]">
            You have applied to all currently active campaigns!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {unjoinedOpportunities.map((camp) => (
              <div
                key={camp.id}
                className="border border-[#A2A2A2]/25 rounded-[9px] p-5 bg-white hover:border-[#0052FF]/45 transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#0052FF] bg-[#0052FF]/[0.08] px-2.5 py-0.5 rounded-full">
                      {camp.category || 'Offer'}
                    </span>
                    <span className="text-xs font-extrabold text-[#10B981]">
                      {camp.payout_type === 'revshare'
                        ? `${camp.payout_amount}% RevShare`
                        : `$${Number(camp.payout_amount).toFixed(2)} ${camp.payout_type.toUpperCase()}`}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-[#020202]">{camp.name}</h4>
                  <p className="text-xs text-[#3F3F3F] line-clamp-2 leading-relaxed">
                    {camp.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onApplyCampaign(camp.id)}
                  className="w-full rm-btn-primary h-9 text-xs gap-1.5"
                >
                  <span>Apply to Promote</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
