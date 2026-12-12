import { useMemo, useState } from 'react';
import type { Campaign, Click, Conversion } from '../../lib/mockDatabase';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  CheckCircle,
  Download,
  MousePointer,
  TrendingUp,
  DollarSign,
  Percent,
  Layers,
} from 'lucide-react';
import { toast } from 'sonner';

interface PublisherReportingTabProps {
  clicks: Click[];
  conversions: Conversion[];
  campaigns: Campaign[];
}

export function PublisherReportingTab({
  clicks,
  conversions,
  campaigns,
}: PublisherReportingTabProps) {
  const [range, setRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');
  const [campaignFilter, setCampaignFilter] = useState<string>('All');

  const cutoffMs = useMemo(() => {
    if (range === 'all') return 0;
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    return Date.now() - days * 86400 * 1000;
  }, [range]);

  const filteredClicks = useMemo(
    () =>
      clicks.filter((c) => {
        const inRange = new Date(c.created_at).getTime() >= cutoffMs;
        const inCamp = campaignFilter === 'All' || c.campaign_id === campaignFilter;
        return inRange && inCamp;
      }),
    [clicks, cutoffMs, campaignFilter]
  );

  const filteredConversions = useMemo(
    () =>
      conversions.filter((c) => {
        const inRange = new Date(c.created_at).getTime() >= cutoffMs;
        const inCamp = campaignFilter === 'All' || c.campaign_id === campaignFilter;
        return inRange && inCamp;
      }),
    [conversions, cutoffMs, campaignFilter]
  );

  const approvedRevenue = filteredConversions
    .filter((c) => c.status === 'approved')
    .reduce((sum, c) => sum + Number(c.payout), 0);
  const pendingRevenue = filteredConversions
    .filter((c) => c.status === 'pending')
    .reduce((sum, c) => sum + Number(c.payout), 0);
  const validConversions = filteredConversions.filter(
    (c) => c.status === 'approved' || c.status === 'pending'
  ).length;
  const cr = filteredClicks.length > 0 ? (validConversions / filteredClicks.length) * 100 : 0;
  const epc = filteredClicks.length > 0 ? (approvedRevenue + pendingRevenue) / filteredClicks.length : 0;

  // Daily chart series
  const chartData = useMemo(() => {
    const daysCount = range === '7d' ? 7 : range === '90d' ? 30 : 14;
    const buckets: Record<string, { date: string; clicks: number; revenue: number; conversions: number }> = {};

    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400 * 1000);
      const key = d.toISOString().slice(0, 10);
      buckets[key] = {
        date: d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }),
        clicks: 0,
        revenue: 0,
        conversions: 0,
      };
    }

    filteredClicks.forEach((cl) => {
      const key = new Date(cl.created_at).toISOString().slice(0, 10);
      if (buckets[key]) buckets[key].clicks += 1;
    });

    filteredConversions.forEach((cv) => {
      const key = new Date(cv.created_at).toISOString().slice(0, 10);
      if (buckets[key] && (cv.status === 'approved' || cv.status === 'pending')) {
        buckets[key].conversions += 1;
        buckets[key].revenue = Number((buckets[key].revenue + Number(cv.payout)).toFixed(2));
      }
    });

    return Object.values(buckets);
  }, [filteredClicks, filteredConversions, range]);

  // SubID performance breakdown
  const subIdRows = useMemo(() => {
    const map: Record<string, { subId: string; clicks: number; conversions: number; revenue: number }> = {};
    filteredClicks.forEach((cl) => {
      const k = cl.sub_id || '(No SubID)';
      if (!map[k]) map[k] = { subId: k, clicks: 0, conversions: 0, revenue: 0 };
      map[k].clicks += 1;
    });
    filteredConversions.forEach((cv) => {
      if (cv.status !== 'approved' && cv.status !== 'pending') return;
      const k = cv.sub_id || (cv.coupon_code ? `Coupon: ${cv.coupon_code}` : '(No SubID)');
      if (!map[k]) map[k] = { subId: k, clicks: 0, conversions: 0, revenue: 0 };
      map[k].conversions += 1;
      map[k].revenue += Number(cv.payout);
    });
    return Object.values(map).sort((a, b) => b.revenue - a.revenue || b.clicks - a.clicks);
  }, [filteredClicks, filteredConversions]);

  const handleExportCsv = () => {
    const headers = ['Date', 'Transaction ID', 'Campaign', 'SubID', 'Method', 'Sale Amount (AUD)', 'Commission (AUD)', 'Status'];
    const rows = filteredConversions.map((cv) => [
      new Date(cv.created_at).toISOString(),
      cv.transaction_id || cv.id,
      `"${(cv.campaign_name || cv.campaign?.name || 'Campaign').replace(/"/g, '""')}"`,
      cv.sub_id || cv.coupon_code || '',
      cv.attribution_method || 'click',
      Number(cv.sale_amount || 0).toFixed(2),
      Number(cv.payout).toFixed(2),
      cv.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rewardmate-report-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Performance report exported as CSV!');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 font-sans">
      {/* Controls Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-[#020202]">Performance Analytics &amp; Reporting</h3>
          <p className="text-xs text-[#3F3F3F]">
            Track clicks, SubID channels, conversion rates, EPC, and verified commissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex bg-white border border-[#A2A2A2]/30 rounded-full p-1">
            {(['7d', '30d', '90d', 'all'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  range === r ? 'bg-[#0052FF] text-white' : 'text-[#3F3F3F] hover:text-[#020202]'
                }`}
              >
                {r === 'all' ? 'All Time' : r.toUpperCase()}
              </button>
            ))}
          </div>

          <select
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
            className="h-9 px-3.5 rounded-full border border-[#A2A2A2]/35 bg-white text-xs font-medium text-[#181818] focus:outline-none focus:border-[#0052FF]"
          >
            <option value="All">All Campaigns</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            className="rm-btn-outline h-9 px-4 text-xs gap-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-[9px] rm-card-shadow p-4 space-y-1">
          <div className="text-[11px] font-semibold text-[#3F3F3F] flex items-center gap-1.5">
            <MousePointer className="h-3.5 w-3.5 text-[#0052FF]" /> Clicks
          </div>
          <div className="text-2xl font-extrabold text-[#020202]">{filteredClicks.length}</div>
        </div>

        <div className="bg-white rounded-[9px] rm-card-shadow p-4 space-y-1">
          <div className="text-[11px] font-semibold text-[#3F3F3F] flex items-center gap-1.5">
            <CheckCircle className="h-3.5 w-3.5 text-[#10B981]" /> Conversions
          </div>
          <div className="text-2xl font-extrabold text-[#020202]">{validConversions}</div>
        </div>

        <div className="bg-white rounded-[9px] rm-card-shadow p-4 space-y-1">
          <div className="text-[11px] font-semibold text-[#3F3F3F] flex items-center gap-1.5">
            <Percent className="h-3.5 w-3.5 text-[#0052FF]" /> Conv. Rate
          </div>
          <div className="text-2xl font-extrabold text-[#020202]">{cr.toFixed(1)}%</div>
        </div>

        <div className="bg-white rounded-[9px] rm-card-shadow p-4 space-y-1">
          <div className="text-[11px] font-semibold text-[#3F3F3F] flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5 text-[#0052FF]" /> Est. EPC
          </div>
          <div className="text-2xl font-extrabold text-[#0052FF]">${epc.toFixed(2)}</div>
        </div>

        <div className="bg-white rounded-[9px] rm-card-shadow p-4 space-y-1 col-span-2 lg:col-span-1">
          <div className="text-[11px] font-semibold text-[#3F3F3F] flex items-center gap-1.5">
            <DollarSign className="h-3.5 w-3.5 text-[#10B981]" /> Approved
          </div>
          <div className="text-2xl font-extrabold text-[#10B981]">
            ${approvedRevenue.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Recharts Area Chart */}
      <div className="bg-white rounded-[9px] rm-card-shadow p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-[#020202]">Clicks &amp; Commissions Over Time</h4>
          <span className="text-xs text-[#3F3F3F]">AUD Currency</span>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="rmClicksGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0052FF" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#0052FF" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="rmRevGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#3F3F3F' }} />
              <YAxis tick={{ fontSize: 11, fill: '#3F3F3F' }} />
              <Tooltip
                contentStyle={{
                  borderRadius: '9px',
                  border: '1px solid #e2e8f0',
                  fontSize: '12px',
                  fontFamily: 'Poppins, sans-serif',
                }}
              />
              <Area
                type="monotone"
                dataKey="clicks"
                name="Clicks"
                stroke="#0052FF"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#rmClicksGrad)"
              />
              <Area
                type="monotone"
                dataKey="revenue"
                name="Earnings ($)"
                stroke="#10B981"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#rmRevGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* SubID Breakdown */}
      <div className="bg-white rounded-[9px] rm-card-shadow p-6 space-y-4">
        <h4 className="text-sm font-bold text-[#020202] flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#0052FF]" />
          <span>Channel / SubID Breakdown</span>
        </h4>
        {subIdRows.length === 0 ? (
          <p className="text-xs text-[#3F3F3F] py-6 text-center">
            No SubID data yet. Add a SubID in Opportunities &rarr; Deep Link Builder to compare
            traffic channels.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[#3F3F3F] font-semibold">
                  <th className="py-2.5 px-3">SubID / Attribution</th>
                  <th className="py-2.5 px-3 text-right">Clicks</th>
                  <th className="py-2.5 px-3 text-right">Conversions</th>
                  <th className="py-2.5 px-3 text-right">CR %</th>
                  <th className="py-2.5 px-3 text-right">Earnings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subIdRows.map((row) => (
                  <tr key={row.subId} className="hover:bg-[#FAFAFA]">
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#020202]">
                      {row.subId}
                    </td>
                    <td className="py-2.5 px-3 text-right">{row.clicks}</td>
                    <td className="py-2.5 px-3 text-right">{row.conversions}</td>
                    <td className="py-2.5 px-3 text-right">
                      {row.clicks > 0 ? ((row.conversions / row.clicks) * 100).toFixed(1) : '0.0'}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#0052FF]">
                      ${row.revenue.toFixed(2)} AUD
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Clicks & Conversions Detail Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-[9px] rm-card-shadow p-6 space-y-4">
          <h4 className="text-sm font-bold text-[#020202] flex items-center gap-2">
            <MousePointer className="h-4 w-4 text-[#0052FF]" /> Recent Clicks Log
          </h4>
          <div className="max-h-[400px] overflow-y-auto space-y-2.5 pr-1">
            {filteredClicks.length === 0 ? (
              <p className="text-xs text-[#3F3F3F] text-center py-10">No clicks in this period.</p>
            ) : (
              filteredClicks.slice(0, 50).map((c) => (
                <div
                  key={c.id}
                  className="bg-[#FAFAFA] border border-[#A2A2A2]/25 p-3.5 rounded-[8px] flex justify-between items-center gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-bold text-[#020202] truncate">
                      {c.campaign?.name || 'Campaign Click'}
                    </div>
                    <div className="text-[11px] text-[#3F3F3F] font-mono truncate">
                      {c.sub_id ? `SubID: ${c.sub_id} · ` : ''}
                      {c.device_type || 'web'} · {c.country || 'AU'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] font-semibold text-[#020202]">
                      {new Date(c.created_at).toLocaleTimeString('en-AU', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                    <div className="text-[10px] text-[#3F3F3F]">
                      {new Date(c.created_at).toLocaleDateString('en-AU')}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-[9px] rm-card-shadow p-6 space-y-4">
          <h4 className="text-sm font-bold text-[#020202] flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-[#10B981]" /> Recent Conversions
          </h4>
          <div className="max-h-[400px] overflow-y-auto space-y-2.5 pr-1">
            {filteredConversions.length === 0 ? (
              <p className="text-xs text-[#3F3F3F] text-center py-10">
                No conversions in this period.
              </p>
            ) : (
              filteredConversions.slice(0, 50).map((conv) => (
                <div
                  key={conv.id}
                  className="bg-[#FAFAFA] border border-[#A2A2A2]/25 p-3.5 rounded-[8px] flex justify-between items-center gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-bold text-[#020202] truncate">
                      {conv.campaign_name || conv.campaign?.name}
                    </div>
                    <div className="text-[11px] text-[#3F3F3F] font-mono truncate">
                      Order: {conv.transaction_id} · {conv.attribution_method || 'click'}
                      {conv.coupon_code ? ` (${conv.coupon_code})` : ''}
                    </div>
                  </div>
                  <div className="text-right space-y-1 shrink-0">
                    <div className="text-xs font-bold text-[#0052FF] font-mono">
                      +${Number(conv.payout).toFixed(2)}
                    </div>
                    <span
                      className={`text-[10px] font-semibold rounded-full px-2 py-0.5 ${
                        conv.status === 'approved'
                          ? 'bg-emerald-50 text-emerald-700'
                          : conv.status === 'pending'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {conv.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
