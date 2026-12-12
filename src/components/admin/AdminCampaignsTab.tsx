import { useState } from 'react';
import { updateCampaignStatus } from '../../lib/mockDatabase';
import type { Campaign } from '../../lib/mockDatabase';
import { Check, ExternalLink, Pause, Play, XCircle } from 'lucide-react';
import { toast } from 'sonner';

interface AdminCampaignsTabProps {
  campaigns: Campaign[];
  onRefresh: () => Promise<void>;
}

export function AdminCampaignsTab({ campaigns, onRefresh }: AdminCampaignsTabProps) {
  const [filter, setFilter] = useState<'all' | 'pending_approval' | 'active' | 'paused' | 'rejected'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleStatusChange = async (camp: Campaign, nextStatus: Campaign['status']) => {
    setBusyId(camp.id);
    try {
      await updateCampaignStatus(camp.id, nextStatus);
      toast.success(`Campaign "${camp.name}" updated to ${nextStatus.replace('_', ' ')}.`);
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update campaign status.');
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = campaigns.filter((c) => c.status === 'pending_approval').length;
  const filtered = campaigns.filter((c) => filter === 'all' || c.status === filter);

  return (
    <div className="space-y-6 animate-in fade-in duration-300 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-[#020202]">
            Network Campaigns &amp; Approval Queue
            {pendingCount > 0 && (
              <span className="ml-2.5 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                {pendingCount} Pending
              </span>
            )}
          </h3>
          <p className="text-xs text-[#3F3F3F]">
            Review, approve, pause, or reject advertiser offers across the Reward Mate network.
          </p>
        </div>

        <div className="inline-flex bg-white border border-[#A2A2A2]/30 rounded-full p-1 flex-wrap">
          {(['all', 'pending_approval', 'active', 'paused', 'rejected'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition-colors cursor-pointer ${
                filter === s ? 'bg-[#0052FF] text-white' : 'text-[#3F3F3F] hover:text-[#020202]'
              }`}
            >
              {s.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-[9px] rm-card-shadow overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#3F3F3F]">
            No campaigns found for this status.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-slate-100 text-[#3F3F3F] font-semibold">
                  <th className="py-3 px-5">Campaign &amp; Brand</th>
                  <th className="py-3 px-5">Payout Model</th>
                  <th className="py-3 px-5">Budget / Spend</th>
                  <th className="py-3 px-5 text-center">Status</th>
                  <th className="py-3 px-5 text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((camp) => {
                  const pct =
                    Number(camp.total_budget) > 0
                      ? Math.min(100, (Number(camp.spend) / Number(camp.total_budget)) * 100)
                      : 0;
                  return (
                    <tr key={camp.id} className="hover:bg-[#FAFAFA]">
                      <td className="py-4 px-5">
                        <div className="font-bold text-[#020202]">{camp.name}</div>
                        <div className="text-[11px] text-[#3F3F3F]">
                          {camp.advertiser_name || 'Advertiser'} &middot; {camp.category || 'General'}
                        </div>
                        <a
                          href={camp.landing_page_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-[#0052FF] hover:underline inline-flex items-center gap-1 mt-0.5"
                        >
                          <span className="truncate max-w-[220px]">{camp.landing_page_url}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      </td>

                      <td className="py-4 px-5">
                        <div className="font-bold text-[#0052FF]">
                          {camp.payout_type === 'revshare'
                            ? `${Number(camp.payout_amount).toFixed(2)}%`
                            : `$${Number(camp.payout_amount).toFixed(2)} AUD`}
                        </div>
                        <div className="text-[10px] uppercase text-[#3F3F3F] font-semibold">
                          {camp.payout_type}
                        </div>
                      </td>

                      <td className="py-4 px-5 min-w-[150px]">
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="font-semibold text-[#020202]">
                            ${Number(camp.spend || 0).toFixed(2)}
                          </span>
                          <span className="text-[#3F3F3F]">
                            / ${Number(camp.total_budget || 0).toFixed(0)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0052FF] rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>

                      <td className="py-4 px-5 text-center">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                            camp.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : camp.status === 'pending_approval'
                              ? 'bg-amber-50 text-amber-700'
                              : camp.status === 'paused'
                              ? 'bg-slate-100 text-slate-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {camp.status.replace('_', ' ')}
                        </span>
                      </td>

                      <td className="py-4 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {camp.status !== 'active' && (
                            <button
                              type="button"
                              disabled={busyId === camp.id}
                              onClick={() => handleStatusChange(camp, 'active')}
                              className="h-8 px-3 rounded-full bg-[#10B981] hover:bg-emerald-600 text-white font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              {camp.status === 'paused' ? (
                                <>
                                  <Play className="h-3 w-3" /> Resume
                                </>
                              ) : (
                                <>
                                  <Check className="h-3.5 w-3.5" /> Approve
                                </>
                              )}
                            </button>
                          )}
                          {camp.status === 'active' && (
                            <button
                              type="button"
                              disabled={busyId === camp.id}
                              onClick={() => handleStatusChange(camp, 'paused')}
                              className="h-8 px-3 rounded-full border border-[#A2A2A2]/35 text-[#181818] hover:border-[#0052FF] hover:text-[#0052FF] font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <Pause className="h-3 w-3" /> Pause
                            </button>
                          )}
                          {camp.status !== 'rejected' && (
                            <button
                              type="button"
                              disabled={busyId === camp.id}
                              onClick={() => handleStatusChange(camp, 'rejected')}
                              className="h-8 px-3 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
