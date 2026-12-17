import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Inbox,
  Link2,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Sparkles,
  Unplug,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  buildGmailOAuthUrl,
  disconnectGmail,
  getGmailRedirectUri,
  markEmailThreadRead,
  refreshGmailAliases,
  saveGmailSettings,
  sendGmailMessage,
} from '../../lib/gmailApi';
import type {
  AdminEmailMessage,
  AdminGmailConnection,
  GmailAlias,
} from '../../lib/gmailApi';

interface AdminGmailTabProps {
  connection: AdminGmailConnection | null;
  messages: AdminEmailMessage[];
  syncing: boolean;
  onSyncNow: (silent?: boolean) => Promise<void>;
  onConnectionChange: (next: AdminGmailConnection | null) => void;
  onMessagesChange: () => Promise<void>;
}

interface EmailThread {
  key: string;
  threadId: string | null;
  contactEmail: string;
  subject: string;
  leadId: string | null;
  messages: AdminEmailMessage[];
  latest: AdminEmailMessage;
  unreadCount: number;
  maxOpens: number;
}

function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
}

export function AdminGmailTab({
  connection,
  messages,
  syncing,
  onSyncNow,
  onConnectionChange,
  onMessagesChange,
}: AdminGmailTabProps) {
  const isConnected = Boolean(connection?.gmail_email);
  const [showSettings, setShowSettings] = useState(!isConnected);
  const [showSecret, setShowSecret] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);

  // Settings form state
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
  const [savingSettings, setSavingSettings] = useState(false);
  const [refreshingAliases, setRefreshingAliases] = useState(false);

  // Inbox filter & selection
  const [filterMode, setFilterMode] = useState<'all' | 'unread' | 'leads' | 'sent'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedThreadKey, setSelectedThreadKey] = useState<string | null>(null);

  // Reply state
  const [replyBody, setReplyBody] = useState('');
  const [replyCc, setReplyCc] = useState('');
  const [replyFromEmail, setReplyFromEmail] = useState(
    connection?.send_from_email || connection?.gmail_email || ''
  );
  const [showReplyCc, setShowReplyCc] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);

  // Compose modal state
  const [showCompose, setShowCompose] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeCc, setComposeCc] = useState('');
  const [composeFrom, setComposeFrom] = useState(
    connection?.send_from_email || connection?.gmail_email || ''
  );
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [sendingCompose, setSendingCompose] = useState(false);

  // Sync local form fields when connection row loads/updates
  useEffect(() => {
    if (!connection) return;
    setClientId(connection.google_client_id || '');
    setClientSecret(connection.google_client_secret || '');
    const defaultFrom = connection.send_from_email || connection.gmail_email || '';
    setSendFromEmail(defaultFrom);
    setReplyFromEmail((prev) => prev || defaultFrom);
    setComposeFrom((prev) => prev || defaultFrom);
    setDisplayName(connection.display_name || 'Reward Mate');
    setSignature(connection.signature || '');
    setTrackOpens(connection.track_read_receipts ?? true);
    setRequestMdn(connection.request_mdn_receipt ?? false);
    setAutoSync(connection.auto_sync_enabled ?? true);
    setSyncInterval(connection.sync_interval_minutes ?? 2);
    if (connection.gmail_email) {
      setShowSettings(false);
    }
  }, [connection?.gmail_email, connection?.updated_at]);

  // All available Send-From options (verified aliases + configured custom + primary gmail)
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
    if (connection?.send_from_email && !map.has(connection.send_from_email.toLowerCase())) {
      map.set(connection.send_from_email.toLowerCase(), {
        email: connection.send_from_email,
        displayName: 'Custom Send-From',
      });
    }
    return Array.from(map.values());
  }, [connection]);

  // Group messages into threads
  const threads = useMemo<EmailThread[]>(() => {
    const groups = new Map<string, AdminEmailMessage[]>();
    for (const msg of messages) {
      const key = msg.gmail_thread_id || `contact:${(msg.contact_email || msg.to_email || msg.from_email).toLowerCase()}`;
      const arr = groups.get(key) || [];
      arr.push(msg);
      groups.set(key, arr);
    }

    const result: EmailThread[] = [];
    for (const [key, list] of groups.entries()) {
      const chronological = [...list].sort(
        (a, b) => new Date(a.sent_at).getTime() - new Date(b.sent_at).getTime()
      );
      const latest = chronological[chronological.length - 1];
      const unreadCount = chronological.filter(
        (m) => m.direction === 'inbound' && !m.is_read_by_admin
      ).length;
      const maxOpens = chronological.reduce((max, m) => Math.max(max, m.open_count || 0), 0);
      const leadId = chronological.find((m) => m.lead_id)?.lead_id || null;
      const contactEmail =
        chronological.find((m) => m.contact_email)?.contact_email ||
        (latest.direction === 'outbound' ? latest.to_email : latest.from_email);

      result.push({
        key,
        threadId: latest.gmail_thread_id,
        contactEmail,
        subject: latest.subject || '(No Subject)',
        leadId,
        messages: chronological,
        latest,
        unreadCount,
        maxOpens,
      });
    }

    return result.sort(
      (a, b) => new Date(b.latest.sent_at).getTime() - new Date(a.latest.sent_at).getTime()
    );
  }, [messages]);

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return threads.filter((t) => {
      if (filterMode === 'unread' && t.unreadCount === 0) return false;
      if (filterMode === 'leads' && !t.leadId) return false;
      if (filterMode === 'sent' && !t.messages.some((m) => m.direction === 'outbound')) return false;
      if (!q) return true;
      return (
        t.contactEmail.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.messages.some(
          (m) =>
            (m.body_text || '').toLowerCase().includes(q) ||
            (m.from_email || '').toLowerCase().includes(q) ||
            (m.to_email || '').toLowerCase().includes(q)
        )
      );
    });
  }, [threads, filterMode, searchQuery]);

  const selectedThread = useMemo(
    () => threads.find((t) => t.key === selectedThreadKey) || null,
    [threads, selectedThreadKey]
  );

  // Auto-select first thread if none selected
  useEffect(() => {
    if (!selectedThreadKey && filteredThreads.length > 0) {
      setSelectedThreadKey(filteredThreads[0].key);
    }
  }, [filteredThreads.length, selectedThreadKey]);

  // Mark thread read when opened
  useEffect(() => {
    if (!selectedThread || selectedThread.unreadCount === 0) return;
    markEmailThreadRead({
      threadId: selectedThread.threadId,
      contactEmail: selectedThread.contactEmail,
    })
      .then(() => onMessagesChange())
      .catch(() => {});
  }, [selectedThread?.key, selectedThread?.unreadCount]);

  const totalUnread = useMemo(
    () => messages.filter((m) => m.direction === 'inbound' && !m.is_read_by_admin).length,
    [messages]
  );

  const redirectUri = getGmailRedirectUri();

  const handleCopyRedirectUri = () => {
    navigator.clipboard?.writeText(redirectUri).catch(() => {});
    setCopiedUri(true);
    toast.success('OAuth Redirect URI copied!');
    setTimeout(() => setCopiedUri(false), 2000);
  };

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSavingSettings(true);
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
      setReplyFromEmail(updated.send_from_email || updated.gmail_email || '');
      setComposeFrom(updated.send_from_email || updated.gmail_email || '');
      toast.success('Gmail & Send-From settings saved!');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save Gmail settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleConnectGmail = async () => {
    if (!clientId.trim() || !clientSecret.trim()) {
      toast.error('Please enter your Google Client ID and Client Secret first.');
      return;
    }
    setSavingSettings(true);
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
      setSavingSettings(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      const updated = await disconnectGmail();
      onConnectionChange(updated);
      setShowSettings(true);
      toast.success('Gmail account disconnected.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to disconnect Gmail.');
    }
  };

  const handleRefreshAliases = async () => {
    setRefreshingAliases(true);
    try {
      const res = await refreshGmailAliases();
      if (connection) {
        onConnectionChange({
          ...connection,
          send_from_aliases: res.aliases || [],
        });
      }
      toast.success(`Loaded ${res.aliases?.length || 0} verified Gmail Send-From address(es).`);
    } catch (err: any) {
      toast.error(err?.message || 'Could not refresh Gmail Send-From aliases.');
    } finally {
      setRefreshingAliases(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThread || !replyBody.trim() || sendingReply) return;
    setSendingReply(true);
    try {
      const cleanSubj = selectedThread.subject.toLowerCase().startsWith('re:')
        ? selectedThread.subject
        : `Re: ${selectedThread.subject}`;
      await sendGmailMessage({
        to: selectedThread.contactEmail,
        cc: replyCc.trim() || undefined,
        subject: cleanSubj,
        body_text: replyBody.trim(),
        send_from_email: replyFromEmail.trim() || sendFromEmail.trim() || connection?.gmail_email,
        display_name: displayName.trim() || connection?.display_name || 'Reward Mate',
        lead_id: selectedThread.leadId,
        thread_id: selectedThread.threadId,
        in_reply_to: selectedThread.latest.rfc_message_id || null,
      });
      setReplyBody('');
      setReplyCc('');
      setShowReplyCc(false);
      await onMessagesChange();
      toast.success(`Reply sent from ${replyFromEmail.trim() || connection?.send_from_email || connection?.gmail_email}!`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send reply.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleSendCompose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim() || !composeBody.trim() || sendingCompose) return;
    setSendingCompose(true);
    try {
      const res = await sendGmailMessage({
        to: composeTo.trim(),
        cc: composeCc.trim() || undefined,
        subject: composeSubject.trim() || '(No Subject)',
        body_text: composeBody.trim(),
        send_from_email: composeFrom.trim() || sendFromEmail.trim() || connection?.gmail_email,
        display_name: displayName.trim() || connection?.display_name || 'Reward Mate',
      });
      setShowCompose(false);
      setComposeTo('');
      setComposeCc('');
      setComposeSubject('');
      setComposeBody('');
      await onMessagesChange();
      if (res.message?.gmail_thread_id) {
        setSelectedThreadKey(res.message.gmail_thread_id);
      }
      toast.success(`Email sent from ${composeFrom.trim() || connection?.send_from_email || connection?.gmail_email}!`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send email.');
    } finally {
      setSendingCompose(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 font-sans text-left">
      {/* HEADER BAR */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center flex-wrap gap-2.5">
            <h1 className="text-2xl font-extrabold text-[#020202] tracking-tight">Gmail Inbox</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0052FF]/10 text-[#0052FF] px-2.5 py-0.5 text-[11px] font-bold">
              <Sparkles className="h-3 w-3" /> Admin Only
            </span>
            {isConnected ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-2.5 py-0.5 text-[11px] font-bold">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Connected: {connection?.gmail_email}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 px-2.5 py-0.5 text-[11px] font-bold">
                Not Connected
              </span>
            )}
          </div>
          <p className="text-xs text-[#3F3F3F] mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              {isConnected ? (
                <>
                  Sending from{' '}
                  <strong className="text-[#020202]">
                    {connection?.send_from_email || connection?.gmail_email}
                  </strong>
                </>
              ) : (
                'Connect Google Workspace / Gmail to sync replies in the background and email leads directly.'
              )}
            </span>
            {isConnected && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                <Clock className="h-3 w-3 text-[#0052FF]" />
                {connection?.auto_sync_enabled
                  ? `Background sync every ${connection.sync_interval_minutes || 2}m · Last synced ${formatRelativeTime(
                      connection.last_synced_at
                    )}`
                  : `Background sync paused · Last synced ${formatRelativeTime(
                      connection?.last_synced_at
                    )}`}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isConnected && (
            <button
              type="button"
              disabled={syncing}
              onClick={() => onSyncNow(false)}
              className="h-10 px-3.5 rounded-full bg-white border border-slate-200 hover:border-[#0052FF]/40 text-slate-700 hover:text-[#0052FF] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className={`h-10 px-3.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              showSettings
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:border-[#0052FF]/40'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            <span>{showSettings ? 'Hide Settings' : 'Gmail & Send-From Settings'}</span>
          </button>

          {isConnected && (
            <button
              type="button"
              onClick={() => {
                setComposeFrom(connection?.send_from_email || connection?.gmail_email || '');
                setShowCompose(true);
              }}
              className="h-10 px-5 rounded-full bg-[#0052FF] hover:bg-[#003ECC] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Compose</span>
            </button>
          )}
        </div>
      </div>

      {/* SETTINGS & SEND-FROM PANEL */}
      {showSettings && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white rounded-[14px] border border-slate-200/90 rm-card-shadow p-6 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-extrabold text-[#020202]">
                Gmail OAuth, Send-From Alias &amp; Background Sync
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Configure your Google OAuth credentials, choose which email address to send from, and control background syncing.
              </p>
            </div>
            {isConnected && (
              <button
                type="button"
                onClick={handleDisconnect}
                className="h-9 px-3.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
              >
                <Unplug className="h-3.5 w-3.5" /> Disconnect Gmail
              </button>
            )}
          </div>

          {/* Redirect URI helper */}
          <div className="rounded-xl bg-[#0052FF]/[0.04] border border-[#0052FF]/15 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0052FF]">
                Authorized Redirect URI (Google Cloud Console)
              </span>
              <button
                type="button"
                onClick={handleCopyRedirectUri}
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
            <p className="text-[11px] text-slate-600">
              In Google Cloud Console → <strong>APIs &amp; Services → Credentials</strong>, enable the{' '}
              <strong>Gmail API</strong>, create a Web Application OAuth Client ID, and add the URI above to Authorized Redirect URIs.
            </p>
          </div>

          {/* OAuth Credentials */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Google Client ID
              </label>
              <input
                type="text"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="1234567890-xxxx.apps.googleusercontent.com"
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Google Client Secret
              </label>
              <div className="relative">
                <input
                  type={showSecret ? 'text' : 'password'}
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                  placeholder="GOCSPX-..."
                  className="w-full h-10 pl-3.5 pr-10 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  title={showSecret ? 'Hide secret' : 'Show secret'}
                >
                  {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* SEND-FROM EMAIL CUSTOMIZATION */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-extrabold text-[#020202] uppercase tracking-wider">
                  Send-From Email Identity
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Pick any verified Gmail &ldquo;Send mail as&rdquo; alias or type a custom Send-From address. You can also switch it per email.
                </p>
              </div>
              {isConnected && (
                <button
                  type="button"
                  disabled={refreshingAliases}
                  onClick={handleRefreshAliases}
                  className="h-8 px-3 rounded-full bg-white border border-slate-200 hover:border-[#0052FF]/40 text-slate-700 hover:text-[#0052FF] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${refreshingAliases ? 'animate-spin' : ''}`} />
                  Refresh Gmail Aliases
                </button>
              )}
            </div>

            {sendFromOptions.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Verified Aliases:
                </span>
                {sendFromOptions.map((alias) => {
                  const active = sendFromEmail.trim().toLowerCase() === alias.email.toLowerCase();
                  return (
                    <button
                      key={alias.email}
                      type="button"
                      onClick={() => {
                        setSendFromEmail(alias.email);
                        if (alias.displayName && alias.displayName !== 'Custom Send-From') {
                          setDisplayName(alias.displayName);
                        }
                      }}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#0052FF] text-white border-[#0052FF] shadow-xs'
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Default Send-From Email Address
                </label>
                <input
                  type="email"
                  value={sendFromEmail}
                  onChange={(e) => setSendFromEmail(e.target.value)}
                  placeholder="partnerships@rewardmate.com.au"
                  className="w-full h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF]"
                />
                <p className="text-[10px] text-slate-500">
                  Tip: Make sure any alias is added under Gmail → Settings → Accounts → &ldquo;Send mail as&rdquo;.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Sender Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Daniel Proctor — Reward Mate"
                  className="w-full h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF]"
                />
              </div>
            </div>
          </div>

          {/* SIGNATURE & TOGGLES */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Email Signature (appended automatically)
              </label>
              <textarea
                rows={4}
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
                placeholder={'Best regards,\nDaniel Proctor\nReward Mate Australia · rewardmate.com.au'}
                className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
              />
            </div>

            <div className="space-y-3">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
                Read Receipts &amp; Background Sync
              </label>

              <label className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSync}
                  onChange={(e) => setAutoSync(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#0052FF]"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#020202]">
                      Sync Gmail Messages in Background
                    </span>
                    <select
                      value={syncInterval}
                      onChange={(e) => setSyncInterval(Number(e.target.value))}
                      onClick={(e) => e.stopPropagation()}
                      className="h-7 px-2 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700"
                    >
                      <option value={1}>Every 1 min</option>
                      <option value={2}>Every 2 min</option>
                      <option value={5}>Every 5 min</option>
                      <option value={10}>Every 10 min</option>
                    </select>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Silently fetches new inbox replies &amp; sent messages while you work anywhere in the Admin portal, and links them to Lead Pipeline contacts.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={trackOpens}
                  onChange={(e) => setTrackOpens(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#0052FF]"
                />
                <div>
                  <div className="text-xs font-bold text-[#020202]">
                    Track Email Opens (Read Receipts)
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Tracks when recipients open emails sent from Reward Mate and logs open timestamps.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requestMdn}
                  onChange={(e) => setRequestMdn(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#0052FF]"
                />
                <div>
                  <div className="text-xs font-bold text-[#020202]">
                    Request Formal MDN Read Receipt
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Adds the standard <code className="font-mono text-[10px]">Disposition-Notification-To</code> header for corporate mail clients.
                  </p>
                </div>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              disabled={savingSettings}
              onClick={handleConnectGmail}
              className="h-10 px-5 rounded-full bg-[#0052FF] hover:bg-[#003ECC] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
            >
              <Link2 className="h-4 w-4" />
              <span>{isConnected ? 'Reconnect Google / Refresh Permissions' : 'Connect Gmail Account'}</span>
            </button>

            <button
              type="submit"
              disabled={savingSettings}
              className="h-10 px-5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{savingSettings ? 'Saving...' : 'Save Settings'}</span>
            </button>
          </div>
        </form>
      )}

      {/* 2-PANE GMAIL INBOX */}
      <div className="bg-white rounded-[14px] border border-slate-200/90 rm-card-shadow overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[580px]">
        {/* LEFT PANE: THREAD LIST */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-100 flex flex-col bg-slate-50/40">
          <div className="p-3.5 border-b border-slate-100 bg-white space-y-2.5">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search email, subject, message..."
                className="w-full h-9 pl-9 pr-3 rounded-full bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
              />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { id: 'all', label: `All (${threads.length})` },
                  { id: 'unread', label: `Unread (${totalUnread})` },
                  { id: 'leads', label: 'Leads' },
                  { id: 'sent', label: 'Sent' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-all ${
                    filterMode === tab.id
                      ? 'bg-[#0052FF] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[560px] divide-y divide-slate-100">
            {filteredThreads.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <Inbox className="h-8 w-8 text-slate-300 mx-auto" />
                <div className="text-xs font-bold text-slate-600">
                  {isConnected ? 'No synced emails match this filter' : 'Connect Gmail to view synced emails'}
                </div>
                <p className="text-[11px] text-slate-400">
                  {isConnected
                    ? 'Click Sync Now or wait for background sync to pull recent Gmail threads.'
                    : 'Enter your Google Client ID & Secret above and click Connect Gmail Account.'}
                </p>
              </div>
            ) : (
              filteredThreads.map((thread) => {
                const isSelected = selectedThread?.key === thread.key;
                return (
                  <button
                    key={thread.key}
                    type="button"
                    onClick={() => setSelectedThreadKey(thread.key)}
                    className={`w-full text-left p-3.5 transition-colors cursor-pointer space-y-1 ${
                      isSelected
                        ? 'bg-[#0052FF]/[0.07] border-l-4 border-[#0052FF]'
                        : 'hover:bg-white bg-transparent border-l-4 border-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {thread.unreadCount > 0 && (
                          <span className="h-2 w-2 rounded-full bg-[#0052FF] shrink-0" />
                        )}
                        <span
                          className={`text-xs truncate ${
                            thread.unreadCount > 0
                              ? 'font-extrabold text-[#020202]'
                              : 'font-bold text-slate-700'
                          }`}
                        >
                          {thread.contactEmail}
                        </span>
                      </div>
                      <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                        {formatRelativeTime(thread.latest.sent_at)}
                      </span>
                    </div>

                    <div className="text-xs font-bold text-slate-800 truncate">{thread.subject}</div>
                    <p className="text-[11px] text-slate-500 line-clamp-1">
                      {thread.latest.snippet || thread.latest.body_text}
                    </p>

                    <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                      {thread.messages.length > 1 && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600 text-[9px] font-extrabold">
                          {thread.messages.length} msgs
                        </span>
                      )}
                      {thread.leadId && (
                        <span className="px-2 py-0.5 rounded-full bg-[#0052FF]/10 text-[#0052FF] text-[9px] font-extrabold">
                          CRM Lead
                        </span>
                      )}
                      {thread.maxOpens > 0 && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[9px] font-extrabold">
                          <Eye className="h-2.5 w-2.5" /> Opened {thread.maxOpens}×
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT PANE: THREAD MESSAGES & REPLY COMPOSER */}
        <div className="lg:col-span-8 flex flex-col bg-white">
          {!selectedThread ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-3">
              <div className="h-12 w-12 rounded-2xl bg-[#0052FF]/10 text-[#0052FF] flex items-center justify-center">
                <Mail className="h-6 w-6" />
              </div>
              <div className="text-sm font-extrabold text-[#020202]">Select an email thread</div>
              <p className="text-xs text-slate-500 max-w-sm">
                Read synced inbox replies, inspect open-tracking receipts, and reply using any configured Send-From address.
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-4 bg-slate-50/40">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-extrabold text-[#020202] truncate">
                      {selectedThread.subject}
                    </h3>
                    {selectedThread.leadId && (
                      <span className="px-2 py-0.5 rounded-full bg-[#0052FF]/10 text-[#0052FF] text-[10px] font-extrabold">
                        Linked to Lead Pipeline
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 font-medium mt-0.5">
                    Contact: <strong className="text-slate-700">{selectedThread.contactEmail}</strong> ·{' '}
                    {selectedThread.messages.length} message
                    {selectedThread.messages.length === 1 ? '' : 's'}
                  </div>
                </div>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4 max-h-[380px] bg-slate-50/30">
                {selectedThread.messages.map((m) => {
                  const isOut = m.direction === 'outbound';
                  return (
                    <div
                      key={m.id}
                      className={`rounded-2xl border p-4 space-y-2.5 ${
                        isOut
                          ? 'bg-[#0052FF]/[0.04] border-[#0052FF]/20 ml-4 sm:ml-10'
                          : 'bg-white border-slate-200/80 mr-4 sm:mr-10'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${
                              isOut
                                ? 'bg-[#0052FF] text-white'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {isOut ? 'Sent' : 'Received'}
                          </span>
                          <span className="font-bold text-slate-800">From: {m.from_email}</span>
                          {m.cc_email && (
                            <span className="text-slate-500">· Cc: {m.cc_email}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {isOut && m.tracking_id && (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                m.open_count > 0
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                              title={
                                m.last_opened_at
                                  ? `Last opened ${new Date(m.last_opened_at).toLocaleString('en-AU')}`
                                  : 'Open tracking active'
                              }
                            >
                              <Eye className="h-3 w-3" />
                              {m.open_count > 0
                                ? `Opened ${m.open_count}× (${formatRelativeTime(m.last_opened_at)})`
                                : 'Not opened yet'}
                            </span>
                          )}
                          <span className="text-slate-400 font-semibold">
                            {new Date(m.sent_at).toLocaleString('en-AU', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </div>

                      <div className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap break-words">
                        {m.body_text || m.snippet || '(Empty message body)'}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quick Reply Composer with Inline Send-From Selector */}
              {isConnected && (
                <form
                  onSubmit={handleSendReply}
                  className="p-4 border-t border-slate-100 bg-white space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap flex-1 min-w-[220px]">
                      <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 shrink-0">
                        Send From:
                      </label>
                      <input
                        list="rm-gmail-send-from-list"
                        type="email"
                        value={replyFromEmail}
                        onChange={(e) => setReplyFromEmail(e.target.value)}
                        placeholder={connection?.send_from_email || connection?.gmail_email}
                        className="h-8 px-3 rounded-full bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#0052FF] min-w-[220px]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowReplyCc((v) => !v)}
                      className="text-[11px] font-bold text-[#0052FF] hover:underline cursor-pointer"
                    >
                      {showReplyCc ? 'Hide CC' : '+ Add CC'}
                    </button>
                  </div>

                  {showReplyCc && (
                    <input
                      type="text"
                      value={replyCc}
                      onChange={(e) => setReplyCc(e.target.value)}
                      placeholder="cc@example.com (comma separated)"
                      className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0052FF]"
                    />
                  )}

                  <textarea
                    rows={3}
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder={`Reply to ${selectedThread.contactEmail}...`}
                    className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white resize-none"
                  />

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] text-slate-400 font-medium">
                      {trackOpens ? 'Open tracking enabled' : 'Open tracking off'}
                      {signature.trim() ? ' · Signature attached' : ''}
                    </span>
                    <button
                      type="submit"
                      disabled={sendingReply || !replyBody.trim()}
                      className="h-9 px-5 rounded-full bg-[#0052FF] hover:bg-[#003ECC] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{sendingReply ? 'Sending...' : 'Send Reply'}</span>
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>

      {/* Shared datalist for Send-From autocomplete */}
      <datalist id="rm-gmail-send-from-list">
        {sendFromOptions.map((a) => (
          <option key={a.email} value={a.email}>
            {a.displayName ? `${a.displayName} (${a.email})` : a.email}
          </option>
        ))}
      </datalist>

      {/* COMPOSE MODAL */}
      {showCompose && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#020202]">Compose Gmail Message</h3>
                <p className="text-[11px] text-slate-500">
                  Send directly from your connected Gmail account or any verified Send-From alias.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCompose(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <form onSubmit={handleSendCompose} className="p-6 space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Send From Email
                </label>
                <input
                  list="rm-gmail-send-from-list"
                  type="email"
                  required
                  value={composeFrom}
                  onChange={(e) => setComposeFrom(e.target.value)}
                  placeholder="partnerships@rewardmate.com.au"
                  className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    To *
                  </label>
                  <input
                    type="email"
                    required
                    value={composeTo}
                    onChange={(e) => setComposeTo(e.target.value)}
                    placeholder="founder@brand.com.au"
                    className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    CC (Optional)
                  </label>
                  <input
                    type="text"
                    value={composeCc}
                    onChange={(e) => setComposeCc(e.target.value)}
                    placeholder="team@rewardmate.com.au"
                    className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Subject *
                </label>
                <input
                  type="text"
                  required
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  placeholder="Partnership with Reward Mate Australia"
                  className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Message *
                </label>
                <textarea
                  rows={6}
                  required
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  placeholder="Write your email..."
                  className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-200 font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCompose(false)}
                  className="h-10 px-4 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingCompose}
                  className="h-10 px-5 rounded-full bg-[#0052FF] hover:bg-[#003ECC] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{sendingCompose ? 'Sending...' : 'Send Email'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
