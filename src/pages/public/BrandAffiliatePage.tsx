import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useSEO } from '../../hooks/useSEO';
import { getAppUrl, slugify } from '../../lib/domain';
import { PublicHeader } from '../../components/PublicHeader';
import { PublicFooter } from '../../components/PublicFooter';
import {
  getAdvertisers,
  getCampaigns,
  getProgramApplications,
  createProgramApplication,
  getAffiliateLinks,
} from '../../lib/mockDatabase';
import type { Campaign, ProgramApplication, AffiliateLink } from '../../lib/mockDatabase';
import type { Profile } from '../../contexts/AuthContext';
import { toast } from 'sonner';
import {
  Globe,
  Calendar,
  MapPin,
  Layers,
  Lock,
  CheckCircle,
  Clock,
  XCircle,
  Copy,
  ExternalLink,
  ArrowRight,
  Shield,
  Zap,
  ArrowLeft,
  Briefcase,
  AlertCircle,
} from 'lucide-react';

export default function BrandAffiliatePage() {
  const { brandSlug } = useParams<{ brandSlug: string }>();
  const navigate = useNavigate();
  const { isAuthenticated, profile: currentUserProfile } = useAuth();

  const [brand, setBrand] = useState<Profile | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [applications, setApplications] = useState<ProgramApplication[]>([]);
  const [affiliateLinks, setAffiliateLinks] = useState<AffiliateLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  useEffect(() => {
    const fetchBrandData = async () => {
      try {
        setLoading(true);
        const advertisers = await getAdvertisers();
        const matchedBrand = advertisers.find(
          (a) => slugify(a.business_name || a.full_name) === brandSlug
        );

        if (!matchedBrand) {
          setBrand(null);
          setLoading(false);
          return;
        }

        setBrand(matchedBrand);

        const allCampaigns = await getCampaigns();
        const brandCamps = allCampaigns.filter(
          (c) => c.advertiser_id === matchedBrand.id && c.status === 'active'
        );
        setCampaigns(brandCamps);

        if (isAuthenticated && currentUserProfile?.user_type === 'publisher') {
          const publisherApps = await getProgramApplications('publisher', currentUserProfile.id);
          setApplications(
            publisherApps.filter((app) => brandCamps.some((c) => c.id === app.campaign_id))
          );

          const publisherLinks = await getAffiliateLinks(currentUserProfile.id);
          setAffiliateLinks(publisherLinks);
        }
      } catch (err) {
        console.error('Error fetching brand affiliate page data:', err);
        toast.error('Failed to load affiliate program details.');
      } finally {
        setLoading(false);
      }
    };

    fetchBrandData();
  }, [brandSlug, isAuthenticated, currentUserProfile]);

  const handleApply = async (campaignId: string) => {
    if (!isAuthenticated) {
      toast.error('Please sign in or register to join this program.');
      navigate(`/login?redirect=${window.location.pathname}`);
      return;
    }

    if (currentUserProfile?.user_type !== 'publisher') {
      toast.error('Only Affiliate Partners can apply to promote offers.');
      return;
    }

    try {
      setActionLoading(campaignId);
      await createProgramApplication(currentUserProfile.id, campaignId);
      toast.success('Successfully applied to the program!');

      const publisherApps = await getProgramApplications('publisher', currentUserProfile.id);
      setApplications(
        publisherApps.filter((app) => campaigns.some((c) => c.id === app.campaign_id))
      );

      const publisherLinks = await getAffiliateLinks(currentUserProfile.id);
      setAffiliateLinks(publisherLinks);
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit application.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCopyLink = (code: string, linkId: string) => {
    const trackingUrl = `${window.location.origin}/click/${code}`;
    navigator.clipboard.writeText(trackingUrl);
    setCopiedLinkId(linkId);
    toast.success('Tracking URL copied to clipboard!');
    setTimeout(() => setCopiedLinkId(null), 2000);
  };

  const brandName = brand ? brand.business_name || brand.full_name : 'Brand';
  const brandLogo = brand?.avatar_url || '';

  const getCommissionDisplay = () => {
    if (campaigns.length === 0) return 'CPA / RevShare';

    const revshareCamp = campaigns.find((c) => c.payout_type === 'revshare');
    const cpaCamps = campaigns.filter((c) => c.payout_type === 'cpa');

    if (revshareCamp) {
      return `${Number(revshareCamp.payout_amount).toFixed(2)}%`;
    } else if (cpaCamps.length > 0) {
      const maxCpa = Math.max(...cpaCamps.map((c) => Number(c.payout_amount)));
      return `$${maxCpa.toFixed(2)}`;
    } else {
      const cpcCamp = campaigns.find((c) => c.payout_type === 'cpc');
      if (cpcCamp) {
        return `$${Number(cpcCamp.payout_amount).toFixed(2)}`;
      }
    }
    return 'CPA';
  };

  const brandCommission = getCommissionDisplay();
  const brandBio =
    brand?.about_us ||
    `${brandName} is a partner merchant on the Reward Mate performance marketing network.`;

  useSEO({
    title: `${brandName} Affiliate Program | Reward Mate Australia`,
    description: `Join the ${brandName} affiliate program. Promote ${brandName} products, earn up to ${brandCommission} commission on CPA referrals. View program terms and start earning today.`,
    noIndex: false,
    schema: brand
      ? {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: `${brandName} Affiliate Program`,
          description: brandBio,
          brand: {
            '@type': 'Brand',
            name: brandName,
            logo: brandLogo,
          },
          offers: {
            '@type': 'AggregateOffer',
            priceCurrency: 'AUD',
            lowPrice: campaigns.length > 0 ? Number(campaigns[0].payout_amount) : 8.0,
            price: campaigns.length > 0 ? Number(campaigns[0].payout_amount) : 8.0,
          },
        }
      : undefined,
  });

  const countryList = brand?.target_countries
    ? brand.target_countries.split(',').map((c) => c.trim())
    : ['AU'];

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#181818] font-sans selection:bg-[#0052FF]/15 overflow-x-hidden flex flex-col">
      <PublicHeader activePath="brand" />

      {loading ? (
        <div className="flex-1 py-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 space-y-6 animate-pulse">
          <div className="rounded-[9px] bg-white rm-hero-shadow p-8 flex flex-col md:flex-row gap-8">
            <div className="h-28 w-28 rounded-[9px] bg-slate-200 shrink-0" />
            <div className="space-y-3 flex-1">
              <div className="h-5 w-36 bg-slate-200 rounded-full" />
              <div className="h-9 w-64 bg-slate-200 rounded" />
              <div className="h-4 w-48 bg-slate-200 rounded" />
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 h-64 rounded-[9px] bg-white rm-card-shadow" />
            <div className="lg:col-span-4 h-64 rounded-[9px] bg-white rm-card-shadow" />
          </div>
        </div>
      ) : !brand ? (
        <div className="flex-1 flex flex-col justify-center items-center py-20 px-4">
          <div className="rounded-[9px] bg-white rm-hero-shadow p-10 text-center max-w-md w-full space-y-5">
            <AlertCircle className="h-14 w-14 text-rose-500 mx-auto" />
            <h1 className="text-[24px] font-bold text-[#020202]">Affiliate Program Not Found</h1>
            <p className="text-sm text-[#3F3F3F]">
              We couldn&apos;t locate an active advertiser profile matching{' '}
              <span className="text-[#0052FF] font-semibold font-mono">&ldquo;{brandSlug}&rdquo;</span>.
            </p>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="rm-btn-primary h-11 px-6 text-sm gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Reward Mate</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col pb-16">
          {/* Brand Hero Card (SWD elevated white card style) */}
          <section className="pt-9">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="rounded-[9px] bg-white rm-hero-shadow p-6 sm:p-10 flex flex-col md:flex-row items-center md:items-start gap-8 text-center md:text-left">
                {/* Brand Logo Tile */}
                <div className="shrink-0">
                  {brand.avatar_url ? (
                    <img
                      src={brand.avatar_url}
                      className="h-28 w-28 rounded-[9px] object-contain border border-[#A2A2A2]/25 bg-white rm-card-shadow p-2"
                      alt={`${brandName} Logo`}
                    />
                  ) : (
                    <div className="h-28 w-28 rounded-[9px] bg-[#0052FF] text-white flex items-center justify-center font-extrabold text-4xl rm-card-shadow">
                      {brandName.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>

                {/* Details */}
                <div className="space-y-3.5 flex-1">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0052FF]/20 bg-[#0052FF]/[0.06] text-[#0052FF] text-xs font-semibold px-3 py-1 mb-2.5">
                      Affiliate Program Partner
                    </span>
                    <h1 className="text-[28px] sm:text-[38px] font-extrabold tracking-tight text-[#020202] leading-tight">
                      {brandName}
                    </h1>
                  </div>

                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-y-2 gap-x-5 text-[#3F3F3F] text-sm font-medium">
                    {brand.website && (
                      <a
                        href={brand.website}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1.5 text-[#0052FF] hover:underline"
                      >
                        <Globe className="h-4 w-4" />
                        <span>Visit Website</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {brand.year_founded && (
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-[#0052FF]" />
                        <span>Founded {brand.year_founded}</span>
                      </div>
                    )}
                    {brand.channels && (
                      <div className="flex items-center gap-1.5">
                        <Layers className="h-4 w-4 text-[#0052FF]" />
                        <span>{brand.channels}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-1">
                    {countryList.map((code) => (
                      <span
                        key={code}
                        className="rounded-[8px] border border-[#A2A2A2]/25 bg-[#FAFAFA] text-[#020202] text-xs font-medium px-2.5 py-1 inline-flex items-center gap-1"
                      >
                        <MapPin className="h-3.5 w-3.5 text-[#10B981]" />
                        {code === 'AU'
                          ? 'Australia'
                          : code === 'US'
                          ? 'USA'
                          : code === 'GB'
                          ? 'UK'
                          : code === 'NZ'
                          ? 'New Zealand'
                          : code === 'CA'
                          ? 'Canada'
                          : code}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Quick Commission Box */}
                <div className="rounded-[9px] bg-[#0052FF] rm-banner-pattern text-white p-6 text-center w-full md:w-60 shrink-0 rm-card-shadow">
                  <div className="text-xs font-medium text-white/85 mb-1">Standard Commission</div>
                  <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                    {brandCommission}
                  </div>
                  <div className="text-xs text-white/80 mt-1">CPA (Cost per Acquisition)</div>
                  <div className="border-t border-white/20 mt-4 pt-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#38BDF8]">
                    <Zap className="h-3.5 w-3.5 fill-current" />
                    <span>Real-time Tracking Ready</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Main Grid */}
          <main className="pt-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Content */}
            <div className="lg:col-span-8 space-y-6">
              {/* About Bio */}
              <section className="rounded-[9px] bg-white rm-card-shadow p-6 sm:p-8 space-y-3">
                <h2 className="text-[22px] font-bold text-[#020202]">About {brandName}</h2>
                <p className="text-[15px] leading-[26px] text-[#3F3F3F] whitespace-pre-line">
                  {brandBio}
                </p>
              </section>

              {/* Offers */}
              <section className="space-y-4">
                <div>
                  <h2 className="text-[22px] font-bold text-[#020202]">Affiliate Program Offers</h2>
                  <p className="text-sm text-[#3F3F3F] mt-0.5">
                    Review active promotional offers available for this brand.
                  </p>
                </div>

                <div className="space-y-4">
                  {campaigns.length === 0 ? (
                    <div className="rounded-[9px] bg-white rm-card-shadow p-10 text-center space-y-2">
                      <Briefcase className="h-10 w-10 text-[#A2A2A2] mx-auto" />
                      <div className="text-sm font-semibold text-[#020202]">
                        No campaigns currently active.
                      </div>
                      <div className="text-xs text-[#3F3F3F]">
                        Check back later or register as an affiliate for updates.
                      </div>
                    </div>
                  ) : (
                    campaigns.map((camp) => {
                      const app = applications.find((a) => a.campaign_id === camp.id);
                      const link = affiliateLinks.find((l) => l.campaign_id === camp.id);
                      const isApproved = app?.status === 'approved' || !!link;
                      const isPending = app?.status === 'pending';
                      const isRejected = app?.status === 'rejected';

                      return (
                        <div
                          key={camp.id}
                          className="rounded-[9px] bg-white rm-card-shadow p-6 sm:p-7 space-y-5"
                        >
                          <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                            <div className="space-y-2 flex-1">
                              <div className="flex items-center flex-wrap gap-2">
                                <span className="rounded-full bg-[#0052FF]/[0.08] text-[#0052FF] text-xs font-semibold px-3 py-0.5">
                                  {camp.category || 'Campaign'}
                                </span>
                                <span className="rounded-full bg-[#10B981]/15 text-[#10B981] text-xs font-semibold px-3 py-0.5">
                                  Active
                                </span>
                              </div>
                              <h3 className="text-[18px] font-bold text-[#020202]">{camp.name}</h3>
                            </div>

                            <div className="text-left sm:text-right shrink-0">
                              <div className="text-xs font-medium text-[#3F3F3F]">Payout rate</div>
                              <div className="text-lg font-extrabold text-[#0052FF]">
                                {camp.payout_type === 'revshare'
                                  ? `${Number(camp.payout_amount).toFixed(2)}% per Sale`
                                  : camp.payout_type === 'cpc'
                                  ? `$${Number(camp.payout_amount).toFixed(2)} per Click`
                                  : `$${Number(camp.payout_amount).toFixed(2)} per Sale`}
                              </div>
                            </div>
                          </div>

                          <p className="text-sm text-[#3F3F3F] leading-relaxed">
                            {camp.description}
                          </p>

                          <div className="grid grid-cols-3 gap-4 bg-[#FAFAFA] border border-[#A2A2A2]/25 rounded-[8px] p-4">
                            <div>
                              <span className="text-xs text-[#3F3F3F] block">Payout Type</span>
                              <span className="text-sm font-bold text-[#020202] uppercase">
                                {camp.payout_type}
                              </span>
                            </div>
                            <div>
                              <span className="text-xs text-[#3F3F3F] block">ITP Support</span>
                              <span className="text-sm font-bold text-[#020202]">
                                {camp.itp_support || 'Yes'}
                              </span>
                            </div>
                            <div>
                              <span className="text-xs text-[#3F3F3F] block">Avg Payout Days</span>
                              <span className="text-sm font-bold text-[#020202]">
                                {camp.avg_payout_days || '30'} Days
                              </span>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-slate-100">
                            {(() => {
                              if (!isAuthenticated) {
                                return (
                                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                                    <span className="text-xs font-medium text-[#3F3F3F]">
                                      Log in to secure your dynamic tracking link.
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        navigate(`/login?redirect=${window.location.pathname}`)
                                      }
                                      className="w-full sm:w-auto rm-btn-primary h-10 px-6 text-sm gap-1.5"
                                    >
                                      <span>Login to Promote</span>
                                      <ArrowRight className="h-4 w-4" />
                                    </button>
                                  </div>
                                );
                              }

                              if (currentUserProfile?.user_type !== 'publisher') {
                                return (
                                  <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-[8px] text-amber-800 text-xs font-medium">
                                    <Lock className="h-4 w-4 shrink-0" />
                                    <span>
                                      You are logged in as an Advertiser. Log out and register a
                                      Publisher profile to join this campaign.
                                    </span>
                                  </div>
                                );
                              }

                              if (isApproved && link) {
                                return (
                                  <div className="space-y-2.5">
                                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#10B981]">
                                      <CheckCircle className="h-4 w-4" />
                                      <span>Affiliate Partnership Active</span>
                                    </div>
                                    <div className="flex flex-col sm:flex-row items-center gap-2 bg-[#FAFAFA] border border-[#A2A2A2]/30 rounded-full p-1.5 pl-4">
                                      <span className="font-mono text-xs font-semibold text-[#181818] select-all break-all flex-1 text-center sm:text-left">
                                        {window.location.origin}/click/{link.code}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleCopyLink(link.code, link.id)}
                                        className={`w-full sm:w-auto h-9 px-5 rounded-full font-medium text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                                          copiedLinkId === link.id
                                            ? 'bg-[#10B981] text-white'
                                            : 'bg-[#0052FF] hover:bg-[#003ECC] text-white'
                                        }`}
                                      >
                                        <Copy className="h-3.5 w-3.5" />
                                        <span>{copiedLinkId === link.id ? 'Copied' : 'Copy Link'}</span>
                                      </button>
                                    </div>
                                  </div>
                                );
                              }

                              if (isPending) {
                                return (
                                  <div className="flex items-center justify-between p-3 bg-amber-50 border border-amber-200 rounded-[8px]">
                                    <div className="flex items-center gap-2 text-amber-800 text-xs font-semibold">
                                      <Clock className="h-4 w-4 text-amber-500 animate-spin" />
                                      <span>Application Pending Advertiser Approval</span>
                                    </div>
                                    <span className="text-xs text-amber-700 font-semibold">
                                      Reviewing
                                    </span>
                                  </div>
                                );
                              }

                              if (isRejected) {
                                return (
                                  <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-[8px] text-rose-800 text-xs font-semibold">
                                    <XCircle className="h-4 w-4 shrink-0 text-rose-500" />
                                    <span>
                                      Your application to join this program has been declined by the
                                      advertiser.
                                    </span>
                                  </div>
                                );
                              }

                              return (
                                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                                  <span className="text-xs font-medium text-[#3F3F3F]">
                                    {brand.auto_approve
                                      ? 'Instant Approval Enabled. Get your link immediately.'
                                      : 'Requires advertiser approval. Average response time: 24h.'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleApply(camp.id)}
                                    disabled={actionLoading === camp.id}
                                    className="w-full sm:w-auto rm-btn-primary h-10 px-6 text-sm gap-1.5 disabled:opacity-50"
                                  >
                                    {actionLoading === camp.id ? (
                                      <div className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                                    ) : (
                                      <>
                                        <span>Apply to Promote</span>
                                        <ArrowRight className="h-4 w-4" />
                                      </>
                                    )}
                                  </button>
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>

              {brand.program_terms && (
                <section className="rounded-[9px] bg-white rm-card-shadow p-6 sm:p-8 space-y-3">
                  <h2 className="text-[20px] font-bold text-[#020202]">
                    Program Terms &amp; Guidelines
                  </h2>
                  <p className="text-sm text-[#3F3F3F] leading-relaxed whitespace-pre-line">
                    {brand.program_terms}
                  </p>
                </section>
              )}
            </div>

            {/* Right Sidebar */}
            <aside className="lg:col-span-4 lg:sticky lg:top-36 space-y-5">
              <div className="rounded-[9px] bg-white rm-card-shadow p-6 space-y-5">
                <h3 className="font-bold text-[#020202] text-base">Program Details</h3>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between items-center py-2 border-b border-slate-100">
                    <span className="text-[#3F3F3F]">Industry</span>
                    <span className="text-[#020202] font-semibold">
                      {brand.channels || 'General'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-100">
                    <span className="text-[#3F3F3F]">Target Region</span>
                    <span className="text-[#020202] font-semibold">
                      {brand.target_countries || 'AU'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-slate-100">
                    <span className="text-[#3F3F3F]">Auto-Approval</span>
                    <span className="text-[#020202] font-semibold">
                      {brand.auto_approve ? 'Yes' : 'Manual'}
                    </span>
                  </div>
                  {brand.website && (
                    <div className="flex justify-between items-center py-2 border-b border-slate-100">
                      <span className="text-[#3F3F3F]">Merchant Site</span>
                      <a
                        href={brand.website}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#0052FF] font-semibold hover:underline inline-flex items-center gap-1"
                      >
                        <span>Visit</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  )}
                </div>

                <div className="bg-[#FAFAFA] border border-[#A2A2A2]/25 rounded-[8px] p-4 flex items-start gap-3">
                  <Shield className="h-5 w-5 text-[#0052FF] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h4 className="text-sm font-bold text-[#020202]">Reward Mate Shield</h4>
                    <p className="text-xs text-[#3F3F3F] leading-relaxed">
                      All campaign wallets are pre-funded. Approved referral conversions are paid
                      directly to your balance ledger, risk-free.
                    </p>
                  </div>
                </div>
              </div>
            </aside>
          </main>

          {/* CTA Banner */}
          <section className="pt-11">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="rounded-[10px] bg-[#0052FF] rm-banner-pattern rm-card-shadow px-6 py-10 sm:px-12 text-white flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
                <div className="space-y-1.5 max-w-2xl">
                  <h2 className="text-[26px] sm:text-[28px] font-bold leading-snug text-white">
                    Grow your revenue in Australia
                  </h2>
                  <p className="text-[15px] text-white/90">
                    Apply to promote {brandName} and leading brands on Australia&apos;s independent
                    affiliate network.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <a
                    href={getAppUrl('/register')}
                    className="inline-flex items-center justify-center rounded-[30px] bg-white px-7 py-3 text-[15px] font-medium text-[#003ECC] shadow-sm hover:bg-[#FAFAFA] transition-colors"
                  >
                    Sign Up as Publisher
                  </a>
                  <a
                    href={getAppUrl('/login')}
                    className="inline-flex items-center justify-center rounded-[30px] border-2 border-white px-6 py-2.5 text-[15px] font-medium text-white hover:bg-white/15 transition-colors"
                  >
                    Partner Login
                  </a>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      <PublicFooter />
    </div>
  );
}
