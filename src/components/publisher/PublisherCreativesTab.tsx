import { useEffect, useState } from 'react';
import { getBrandCreatives } from '../../lib/mockDatabase';
import type { AffiliateLink, BrandCreative, Campaign, ProgramApplication } from '../../lib/mockDatabase';
import { buildTrackingUrl } from '../../lib/networkApi';
import { Code, Copy, Download, Image as ImageIcon, Search, Check } from 'lucide-react';
import { toast } from 'sonner';

interface PublisherCreativesTabProps {
  campaigns: Campaign[];
  myLinks: AffiliateLink[];
  applications: ProgramApplication[];
  onGenerateLink: (campaignId: string) => Promise<AffiliateLink | null>;
}

export function PublisherCreativesTab({
  campaigns,
  myLinks,
  applications,
  onGenerateLink,
}: PublisherCreativesTabProps) {
  const [creatives, setCreatives] = useState<BrandCreative[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sizeFilter, setSizeFilter] = useState('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const all = await getBrandCreatives();
        setCreatives(all);
      } catch (err) {
        console.error('Error loading creatives:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // Determine which advertiser IDs this publisher is approved for (or has links for)
  const approvedCampaignIds = new Set<string>([
    ...myLinks.map((l) => l.campaign_id),
    ...applications.filter((a) => a.status === 'approved').map((a) => a.campaign_id),
  ]);

  const approvedCampaigns = campaigns.filter((c) => approvedCampaignIds.has(c.id));
  const approvedAdvertiserIds = new Set(approvedCampaigns.map((c) => c.advertiser_id));

  // Show creatives from approved advertisers first; if none approved yet, show all active creatives with note
  const visibleCreatives = (
    approvedAdvertiserIds.size > 0
      ? creatives.filter((cr) => approvedAdvertiserIds.has(cr.advertiser_id))
      : creatives
  ).filter((cr) => {
    const matchesSearch =
      !search.trim() ||
      cr.title.toLowerCase().includes(search.toLowerCase()) ||
      cr.banner_size.toLowerCase().includes(search.toLowerCase());
    const matchesSize = sizeFilter === 'All' || cr.banner_size === sizeFilter;
    return matchesSearch && matchesSize;
  });

  const sizes = ['All', ...Array.from(new Set(creatives.map((c) => c.banner_size)))];

  const handleCopyEmbed = async (creative: BrandCreative) => {
    const matchingCamp =
      (creative.campaign_id
        ? approvedCampaigns.find((c) => c.id === creative.campaign_id)
        : null) || approvedCampaigns.find((c) => c.advertiser_id === creative.advertiser_id);
    if (!matchingCamp) {
      toast.error('Apply and get approved for this brand first to generate a tracked embed code.');
      return;
    }

    let link = myLinks.find((l) => l.campaign_id === matchingCamp.id) || null;
    if (!link) {
      link = await onGenerateLink(matchingCamp.id);
    }
    if (!link) return;

    const trackingUrl = buildTrackingUrl(link.code, { sub1: `banner_${creative.banner_size}` });
    const [w, h] = creative.banner_size.split('x');
    const html = `<a href="${trackingUrl}" target="_blank" rel="noopener sponsored"><img src="${creative.image_url}" alt="${creative.title}" ${
      w && h ? `width="${w}" height="${h}"` : ''
    } style="border:0;max-width:100%;height:auto;" /></a>`;

    await navigator.clipboard.writeText(html);
    setCopiedId(creative.id);
    toast.success('Tracked HTML banner embed code copied!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-[#020202]">Brand Creatives &amp; Banners</h3>
          <p className="text-xs text-[#3F3F3F]">
            Copy ready-to-paste tracked HTML banner embeds for your approved partner brands.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[#3F3F3F] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search creatives..."
              className="h-9 pl-8 pr-3 rounded-full border border-[#A2A2A2]/35 bg-white text-xs text-[#181818] focus:outline-none focus:border-[#0052FF]"
            />
          </div>
          <select
            value={sizeFilter}
            onChange={(e) => setSizeFilter(e.target.value)}
            className="h-9 px-3.5 rounded-full border border-[#A2A2A2]/35 bg-white text-xs font-medium text-[#181818] focus:outline-none focus:border-[#0052FF]"
          >
            {sizes.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'All Sizes' : s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-[9px] rm-card-shadow p-12 text-center text-xs text-[#3F3F3F]">
          Loading creatives library...
        </div>
      ) : visibleCreatives.length === 0 ? (
        <div className="bg-white rounded-[9px] rm-card-shadow p-12 text-center space-y-2.5">
          <ImageIcon className="h-10 w-10 text-[#A2A2A2] mx-auto" />
          <div className="text-sm font-bold text-[#020202]">No brand creatives available yet</div>
          <p className="text-xs text-[#3F3F3F] max-w-md mx-auto">
            {approvedAdvertiserIds.size === 0
              ? 'Apply and get approved for brand campaigns under Advertisers to unlock their promotional banners.'
              : 'Your approved brands have not uploaded banner creatives yet. You can still generate custom deep links in Opportunities.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {visibleCreatives.map((cr) => {
            const camp = campaigns.find((c) => c.advertiser_id === cr.advertiser_id);
            const isApproved = approvedAdvertiserIds.has(cr.advertiser_id);
            return (
              <div
                key={cr.id}
                className="bg-white rounded-[9px] rm-card-shadow overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="h-44 bg-[#FAFAFA] border-b border-slate-100 p-4 flex items-center justify-center overflow-hidden">
                    <img
                      src={cr.image_url}
                      alt={cr.title}
                      className="max-h-full max-w-full object-contain rounded-[6px]"
                    />
                  </div>
                  <div className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#020202] truncate">{cr.title}</span>
                      <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#0052FF]/[0.08] text-[#0052FF] shrink-0">
                        {cr.banner_size}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#3F3F3F] truncate">
                      {camp?.advertiser_name || camp?.name || 'Partner Brand'}
                    </div>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 border-t border-slate-100 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyEmbed(cr)}
                    disabled={!isApproved}
                    className="flex-1 rm-btn-primary h-9 px-3 text-xs gap-1.5 disabled:opacity-50"
                  >
                    {copiedId === cr.id ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied HTML</span>
                      </>
                    ) : (
                      <>
                        <Code className="h-3.5 w-3.5" />
                        <span>{isApproved ? 'Copy Tracked HTML' : 'Approval Required'}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(cr.image_url);
                      toast.success('Image URL copied!');
                    }}
                    title="Copy Image URL"
                    className="h-9 w-9 rounded-full border border-[#A2A2A2]/35 flex items-center justify-center text-[#3F3F3F] hover:text-[#0052FF] hover:border-[#0052FF] transition-colors cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <a
                    href={cr.image_url}
                    download={cr.title}
                    target="_blank"
                    rel="noreferrer"
                    title="Open / Download Asset"
                    className="h-9 w-9 rounded-full border border-[#A2A2A2]/35 flex items-center justify-center text-[#3F3F3F] hover:text-[#0052FF] hover:border-[#0052FF] transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
