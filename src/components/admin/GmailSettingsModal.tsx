import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Link2,
  Mail,
  RefreshCw,
  Unplug,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  buildGmailOAuthUrl,
  disconnectGmail,
  getGmailRedirectUri,
  refreshGmailAliases,
  saveGmailSettings,
} from '../../lib/gmailApi';
import type { AdminGmailConnection, GmailAlias } from '../../lib/gmailApi';

interface GmailSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  connection: AdminGmailConnection | null;
  onConnectionChange: (next: AdminGmailConnection | null) => void;
  onSyncNow: (silent?: boolean) => Promise<void>;
  syncing: boolean;
}

export function GmailSettingsModal({
  isOpen,
  onClose,
  connection,
  onConnectionChange,
  onSyncNow,
  syncing,
}: GmailSettingsModalProps) {
  const isConnected = Boolean(connection?.gmail_email);
  const [showSecret, setShowSecret] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);

  const [clientId, setClientId] = useState(connection?.google_client_id || '');
  const [clientSecret, setClientSecret] = useState(connection?.google_client_secret || '');
  const [sendFromEmail, setSendFromEmail] = useState(
    connection?.send_from_email || connection?.gmail_email || ''
  );
  const [displayName, setDisplayName] = useState(connection?.display_name || 'Reward Mate');
  const [signature, setSignature] = useState(connection?.signature || '');
  const [trackOpens, setTrackOpens] = useState(connection?.track_read_receipts ?? true);
  const [requestMdn, setRequestMdn] = useState(connection?.request_mdn_receipt ?? false);
  const [autoSync, setAutoSync] = useState(connection?.auto_sync_enabled ?? true);
  const [syncInterval, setSyncInterval] = useState(connection?.sync_interval_minutes ?? 2);
  const [saving, setSaving] = useState(false);
  const [refreshingAliases, setRefreshingAliases] = useState(false);

  useEffect(() => {
    if (!connection) return;
    setClientId(connection.google_client_id || '');
    setClientSecret(connection.google_client_secret || '');
    setSendFromEmail(connection.send_from_email || connection.gmail_email || '');
    setDisplayName(connection.display_name || 'Reward Mate');
    setSignature(connection.signature || '');
    setTrackOpens(connection.track_read_receipts ?? true);
    setRequestMdn(connection.request_mdn_receipt ?? false);
    setAutoSync(connection.auto_sync_enabled ?? true);
    setSyncInterval(connection.sync_interval_minutes ?? 2);
  }, [connection?.gmail_email, connection?.updated_at, isOpen]);

  const sendFromOptions = useMemo(() => {
    const map = new Map<string, GmailAlias>();
    for (const a of connection?.send_from_aliases || []) {
      if (a.email) map.set(a.email.toLowerCase(), a);
    }
    if (connection?.gmail_email && !map.has(connection.gmail_email.toLowerCase())) {
      map.set(connection.gmail_email.toLowerCase(), {
        email: connection.gmail_email,
        displayName: connection.display_name || undefined,
        isDefault: true,
      });
    }
    return Array.from(map.values());
  }, [connection]);

  if (!isOpen) return null;

  const redirectUri = getGmailRedirectUri();

  const handleCopyUri = () => {
    navigator.clipboard?.writeText(redirectUri).catch(() => {});
    setCopiedUri(true);
    toast.success('Redirect URI copied!');
    setTimeout(() => setCopiedUri(false), 2000);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await saveGmailSettings({
        google_client_id: clientId.trim(),
        google_client_secret: clientSecret.trim(),
        send_from_email: sendFromEmail.trim(),
        display_name: displayName.trim() || 'Reward Mate',
        signature,
        track_read_receipts: trackOpens,
        request_mdn_receipt: requestMdn,
        auto_sync_enabled: autoSync,
        sync_interval_minutes: Math.max(1, Number(syncInterval) || 2),
      });
      onConnectionChange(updated);
      toast.success('Gmail & Send-From settings saved!');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save Gmail settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleConnect = async () => {
    if (!clientId.trim() || !clientSecret.trim()) {
      toast.error('Please enter your Google Client ID and Client Secret first.');
      return;
    }
    setSaving(true);
    try {
      const updated = await saveGmailSettings({
        google_client_id: clientId.trim(),
        google_client_secret: clientSecret.trim(),
        send_from_email: sendFromEmail.trim(),
        display_name: displayName.trim() || 'Reward Mate',
        signature,
        track_read_receipts: trackOpens,
        request_mdn_receipt: requestMdn,
        auto_sync_enabled: autoSync,
        sync_interval_minutes: Math.max(1, Number(syncInterval) || 2),
      });
      onConnectionChange(updated);
      window.location.href = buildGmailOAuthUrl(clientId.trim());
    } catch (err: any) {
      toast.error(err?.message || 'Could not start Google OAuth.');
      setSaving(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      const updated = await disconnectGmail();
      onConnectionChange(updated);
      toast.success('Gmail disconnected.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to disconnect Gmail.');
    }
  };

  const handleRefreshAliases = async () => {
    setRefreshingAliases(true);
    try {
      const res = await refreshGmailAliases();
      if (connection) {
        onConnectionChange({ ...connection, send_from_aliases: res.aliases || [] });
      }
      toast.success(`Loaded ${res.aliases?.length || 0} verified Gmail Send-From address(es).`);
    } catch (err: any) {
      toast.error(err?.message || 'Could not fetch Gmail aliases.');
    } finally {
      setRefreshingAliases(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#0052FF]/10 text-[#0052FF] flex items-center justify-center">
              <Mail className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-[#020202]">
                  Gmail Connection &amp; Send-From Settings
                </h3>
                {isConnected ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                    Connected: {connection?.gmail_email}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold">
                    Not Connected
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Powers 2-way Lead &amp; Brand emails, background reply syncing, and top admin notifications.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-5 text-xs text-left">
          {/* Redirect URI */}
          <div className="rounded-xl bg-[#0052FF]/[0.04] border border-[#0052FF]/15 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0052FF]">
                Authorized Redirect URI (Google Cloud Console)
              </span>
              <button
                type="button"
                onClick={handleCopyUri}
                className="h-7 px-3 rounded-full bg-[#0052FF] hover:bg-[#003ECC] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedUri ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedUri ? 'Copied' : 'Copy URI'}
              </button>
            </div>
            <input
              type="text"
              readOnly
              value={redirectUri}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full h-9 px-3 rounded-lg bg-white border border-[#0052FF]/20 font-mono text-xs font-semibold text-slate-800 select-all"
            />
          </div>

          {/* Credentials */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Google Client ID
              </label>
              <input
                type="text"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="1234567890-xxxx.apps.googleusercontent.com"
                className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Google Client Secret
              </label>
              <div className="relative">
                <input
                  type={showSecret ? 'text' : 'password'}
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                  placeholder="GOCSPX-..."
                  className="w-full h-9 pl-3 pr-9 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* Send-From Email */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-extrabold text-[#020202] uppercase tracking-wider">
                  Send-From Email Identity
                </div>
                <p className="text-[11px] text-slate-500">
                  Choose any verified Gmail &ldquo;Send mail as&rdquo; alias or type a custom Send-From address.
                </p>
              </div>
              {isConnected && (
                <button
                  type="button"
                  disabled={refreshingAliases}
                  onClick={handleRefreshAliases}
                  className="h-7 px-3 rounded-full bg-white border border-slate-200 hover:border-[#0052FF]/40 text-[10px] font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`h-3 w-3 ${refreshingAliases ? 'animate-spin' : ''}`} />
                  Refresh Aliases
                </button>
              )}
            </div>

            {sendFromOptions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {sendFromOptions.map((alias) => {
                  const active = sendFromEmail.trim().toLowerCase() === alias.email.toLowerCase();
                  return (
                    <button
                      key={alias.email}
                      type="button"
                      onClick={() => {
                        setSendFromEmail(alias.email);
                        if (alias.displayName) setDisplayName(alias.displayName);
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-all ${
                        active
                          ? 'bg-[#0052FF] text-white border-[#0052FF]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-[#0052FF]/40'
                      }`}
                    >
                      {alias.email}
                      {alias.isDefault ? ' (Primary)' : ''}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Default Send-From Email
                </label>
                <input
                  type="email"
                  value={sendFromEmail}
                  onChange={(e) => setSendFromEmail(e.target.value)}
                  placeholder="partnerships@rewardmate.com.au"
                  className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Sender Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Daniel Proctor — Reward Mate"
                  className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF]"
                />
              </div>
            </div>
          </div>

          {/* Signature & Background Sync */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Email Signature
              </label>
              <textarea
                rows={4}
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
                placeholder={'Best regards,\nDaniel Proctor\nReward Mate Australia'}
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
              />
            </div>
            <div className="space-y-2.5">
              <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSync}
                  onChange={(e) => setAutoSync(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#0052FF]"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#020202]">Background Reply Sync</span>
                    <select
                      value={syncInterval}
                      onChange={(e) => setSyncInterval(Number(e.target.value))}
                      onClick={(e) => e.stopPropagation()}
                      className="h-6 px-2 rounded bg-white border border-slate-200 text-[10px] font-bold"
                    >
                      <option value={1}>1 min</option>
                      <option value={2}>2 min</option>
                      <option value={5}>5 min</option>
                      <option value={10}>10 min</option>
                    </select>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    Checks for new Lead &amp; Brand replies in the background and alerts you at the top.
                  </p>
                </div>
              </label>

              <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={trackOpens}
                  onChange={(e) => setTrackOpens(e.target.checked)}
                  className="h-4 w-4 accent-[#0052FF]"
                />
                <span className="font-bold text-[#020202]">Track Email Opens (Read Receipts)</span>
              </label>

              <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requestMdn}
                  onChange={(e) => setRequestMdn(e.target.checked)}
                  className="h-4 w-4 accent-[#0052FF]"
                />
                <span className="font-bold text-[#020202]">Request Formal MDN Read Receipt</span>
              </label>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={saving}
                onClick={handleConnect}
                className="h-9 px-4 rounded-full bg-[#0052FF] hover:bg-[#003ECC] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Link2 className="h-3.5 w-3.5" />
                {isConnected ? 'Reconnect Gmail' : 'Connect Gmail'}
              </button>
              {isConnected && (
                <>
                  <button
                    type="button"
                    disabled={syncing}
                    onClick={() => onSyncNow(false)}
                    className="h-9 px-3.5 rounded-full bg-white border border-slate-200 hover:border-[#0052FF]/40 text-slate-700 font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                    Sync Now
                  </button>
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className="h-9 px-3.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Unplug className="h-3.5 w-3.5" /> Disconnect
                  </button>
                </>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
