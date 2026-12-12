import { useEffect, useState } from 'react';
import { getPayoutRequests, processPayoutRequest } from '../../lib/networkApi';
import type { PayoutRequest } from '../../lib/networkApi';
import { Check, Clock, DollarSign, XCircle } from 'lucide-react';
import { toast } from 'sonner';

export function AdminPayoutsTab() {
  const [requests, setRequests] = useState<PayoutRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'paid' | 'rejected'>('all');
  const [references, setReferences] = useState<Record<string, string>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      const list = await getPayoutRequests('admin');
      setRequests(list);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load payout requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAction = async (req: PayoutRequest, action: 'paid' | 'rejected') => {
    const ref = references[req.id]?.trim() || '';
    if (action === 'paid' && !confirm(`Mark payout of $${Number(req.amount).toFixed(2)} AUD as PAID?`)) {
      return;
    }
    if (action === 'rejected' && !confirm(`Reject payout and refund $${Number(req.amount).toFixed(2)} AUD back to publisher wallet?`)) {
      return;
    }

    setProcessingId(req.id);
    try {
      await processPayoutRequest(
        req.id,
        action,
        ref || (action === 'paid' ? `EFT-${Date.now().toString().slice(-6)}` : undefined)
      );
      toast.success(
        action === 'paid'
          ? `Payout of $${Number(req.amount).toFixed(2)} AUD marked as PAID!`
          : `Payout rejected and $${Number(req.amount).toFixed(2)} AUD refunded to publisher.`
      );
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to process payout request.');
    } finally {
      setProcessingId(null);
    }
  };

  const pendingReqs = requests.filter((r) => r.status === 'pending' || r.status === 'processing');
  const paidReqs = requests.filter((r) => r.status === 'paid');
  const pendingTotal = pendingReqs.reduce((s, r) => s + Number(r.amount), 0);
  const paidTotal = paidReqs.reduce((s, r) => s + Number(r.amount), 0);

  const filtered = requests.filter((r) => statusFilter === 'all' || r.status === statusFilter);

  return (
    <div className="space-y-6 animate-in fade-in duration-300 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-[#020202]">Publisher Payout Requests Queue</h3>
          <p className="text-xs text-[#3F3F3F]">
            Review publisher EFT &amp; PayPal withdrawal requests, record payment references, or
            reject &amp; refund atomically.
          </p>
        </div>

        <div className="inline-flex bg-white border border-[#A2A2A2]/30 rounded-full p-1">
          {(['all', 'pending', 'paid', 'rejected'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3.5 py-1 rounded-full text-xs font-medium capitalize transition-colors cursor-pointer ${
                statusFilter === s ? 'bg-[#0052FF] text-white' : 'text-[#3F3F3F] hover:text-[#020202]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-[9px] rm-card-shadow p-5 space-y-1">
          <div className="text-xs font-semibold text-[#3F3F3F] flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-amber-500" /> Pending Queue
          </div>
          <div className="text-2xl font-extrabold text-[#020202]">
            ${pendingTotal.toFixed(2)} AUD
          </div>
          <div className="text-xs text-[#3F3F3F]">{pendingReqs.length} awaiting disbursement</div>
        </div>

        <div className="bg-white rounded-[9px] rm-card-shadow p-5 space-y-1">
          <div className="text-xs font-semibold text-[#3F3F3F] flex items-center gap-1.5">
            <DollarSign className="h-4 w-4 text-[#10B981]" /> Total Disbursed
          </div>
          <div className="text-2xl font-extrabold text-[#10B981]">${paidTotal.toFixed(2)} AUD</div>
          <div className="text-xs text-[#3F3F3F]">{paidReqs.length} completed payouts</div>
        </div>

        <div className="bg-white rounded-[9px] rm-card-shadow p-5 space-y-1">
          <div className="text-xs font-semibold text-[#3F3F3F]">Total Requests</div>
          <div className="text-2xl font-extrabold text-[#0052FF]">{requests.length}</div>
          <div className="text-xs text-[#3F3F3F]">All-time publisher withdrawals</div>
        </div>
      </div>

      {/* Payouts Table */}
      <div className="bg-white rounded-[9px] rm-card-shadow overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-[#3F3F3F]">Loading payout queue...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#3F3F3F]">
            No payout requests matching this filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-slate-100 text-[#3F3F3F] font-semibold">
                  <th className="py-3 px-5">Publisher &amp; Date</th>
                  <th className="py-3 px-5">Destination Details</th>
                  <th className="py-3 px-5 text-right">Amount</th>
                  <th className="py-3 px-5 text-center">Status</th>
                  <th className="py-3 px-5 text-right">Action / Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((req) => (
                  <tr key={req.id} className="hover:bg-[#FAFAFA]">
                    <td className="py-4 px-5">
                      <div className="font-bold text-[#020202]">
                        {req.publisher?.business_name || req.publisher?.full_name || 'Publisher'}
                      </div>
                      <div className="text-[11px] text-[#3F3F3F]">{req.publisher?.email}</div>
                      <div className="text-[10px] text-[#3F3F3F] mt-0.5">
                        {new Date(req.created_at).toLocaleDateString('en-AU', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                    </td>

                    <td className="py-4 px-5">
                      <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#0052FF]/10 text-[#0052FF] mb-1">
                        {req.payout_method}
                      </span>
                      {req.payout_method === 'paypal' ? (
                        <div className="font-mono text-[11px] text-[#020202]">
                          {req.payout_details?.paypal_email || 'No email'}
                        </div>
                      ) : (
                        <div className="text-[11px] text-[#3F3F3F] space-y-0.5">
                          <div className="font-semibold text-[#020202]">
                            {req.payout_details?.bank_account_name} ({req.payout_details?.bank_name})
                          </div>
                          <div className="font-mono">
                            BSB: {req.payout_details?.bank_bsb} · Acc:{' '}
                            {req.payout_details?.bank_account_number}
                          </div>
                        </div>
                      )}
                    </td>

                    <td className="py-4 px-5 text-right font-extrabold text-sm text-[#020202]">
                      ${Number(req.amount).toFixed(2)} AUD
                    </td>

                    <td className="py-4 px-5 text-center">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                          req.status === 'paid'
                            ? 'bg-emerald-50 text-emerald-700'
                            : req.status === 'rejected'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {req.status}
                      </span>
                    </td>

                    <td className="py-4 px-5 text-right">
                      {req.status === 'pending' || req.status === 'processing' ? (
                        <div className="flex flex-col sm:flex-row items-end sm:items-center justify-end gap-2">
                          <input
                            type="text"
                            value={references[req.id] || ''}
                            onChange={(e) =>
                              setReferences((prev) => ({ ...prev, [req.id]: e.target.value }))
                            }
                            placeholder="EFT / PayPal Ref #"
                            className="h-8 w-36 px-3 rounded-full border border-[#A2A2A2]/35 bg-white text-[11px] font-mono focus:outline-none focus:border-[#0052FF]"
                          />
                          <button
                            type="button"
                            disabled={processingId === req.id}
                            onClick={() => handleAction(req, 'paid')}
                            className="h-8 px-3.5 rounded-full bg-[#10B981] hover:bg-emerald-600 text-white font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" /> Mark Paid
                          </button>
                          <button
                            type="button"
                            disabled={processingId === req.id}
                            onClick={() => handleAction(req, 'rejected')}
                            className="h-8 px-3 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Refund
                          </button>
                        </div>
                      ) : (
                        <div className="text-[11px] font-mono text-[#3F3F3F]">
                          {req.payment_reference ? `Ref: ${req.payment_reference}` : 'Finalized'}
                        </div>
                      )}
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
