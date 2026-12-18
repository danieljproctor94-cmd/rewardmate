import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCheck,
  Clock,
  Eye,
  FileText,
  Mail,
  RefreshCw,
  Send,
  Settings,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  applyEmailTemplate,
  isReplyToPlatformMessage,
  markEmailThreadRead,
  sendGmailMessage,
} from '../../lib/gmailApi';
import type {
  AdminEmailMessage,
  AdminEmailTemplate,
  AdminGmailConnection,
} from '../../lib/gmailApi';

interface ContactEmailThreadPanelProps {
  audience: 'lead' | 'brand' | 'affiliate';
  companyName: string;
  contactName: string;
  /** Primary & optional alternate email addresses added on this Lead or Brand */
  recipientEmails: string[];
  leadId?: string | null;
  connection: AdminGmailConnection | null;
  allMessages: AdminEmailMessage[];
  templates: AdminEmailTemplate[];
  syncing: boolean;
  onSyncNow: (silent?: boolean) => Promise<void>;
  onMessagesChange: () => Promise<void>;
  onAfterSend?: () => Promise<void> | void;
  onOpenTemplates: () => void;
  onOpenGmailSettings: () => void;
}

function formatShortTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
}

export function ContactEmailThreadPanel({
  audience,
  companyName,
  contactName,
  recipientEmails,
  leadId,
  connection,
  allMessages,
  templates,
  syncing,
  onSyncNow,
  onMessagesChange,
  onAfterSend,
  onOpenTemplates,
  onOpenGmailSettings,
}: ContactEmailThreadPanelProps) {
  const isConnected = Boolean(connection?.gmail_email);

  const uniqueRecipients = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const raw of recipientEmails) {
      const clean = (raw || '').trim();
      if (!clean) continue;
      const lower = clean.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        list.push(clean);
      }
    }
    return list;
  }, [recipientEmails]);

  const recipientSet = useMemo(
    () => new Set(uniqueRecipients.map((e) => e.toLowerCase())),
    [uniqueRecipients]
  );

  const defaultSendFrom = connection?.send_from_email || connection?.gmail_email || '';
  const [toEmail, setToEmail] = useState(uniqueRecipients[0] || '');
  const [fromEmail, setFromEmail] = useState(defaultSendFrom);
  const [ccEmail, setCcEmail] = useState('');
  const [showCc, setShowCc] = useState(false);
  const [subject, setSubject] = useState(`Reward Mate Australia — ${companyName}`);
  const [body, setBody] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [trackReadReceipt, setTrackReadReceipt] = useState(connection?.track_read_receipts ?? true);
  const [requestMdn, setRequestMdn] = useState(connection?.request_mdn_receipt ?? false);
  const [expandedReceiptId, setExpandedReceiptId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    setToEmail(uniqueRecipients[0] || '');
    setSubject(`Reward Mate Australia — ${companyName}`);
    setBody('');
    setSelectedTemplateId('');
    setCcEmail('');
    setShowCc(false);
    setExpandedReceiptId(null);
  }, [uniqueRecipients.join('|'), companyName]);

  useEffect(() => {
    if (defaultSendFrom && !fromEmail) {
      setFromEmail(defaultSendFrom);
    }
    if (connection) {
      setTrackReadReceipt(connection.track_read_receipts ?? true);
      setRequestMdn(connection.request_mdn_receipt ?? false);
    }
  }, [defaultSendFrom, connection?.track_read_receipts, connection?.request_mdn_receipt]);

  // Only show emails sent from Reward Mate + actual future replies to them
  const threadMessages = useMemo(() => {
    return allMessages
      .filter((m) => {
        if (m.status === 'archived_historical') return false;
        const isPlatformOutbound = m.direction === 'outbound' && m.sent_from_dashboard;
        const isVerifiedReply = isReplyToPlatformMessage(m, allMessages, connection?.connected_at);
        if (!isPlatformOutbound && !isVerifiedReply) return false;
        if (leadId && m.lead_id && m.lead_id === leadId) return true;
        const c = (m.contact_email || '').toLowerCase();
        const f = (m.from_email || '').toLowerCase();
        const t = (m.to_email || '').toLowerCase();
        return recipientSet.has(c) || recipientSet.has(f) || recipientSet.has(t);
      })
      .sort((a, b) => new Date(a.sent_at).getTime() - new Date(b.sent_at).getTime());
  }, [allMessages, leadId, recipientSet, connection?.connected_at]);

  const unreadCount = useMemo(
    () => threadMessages.filter((m) => m.direction === 'inbound' && !m.is_read_by_admin).length,
    [threadMessages]
  );

  // Auto-mark unread inbound replies from this contact as read when drawer is viewed
  useEffect(() => {
    if (unreadCount === 0) return;
    const emailsToMark = Array.from(recipientSet);
    Promise.all(emailsToMark.map((email) => markEmailThreadRead({ contactEmail: email })))
      .then(() => onMessagesChange())
      .catch(() => {});
  }, [unreadCount, recipientSet]);

  // Sort templates so relevant audience templates appear first
  const sortedTemplates = useMemo(() => {
    return [...templates].sort((a, b) => {
      const score = (c: string) => {
        if (audience === 'affiliate') return c === 'all' ? 0 : 1;
        return c === audience ? 0 : c === 'all' ? 1 : 2;
      };
      const diff = score(a.category) - score(b.category);
      return diff !== 0 ? diff : a.name.localeCompare(b.name);
    });
  }, [templates, audience]);

  const sendFromAliases = useMemo(() => {
    const set = new Set<string>();
    if (connection?.send_from_email) set.add(connection.send_from_email);
    if (connection?.gmail_email) set.add(connection.gmail_email);
    for (const a of connection?.send_from_aliases || []) {
      if (a.email) set.add(a.email);
    }
    return Array.from(set);
  }, [connection]);

  const handleSelectTemplate = (tplId: string) => {
    setSelectedTemplateId(tplId);
    const tpl = templates.find((t) => t.id === tplId);
    if (!tpl) return;
    const filled = applyEmailTemplate(tpl, {
      companyName,
      contactName: contactName || companyName,
      email: toEmail,
    });
    setSubject(filled.subject);
    setBody(filled.body);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toEmail.trim() || !body.trim() || sending) return;
    setSending(true);
    try {
      const latestMsg = threadMessages[threadMessages.length - 1];
      await sendGmailMessage({
        to: toEmail.trim(),
        cc: ccEmail.trim() || undefined,
        subject: subject.trim() || `Reward Mate Australia — ${companyName}`,
        body_text: body.trim(),
        send_from_email: fromEmail.trim() || defaultSendFrom || undefined,
        display_name: connection?.display_name || 'Reward Mate',
        lead_id: leadId || null,
        thread_id: latestMsg?.gmail_thread_id || null,
        in_reply_to: latestMsg?.rfc_message_id || null,
        track_read_receipts: trackReadReceipt,
        request_mdn_receipt: requestMdn,
      });
      setBody('');
      setSelectedTemplateId('');
      setCcEmail('');
      setShowCc(false);
      await onMessagesChange();
      if (onAfterSend) await onAfterSend();
      toast.success(`Email sent to ${toEmail.trim()}!`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send email.');
    } finally {
      setSending(false);
    }
  };

  const datalistId = `rm-send-from-${audience}-${companyName.replace(/[^a-z0-9]/gi, '').slice(0, 12)}`;

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden space-y-0">
      {/* Header Bar */}
      <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Mail className="h-4 w-4 text-[#0052FF] shrink-0" />
          <span className="text-xs font-extrabold text-[#020202]">
            Email Thread ({threadMessages.length})
          </span>
          {isConnected ? (
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              Gmail Synced
            </span>
          ) : (
            <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
              Gmail Not Connected
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenTemplates}
            className="h-7 px-2.5 rounded-full bg-white border border-slate-200 hover:border-[#0052FF]/40 text-[10px] font-bold text-slate-700 hover:text-[#0052FF] inline-flex items-center gap-1 cursor-pointer"
          >
            <FileText className="h-3 w-3" /> Templates
          </button>
          {isConnected && (
            <button
              type="button"
              disabled={syncing}
              onClick={() => onSyncNow(false)}
              className="h-7 px-2.5 rounded-full bg-white border border-slate-200 hover:border-[#0052FF]/40 text-[10px] font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              title="Sync replies now"
            >
              <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} /> Sync
            </button>
          )}
          <button
            type="button"
            onClick={onOpenGmailSettings}
            className="h-7 px-2.5 rounded-full bg-white border border-slate-200 hover:border-[#0052FF]/40 text-[10px] font-bold text-slate-600 inline-flex items-center gap-1 cursor-pointer"
            title="Gmail & Send-From Settings"
          >
            <Settings className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Thread History */}
      <div className="p-3.5 max-h-64 overflow-y-auto space-y-2.5 bg-slate-50/40 border-b border-slate-100">
        {threadMessages.length === 0 ? (
          <div className="py-6 text-center space-y-1">
            <p className="text-xs font-bold text-slate-500">
              No emails exchanged with {uniqueRecipients[0] || companyName} yet
            </p>
            <p className="text-[11px] text-slate-400">
              Pick a template below or write a message — replies will sync here automatically.
            </p>
          </div>
        ) : (
          threadMessages.map((m) => {
            const isOut = m.direction === 'outbound';
            return (
              <div
                key={m.id}
                className={`rounded-xl border p-3 space-y-1 text-xs ${
                  isOut
                    ? 'bg-[#0052FF]/[0.05] border-[#0052FF]/20 ml-5'
                    : 'bg-white border-slate-200 mr-5 shadow-2xs'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 rounded font-extrabold uppercase text-[9px] shrink-0 ${
                        isOut ? 'bg-[#0052FF] text-white' : 'bg-emerald-600 text-white'
                      }`}
                    >
                      {isOut ? 'Sent' : 'Reply'}
                    </span>
                    <span className="font-bold text-slate-700 truncate">
                      {isOut ? `From ${m.from_email}` : m.from_email}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isOut && m.tracking_id && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedReceiptId((cur) => (cur === m.id ? null : m.id))
                        }
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-extrabold cursor-pointer transition-colors ${
                          m.open_count > 0
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-500 border border-slate-200/70 hover:bg-slate-200/60'
                        }`}
                        title={
                          m.open_count > 0 && m.last_opened_at
                            ? `Read ${m.open_count}× · Last opened ${new Date(m.last_opened_at).toLocaleString('en-AU')} (click for details)`
                            : 'Read receipt active — not opened yet'
                        }
                      >
                        {m.open_count > 0 ? (
                          <>
                            <CheckCheck className="h-3 w-3 text-emerald-600" />
                            <span>
                              Read{m.open_count > 1 ? ` · ${m.open_count}×` : ''}
                            </span>
                          </>
                        ) : (
                          <>
                            <Check className="h-2.5 w-2.5" />
                            <span>Unread</span>
                          </>
                        )}
                      </button>
                    )}
                    <span className="text-slate-400 font-semibold">{formatShortTime(m.sent_at)}</span>
                  </div>
                </div>

                {/* Expandable Read Receipt Timeline */}
                {isOut && m.tracking_id && expandedReceiptId === m.id && (
                  <div className="rounded-lg bg-white/90 border border-slate-200/80 p-2.5 text-[10px] space-y-1">
                    <div className="flex items-center justify-between font-extrabold text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3 w-3 text-[#0052FF]" /> Read Receipt Details
                      </span>
                      <span className={m.open_count > 0 ? 'text-emerald-600' : 'text-slate-400'}>
                        {m.open_count > 0 ? `Opened ${m.open_count} time${m.open_count === 1 ? '' : 's'}` : 'Not opened yet'}
                      </span>
                    </div>
                    {m.first_opened_at && (
                      <div className="text-slate-600 flex items-center gap-1.5">
                        <Clock className="h-2.5 w-2.5 text-slate-400" />
                        <span>
                          First read:{' '}
                          <strong>
                            {new Date(m.first_opened_at).toLocaleString('en-AU', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </strong>
                        </span>
                      </div>
                    )}
                    {m.last_opened_at && m.open_count > 1 && (
                      <div className="text-slate-600 flex items-center gap-1.5">
                        <Clock className="h-2.5 w-2.5 text-slate-400" />
                        <span>
                          Last read:{' '}
                          <strong>
                            {new Date(m.last_opened_at).toLocaleString('en-AU', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </strong>
                        </span>
                      </div>
                    )}
                    {Array.isArray(m.open_events) && m.open_events.length > 0 && (
                      <div className="pt-1 border-t border-slate-100 space-y-0.5 max-h-20 overflow-y-auto">
                        {m.open_events.slice(-5).reverse().map((ev, idx) => (
                          <div key={`${ev.at}-${idx}`} className="text-[9px] text-slate-500 flex items-center justify-between gap-2">
                            <span>Opened</span>
                            <span className="font-mono">
                              {new Date(ev.at).toLocaleString('en-AU', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit',
                              })}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                <div className="font-bold text-[#020202] text-[11px]">{m.subject}</div>
                <p className="text-[11px] text-slate-700 leading-relaxed whitespace-pre-wrap break-words">
                  {m.body_text || m.snippet}
                </p>
              </div>
            );
          })
        )}
      </div>

      {/* Composer */}
      {!isConnected ? (
        <div className="p-4 bg-amber-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-700">
            <strong className="text-[#020202]">Connect Gmail</strong> to send templated emails and receive replies directly inside Leads &amp; Brands.
          </div>
          <button
            type="button"
            onClick={onOpenGmailSettings}
            className="h-8 px-4 rounded-full bg-[#0052FF] hover:bg-[#003ECC] text-white text-[11px] font-bold cursor-pointer shrink-0"
          >
            Connect Gmail
          </button>
        </div>
      ) : (
        <form onSubmit={handleSend} className="p-4 space-y-2.5 text-xs bg-white">
          {/* Template Picker */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedTemplateId}
              onChange={(e) => handleSelectTemplate(e.target.value)}
              className="flex-1 min-w-[180px] h-8 px-3 rounded-lg bg-[#0052FF]/[0.05] border border-[#0052FF]/20 text-[11px] font-bold text-[#0052FF] focus:outline-none focus:border-[#0052FF] cursor-pointer"
            >
              <option value="">Insert Email Template...</option>
              {sortedTemplates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  [{tpl.category === 'all' ? 'General' : tpl.category === 'lead' ? 'Lead' : 'Brand'}]{' '}
                  {tpl.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowCc((v) => !v)}
              className="text-[11px] font-bold text-slate-500 hover:text-[#0052FF] cursor-pointer px-1"
            >
              {showCc ? 'Hide CC' : '+ CC'}
            </button>
          </div>

          {/* To & Send From Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="space-y-0.5">
              <label className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
                To Email
              </label>
              {uniqueRecipients.length > 1 ? (
                <select
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF]"
                >
                  {uniqueRecipients.map((addr) => (
                    <option key={addr} value={addr}>
                      {addr}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="email"
                  required
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                  placeholder="recipient@brand.com.au"
                  className="w-full h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF]"
                />
              )}
            </div>

            <div className="space-y-0.5">
              <label className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
                Send From
              </label>
              <input
                list={datalistId}
                type="email"
                value={fromEmail}
                onChange={(e) => setFromEmail(e.target.value)}
                placeholder={defaultSendFrom}
                className="w-full h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF]"
              />
              <datalist id={datalistId}>
                {sendFromAliases.map((addr) => (
                  <option key={addr} value={addr} />
                ))}
              </datalist>
            </div>
          </div>

          {showCc && (
            <input
              type="text"
              value={ccEmail}
              onChange={(e) => setCcEmail(e.target.value)}
              placeholder="CC: accounts@brand.com.au"
              className="w-full h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-medium text-slate-800 focus:outline-none focus:border-[#0052FF]"
            />
          )}

          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Email subject"
            className="w-full h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
          />

          <textarea
            rows={4}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={`Write an email to ${contactName || companyName} (or pick a template above)...`}
            className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white leading-relaxed"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={trackReadReceipt}
                  onChange={(e) => setTrackReadReceipt(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#0052FF]"
                />
                <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                <span>Read Receipt</span>
              </label>

              <label
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 cursor-pointer select-none"
                title="Adds Disposition-Notification-To header for formal corporate mail receipts"
              >
                <input
                  type="checkbox"
                  checked={requestMdn}
                  onChange={(e) => setRequestMdn(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#0052FF]"
                />
                <span>MDN Receipt</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={sending || !body.trim() || !toEmail.trim()}
              className="h-8 px-4 rounded-full bg-[#0052FF] hover:bg-[#003ECC] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="h-3 w-3" />
              {sending ? 'Sending...' : 'Send Email'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
