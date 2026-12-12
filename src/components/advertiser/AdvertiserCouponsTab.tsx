import { useEffect, useState } from 'react';
import type { Campaign, ProgramApplication } from '../../lib/mockDatabase';
import {
  getCouponCodes,
  createCouponCode,
  updateCouponCodeStatus,
  deleteCouponCode,
} from '../../lib/networkApi';
import type { CouponCode } from '../../lib/networkApi';
import { Plus, Tag, Trash2, Pause, Play } from 'lucide-react';
import { toast } from 'sonner';

interface AdvertiserCouponsTabProps {
  advertiserId: string;
  campaigns: Campaign[];
  applications: ProgramApplication[];
}

export function AdvertiserCouponsTab({
  advertiserId,
  campaigns,
  applications,
}: AdvertiserCouponsTabProps) {
  const [coupons, setCoupons] = useState<CouponCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [publisherId, setPublisherId] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const approvedPublishers = Array.from(
    new Map(
      applications
        .filter((a) => a.status === 'approved' && a.publisher)
        .map((a) => [a.publisher_id, a.publisher!])
    ).values()
  );

  const loadCoupons = async () => {
    try {
      setLoading(true);
      const list = await getCouponCodes('advertiser', advertiserId);
      setCoupons(list);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load promo codes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCoupons();
  }, [advertiserId]);

  useEffect(() => {
    if (!campaignId && campaigns.length > 0) {
      setCampaignId(campaigns[0].id);
    }
  }, [campaigns, campaignId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !campaignId) {
      toast.error('Please enter a promo code and select a campaign.');
      return;
    }
    setSubmitting(true);
    try {
      await createCouponCode({
        advertiser_id: advertiserId,
        campaign_id: campaignId,
        publisher_id: publisherId || null,
        code: code.trim().toUpperCase(),
        discount_description: description.trim() || 'Exclusive affiliate discount',
      });
      setCode('');
      setDescription('');
      setPublisherId('');
      toast.success('Promo code created!');
      await loadCoupons();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create promo code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (cp: CouponCode) => {
    const next = cp.status === 'active' ? 'paused' : 'active';
    try {
      await updateCouponCodeStatus(cp.id, next);
      toast.success(`Coupon ${cp.code} marked ${next}.`);
      await loadCoupons();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update coupon status.');
    }
  };

  const handleDelete = async (cp: CouponCode) => {
    if (!confirm(`Delete promo code ${cp.code}?`)) return;
    try {
      await deleteCouponCode(cp.id);
      toast.success(`Deleted promo code ${cp.code}.`);
      await loadCoupons();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete coupon.');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 font-sans">
      <div>
        <h3 className="text-lg font-bold text-[#020202]">Affiliate Promo &amp; Coupon Codes</h3>
        <p className="text-xs text-[#3F3F3F]">
          Assign exclusive vanity codes to influencers and deal publishers for automatic clickless
          postback attribution.
        </p>
      </div>

      {/* Create Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white rounded-[9px] rm-card-shadow p-6 space-y-4"
      >
        <h4 className="text-sm font-bold text-[#020202] flex items-center gap-2">
          <Plus className="h-4 w-4 text-[#0052FF]" />
          <span>Create New Promo Code</span>
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#3F3F3F]">Promo Code *</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. SARAH15"
              className="w-full h-10 px-4 rounded-full border border-[#A2A2A2]/35 bg-[#FAFAFA] text-xs font-mono font-bold text-[#020202] focus:outline-none focus:border-[#0052FF]"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#3F3F3F]">Linked Campaign *</label>
            <select
              value={campaignId}
              onChange={(e) => setCampaignId(e.target.value)}
              className="w-full h-10 px-4 rounded-full border border-[#A2A2A2]/35 bg-[#FAFAFA] text-xs text-[#020202] focus:outline-none focus:border-[#0052FF]"
              required
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#3F3F3F]">
              Assign Publisher (Clickless Attribution)
            </label>
            <select
              value={publisherId}
              onChange={(e) => setPublisherId(e.target.value)}
              className="w-full h-10 px-4 rounded-full border border-[#A2A2A2]/35 bg-[#FAFAFA] text-xs text-[#020202] focus:outline-none focus:border-[#0052FF]"
            >
              <option value="">Open to All Approved Publishers</option>
              {approvedPublishers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.business_name || p.full_name || p.email}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#3F3F3F]">Discount Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. 15% off sitewide"
              className="w-full h-10 px-4 rounded-full border border-[#A2A2A2]/35 bg-[#FAFAFA] text-xs text-[#020202] focus:outline-none focus:border-[#0052FF]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting || campaigns.length === 0}
            className="rm-btn-primary h-10 px-6 text-xs gap-1.5 disabled:opacity-50"
          >
            <Tag className="h-3.5 w-3.5" />
            <span>{submitting ? 'Creating...' : 'Create Promo Code'}</span>
          </button>
        </div>
      </form>

      {/* Coupon Table */}
      <div className="bg-white rounded-[9px] rm-card-shadow overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#3F3F3F]">Loading promo codes...</div>
        ) : coupons.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Tag className="h-8 w-8 text-[#A2A2A2] mx-auto" />
            <div className="text-sm font-bold text-[#020202]">No promo codes created yet</div>
            <p className="text-xs text-[#3F3F3F]">
              Create a vanity code above to enable coupon-based conversion tracking.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-slate-100 text-[#3F3F3F] font-semibold">
                  <th className="py-3 px-5">Code</th>
                  <th className="py-3 px-5">Campaign</th>
                  <th className="py-3 px-5">Assigned Publisher</th>
                  <th className="py-3 px-5">Offer</th>
                  <th className="py-3 px-5 text-center">Uses</th>
                  <th className="py-3 px-5 text-center">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {coupons.map((cp) => (
                  <tr key={cp.id} className="hover:bg-[#FAFAFA]">
                    <td className="py-3.5 px-5 font-mono font-extrabold text-[#0052FF]">
                      {cp.code}
                    </td>
                    <td className="py-3.5 px-5 font-semibold text-[#020202]">
                      {cp.campaign?.name || 'Campaign'}
                    </td>
                    <td className="py-3.5 px-5 text-[#3F3F3F]">
                      {cp.publisher
                        ? cp.publisher.business_name || cp.publisher.full_name || cp.publisher.email
                        : 'All Approved'}
                    </td>
                    <td className="py-3.5 px-5 text-[#3F3F3F]">{cp.discount_description || '—'}</td>
                    <td className="py-3.5 px-5 text-center font-bold text-[#020202]">
                      {cp.uses_count}
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                          cp.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {cp.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(cp)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#A2A2A2]/35 text-[11px] font-medium text-[#181818] hover:border-[#0052FF] hover:text-[#0052FF] cursor-pointer"
                      >
                        {cp.status === 'active' ? (
                          <>
                            <Pause className="h-3 w-3" /> Pause
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3" /> Activate
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(cp)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-rose-200 text-[11px] font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
