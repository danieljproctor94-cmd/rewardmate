import { supabase, isSupabaseConfigured } from '../supabaseClient';

export interface GmailAlias {
  email: string;
  displayName?: string;
  isDefault?: boolean;
}

export interface AdminGmailConnection {
  id: string;
  google_client_id: string;
  google_client_secret: string;
  gmail_email: string;
  send_from_email: string;
  send_from_aliases: GmailAlias[];
  display_name: string;
  access_token: string;
  refresh_token: string;
  token_expires_at: string | null;
  scopes: string;
  signature: string;
  track_read_receipts: boolean;
  request_mdn_receipt: boolean;
  auto_sync_enabled: boolean;
  sync_interval_minutes: number;
  connected_at: string | null;
  last_synced_at: string | null;
  updated_at?: string;
}

export interface AdminEmailMessage {
  id: string;
  lead_id: string | null;
  contact_email: string;
  direction: 'inbound' | 'outbound';
  gmail_message_id: string | null;
  gmail_thread_id: string | null;
  rfc_message_id: string | null;
  from_email: string;
  to_email: string;
  cc_email: string;
  subject: string;
  body_text: string;
  body_html: string;
  snippet: string;
  tracking_id: string | null;
  open_count: number;
  first_opened_at: string | null;
  last_opened_at: string | null;
  open_events: Array<{ at: string; ua?: string }>;
  status: string;
  is_read_by_admin: boolean;
  sent_from_dashboard: boolean;
  sent_at: string;
  created_at: string;
}

export const GMAIL_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.settings.basic',
].join(' ');

const OAUTH_STATE_KEY = 'rm_gmail_oauth_state';

export function getGmailRedirectUri(): string {
  if (typeof window === 'undefined') {
    return 'https://app.rewardmate.com.au/api/gmail/oauth/callback';
  }
  return `${window.location.origin}/api/gmail/oauth/callback`;
}

export function buildGmailOAuthUrl(clientId: string): string {
  const state =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  try {
    sessionStorage.setItem(OAUTH_STATE_KEY, state);
  } catch {
    // ignore storage quota
  }

  const params = new URLSearchParams({
    client_id: clientId.trim(),
    redirect_uri: getGmailRedirectUri(),
    response_type: 'code',
    scope: GMAIL_OAUTH_SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export function verifyGmailOAuthState(incomingState: string | null): boolean {
  if (!incomingState) return true;
  try {
    const expected = sessionStorage.getItem(OAUTH_STATE_KEY);
    sessionStorage.removeItem(OAUTH_STATE_KEY);
    if (!expected) return true;
    return expected === incomingState;
  } catch {
    return true;
  }
}

async function getAccessToken(): Promise<string> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) {
    throw new Error('Your admin session expired. Please sign in again.');
  }
  return data.session.access_token;
}

async function callGmailWorker<T = any>(path: string, payload: Record<string, unknown> = {}): Promise<T> {
  const token = await getAccessToken();

  const tryFetch = async (url: string) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { isHtmlFallback: true as const, res, json: null };
    }
    const json = await res.json().catch(() => ({}));
    return { isHtmlFallback: false as const, res, json };
  };

  let attempt = await tryFetch(path);

  // If running under pure Vite dev server (no Cloudflare Worker middleware), fallback to live worker
  if (
    attempt.isHtmlFallback &&
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    attempt = await tryFetch(`https://app.rewardmate.com.au${path}`);
  }

  if (attempt.isHtmlFallback) {
    throw new Error('Gmail API endpoint is unavailable on this host.');
  }

  if (!attempt.res.ok || attempt.json?.ok === false) {
    throw new Error(attempt.json?.error || `Gmail request failed (${attempt.res.status})`);
  }

  return attempt.json as T;
}

export async function getGmailConnection(): Promise<AdminGmailConnection | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('admin_gmail_connections')
    .select('*')
    .eq('id', 'primary')
    .maybeSingle();

  if (error) {
    console.warn('Could not load Gmail connection:', error.message);
    return null;
  }
  if (!data) return null;
  return {
    ...data,
    send_from_aliases: Array.isArray(data.send_from_aliases) ? data.send_from_aliases : [],
  } as AdminGmailConnection;
}

