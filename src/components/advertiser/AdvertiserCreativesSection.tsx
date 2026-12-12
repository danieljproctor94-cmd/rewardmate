import { useEffect, useState } from 'react';
import { addBrandCreative, deleteBrandCreative } from '../../lib/mockDatabase';
import type { BrandCreative, Campaign } from '../../lib/mockDatabase';
import { ExternalLink, Image as ImageIcon, Plus, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';

interface AdvertiserCreativesSectionProps {
  advertiserId: string;
  campaigns: Campaign[];
  creatives: BrandCreative[];
  selectedCampaignFilter: string;
  onSelectCampaignFilter: (campaignId: string) => void;
  onRefresh: () => Promise<void>;
}

const BANNER_SIZES = [
  { value: '728x90', label: 'Leaderboard (728x90)' },
  { value: '300x250', label: 'Medium Rectangle (300x250)' },
  { value: '160x600', label: 'Wide Skyscraper (160x600)' },
  { value: '1080x1080', label: 'Social Square (1080x1080)' },
  { value: '1200x628', label: 'Social Landscape (1200x628)' },
  { value: '970x250', label: 'Billboard (970x250)' },
];

export function AdvertiserCreativesSection({
  advertiserId,
  campaigns,
  creatives,
  selectedCampaignFilter,
  onSelectCampaignFilter,
  onRefresh,
}: AdvertiserCreativesSectionProps) {
  const [title, setTitle] = useState('');
  const [bannerSize, setBannerSize] = useState('728x90');
  const [assignCampaignId, setAssignCampaignId] = useState<string>(
    selectedCampaignFilter !== 'all' && selectedCampaignFilter !== 'global'
      ? selectedCampaignFilter
      : ''
  );
  const [imageUrl, setImageUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (selectedCampaignFilter !== 'all' && selectedCampaignFilter !== 'global') {
      setAssignCampaignId(selectedCampaignFilter);
    }
  }, [selectedCampaignFilter]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Creative banner image must be under 2MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const base64 = ev.target?.result as string;
      if (base64) {
        setImageUrl(base64);
        toast.success('Image attached! Click Add Creative to publish.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Please enter a creative name.');
      return;
    }
    if (!imageUrl.trim()) {
      toast.error('Please upload an image file or paste a banner URL.');
      return;
    }

    setSaving(true);
    try {
      await addBrandCreative({
        advertiser_id: advertiserId,
        campaign_id: assignCampaignId || null,
        title: title.trim(),
        image_url: imageUrl.trim(),
        banner_size: bannerSize,
      });
      toast.success('Creative added and available to approved affiliates!');
      setTitle('');
      setImageUrl('');
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add creative.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (creative: BrandCreative) => {
    if (!confirm(`Delete creative "${creative.title}"?`)) return;
    setDeletingId(creative.id);
    try {
      await deleteBrandCreative(creative.id);
      toast.success('Creative deleted.');
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete creative.');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredCreatives = creatives.filter((cr) => {
    if (selectedCampaignFilter === 'all') return true;
    if (selectedCampaignFilter === 'global') return !cr.campaign_id;
    return cr.campaign_id === selectedCampaignFilter || !cr.campaign_id;
  });

  const getCampaignLabel = (campaignId?: string | null) => {
    if (!campaignId) return 'All Campaigns';
    return campaigns.find((c) => c.id === campaignId)?.name || 'Campaign';
  };

  return (
    <div id="campaign-creatives-panel" className="bg-white border border-slate-100 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
      {/* Header + Campaign Filter Chips */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <ImageIcon className="h-4.5 w-4.5 text-[#0052FF]" />
            <span>Campaign Creatives &amp; Banners</span>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#0052FF]/10 text-[#0052FF]">
              {creatives.length}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload promotional banners and visual assets. Approved affiliates can copy 1-click tracked HTML embed codes directly from their dashboard.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectCampaignFilter('all')}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
              selectedCampaignFilter === 'all'
                ? 'bg-[#0052FF] text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All ({creatives.length})
          </button>
          {campaigns.map((camp) => {
            const count = creatives.filter((c) => c.campaign_id === camp.id || !c.campaign_id).length;
            return (
              <button
                key={camp.id}
                type="button"
                onClick={() => onSelectCampaignFilter(camp.id)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer max-w-[180px] truncate ${
                  selectedCampaignFilter === camp.id
                    ? 'bg-[#0052FF] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
                title={camp.name}
              >
                {camp.name} ({count})
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Upload / Add Form (Left 5 cols) */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-slate-50/70 border border-slate-200/70 rounded-2xl p-5 space-y-4 text-left"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Add New Creative
            </h4>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Creative Name
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. EOFY Sale Leaderboard 728x90"
              className="w-full bg-white border border-slate-200 rounded-xl h-10 px-3 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF]"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Assign to Campaign
              </label>
              <select
                value={assignCampaignId}
                onChange={(e) => setAssignCampaignId(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl h-10 px-3 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF]"
              >
                <option value="">All Campaigns (Global)</option>
                {campaigns.map((camp) => (
                  <option key={camp.id} value={camp.id}>
                    {camp.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Banner Size
              </label>
              <select
                value={bannerSize}
                onChange={(e) => setBannerSize(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl h-10 px-3 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF]"
              >
                {BANNER_SIZES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              Banner Image
            </label>
            <div className="flex items-center gap-2.5">
              <label className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold px-3.5 py-2 rounded-xl text-[11px] cursor-pointer transition-colors shadow-xs">
                <Upload className="h-3.5 w-3.5 text-[#0052FF]" />
                <span>Upload Image</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </label>
              <span className="text-[10px] text-slate-400 font-semibold">or paste URL below (max 2MB)</span>
            </div>
            <input
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://yourbrand.com.au/banners/promo-728x90.png"
              className="w-full bg-white border border-slate-200 rounded-xl h-10 px-3 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF]"
            />
          </div>

          {imageUrl && (
            <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1.5">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Preview</div>
              <img
                src={imageUrl}
                alt="Creative preview"
                className="max-h-28 w-auto rounded-lg border border-slate-100 object-contain"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-[#0052FF] hover:bg-[#003ECC] text-white font-bold h-10 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>{saving ? 'Uploading...' : 'Add Creative Asset'}</span>
          </button>
        </form>

        {/* Existing Creatives Grid (Right 7 cols) */}
        <div className="lg:col-span-7">
          {filteredCreatives.length === 0 ? (
            <div className="border-2 border-dashed border-slate-200 rounded-2xl p-10 text-center text-slate-400 space-y-2">
              <ImageIcon className="h-9 w-9 text-slate-300 mx-auto" />
              <div className="text-xs font-bold text-slate-700">No creatives uploaded yet</div>
              <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                Add banners on the left so your approved affiliates can embed tracked creatives on their blogs, newsletters, and landing pages.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredCreatives.map((creative) => (
                <div
                  key={creative.id}
                  className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs hover:border-[#0052FF]/30 transition-all flex flex-col justify-between"
                >
                  <div className="h-32 bg-slate-50 border-b border-slate-100 p-3 flex items-center justify-center overflow-hidden">
                    <img
                      src={creative.image_url}
                      alt={creative.title}
                      className="max-h-full max-w-full object-contain rounded"
                    />
                  </div>
                  <div className="p-4 space-y-3 text-left">
                    <div>
                      <div className="text-xs font-extrabold text-slate-900 truncate" title={creative.title}>
                        {creative.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span className="bg-[#0052FF]/10 text-[#0052FF] px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase">
                          {creative.banner_size}
                        </span>
                        <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full text-[9px] font-bold truncate max-w-[160px]">
                          {getCampaignLabel(creative.campaign_id)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <a
                        href={creative.image_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-[#0052FF] transition-colors"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Preview</span>
                      </a>
                      <button
                        type="button"
                        disabled={deletingId === creative.id}
                        onClick={() => handleDelete(creative)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-500 hover:text-rose-700 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{deletingId === creative.id ? 'Deleting...' : 'Delete'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