export async function saveGmailSettings(
  patch: Partial<
    Pick<
      AdminGmailConnection,
      | 'google_client_id'
      | 'google_client_secret'
      | 'send_from_email'
      | 'display_name'
      | 'signature'
      | 'track_read_receipts'
      | 'request_mdn_receipt'
      | 'auto_sync_enabled'
      | 'sync_interval_minutes'
    >
  >
): Promise<AdminGmailConnection> {
  const { data, error } = await supabase
    .from('admin_gmail_connections')
    .upsert(
      {
        id: 'primary',
        ...patch,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single();

  if (error) throw new Error(error.message || 'Failed to save Gmail settings.');
  return {
    ...data,
    send_from_aliases: Array.isArray(data.send_from_aliases) ? data.send_from_aliases : [],
  } as AdminGmailConnection;
}

export async function disconnectGmail(): Promise<AdminGmailConnection> {
  const { data, error } = await supabase
    .from('admin_gmail_connections')
    .update({
      gmail_email: '',
      access_token: '',
      refresh_token: '',
      token_expires_at: null,
      connected_at: null,
      send_from_aliases: [],
      updated_at: new Date().toISOString(),
    })
    .eq('id', 'primary')
    .select('*')
    .single();

  if (error) throw new Error(error.message || 'Failed to disconnect Gmail.');
  return {
    ...data,
    send_from_aliases: [],
  } as AdminGmailConnection;
}

export async function exchangeGmailOAuthCode(code: string): Promise<{
  ok: boolean;
  gmail_email: string;
  send_from_email: string;
  aliases: GmailAlias[];
}> {
  return callGmailWorker('/api/gmail/oauth/exchange', {
    code,
    redirect_uri: getGmailRedirectUri(),
  });
}

export async function refreshGmailAliases(): Promise<{
  ok: boolean;
  aliases: GmailAlias[];
  send_from_email: string;
}> {
  return callGmailWorker('/api/gmail/aliases', {});
}

export async function sendGmailMessage(params: {
  to: string;
  cc?: string;
  subject: string;
  body_text: string;
  send_from_email?: string;
  display_name?: string;
  lead_id?: string | null;
  thread_id?: string | null;
  in_reply_to?: string | null;
  track_read_receipts?: boolean;
  request_mdn_receipt?: boolean;
}): Promise<{ ok: boolean; message: AdminEmailMessage }> {
  return callGmailWorker('/api/gmail/send', params);
}

export async function syncGmailInbox(): Promise<{
  ok: boolean;
  synced: number;
  new_inbound: number;
  last_synced_at: string;
}> {
  return callGmailWorker('/api/gmail/sync', {});
}

export async function getAdminEmailMessages(opts?: {
  contactEmail?: string;
  leadId?: string;
  limit?: number;
}): Promise<AdminEmailMessage[]> {
  if (!isSupabaseConfigured) return [];

  let query = supabase
    .from('admin_email_messages')
    .select('*')
    .neq('status', 'archived_historical')
    .order('sent_at', { ascending: false })
    .limit(opts?.limit || 250);

  if (opts?.contactEmail) {
    query = query.ilike('contact_email', opts.contactEmail.trim());
  } else if (opts?.leadId) {
    query = query.eq('lead_id', opts.leadId);
  }

  const { data, error } = await query;
  if (error) {
    console.warn('Could not load admin email messages:', error.message);
    return [];
  }
  return (data || []) as AdminEmailMessage[];
}

export async function markEmailThreadRead(opts: {
  threadId?: string | null;
  contactEmail?: string;
}): Promise<void> {
  if (!isSupabaseConfigured) return;
  let query = supabase
    .from('admin_email_messages')
    .update({ is_read_by_admin: true })
    .eq('direction', 'inbound')
    .eq('is_read_by_admin', false);

  if (opts.threadId) {
    query = query.eq('gmail_thread_id', opts.threadId);
  } else if (opts.contactEmail) {
    query = query.ilike('contact_email', opts.contactEmail);
  } else {
    return;
  }

  await query;
}

export interface AdminEmailTemplate {
  id: string;
  name: string;
  category: 'all' | 'lead' | 'brand';
  subject: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export function applyEmailTemplate(
  template: Pick<AdminEmailTemplate, 'subject' | 'body'>,
  vars: { companyName?: string; contactName?: string; email?: string }
): { subject: string; body: string } {
  const company = (vars.companyName || 'your team').trim();
  const contact = (vars.contactName || 'there').trim();
  const email = (vars.email || '').trim();
  const replace = (str: string) =>
    str
      .replace(/\{\{\s*company_name\s*\}\}/gi, company)
      .replace(/\{\{\s*contact_name\s*\}\}/gi, contact)
      .replace(/\{\{\s*email\s*\}\}/gi, email);
  return {
    subject: replace(template.subject),
    body: replace(template.body),
  };
}

export async function getAdminEmailTemplates(): Promise<AdminEmailTemplate[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('admin_email_templates')
    .select('*')
    .order('category', { ascending: true })
    .order('name', { ascending: true });
  if (error) {
    console.warn('Could not load email templates:', error.message);
    return [];
  }
  return (data || []) as AdminEmailTemplate[];
}

export async function saveAdminEmailTemplate(tpl: {
  id?: string;
  name: string;
  category: 'all' | 'lead' | 'brand';
  subject: string;
  body: string;
}): Promise<AdminEmailTemplate> {
  const now = new Date().toISOString();
  if (tpl.id) {
    const { data, error } = await supabase
      .from('admin_email_templates')
      .update({
        name: tpl.name.trim(),
        category: tpl.category,
        subject: tpl.subject.trim(),
        body: tpl.body.trim(),
        updated_at: now,
      })
      .eq('id', tpl.id)
      .select('*')
      .single();
    if (error) throw new Error(error.message || 'Failed to update template.');
    return data as AdminEmailTemplate;
  }

  const { data, error } = await supabase
    .from('admin_email_templates')
    .insert({
      name: tpl.name.trim(),
      category: tpl.category,
      subject: tpl.subject.trim(),
      body: tpl.body.trim(),
      updated_at: now,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message || 'Failed to create template.');
  return data as AdminEmailTemplate;
}

export async function deleteAdminEmailTemplate(id: string): Promise<void> {
  const { error } = await supabase.from('admin_email_templates').delete().eq('id', id);
  if (error) throw new Error(error.message || 'Failed to delete template.');
}

/**
 * Returns true ONLY if an inbound email is a future reply to a Lead or Brand
 * that Admin initiated a conversation with inside Reward Mate first.
 */
export function isReplyToPlatformMessage(
  inbound: AdminEmailMessage,
  allMessages: AdminEmailMessage[],
  connectedAt?: string | null
): boolean {
  if (inbound.direction !== 'inbound' || inbound.status === 'archived_historical') {
    return false;
  }
  const replyMs = new Date(inbound.sent_at).getTime();
  if (connectedAt && replyMs < new Date(connectedAt).getTime()) {
    return false;
  }
  const senderLower = (inbound.contact_email || inbound.from_email || '').trim().toLowerCase();
  return allMessages.some((out) => {
    if (out.direction !== 'outbound' || !out.sent_from_dashboard) return false;
    const outMs = new Date(out.sent_at).getTime();
    if (replyMs < outMs) return false;
    if (inbound.gmail_thread_id && out.gmail_thread_id && inbound.gmail_thread_id === out.gmail_thread_id) {
      return true;
    }
    const targetLower = (out.contact_email || out.to_email || '').trim().toLowerCase();
    return Boolean(senderLower && targetLower && senderLower === targetLower);
  });
}

export async function markEmailMessageRead(id: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase
    .from('admin_email_messages')
    .update({ is_read_by_admin: true })
    .eq('id', id);
}

export async function markAllAdminEmailsRead(): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase
    .from('admin_email_messages')
    .update({ is_read_by_admin: true })
    .eq('direction', 'inbound')
    .eq('is_read_by_admin', false);
}

export function subscribeToAdminEmails(
  onChange: () => void,
  onOpened?: (msg: AdminEmailMessage) => void
): () => void {
  if (!isSupabaseConfigured) return () => {};
  const channel = supabase
    .channel('admin_email_messages_live')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'admin_email_messages' },
      (payload: any) => {
        if (
          onOpened &&
          payload?.eventType === 'UPDATE' &&
          payload?.new?.direction === 'outbound' &&
          Number(payload?.new?.open_count || 0) > Number(payload?.old?.open_count || 0)
        ) {
          onOpened(payload.new as AdminEmailMessage);
        }
        onChange();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
