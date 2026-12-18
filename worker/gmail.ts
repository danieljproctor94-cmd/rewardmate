/// <reference types="@cloudflare/workers-types" />

export interface GmailWorkerEnv {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

const DEFAULT_SUPABASE_URL = 'https://hfgvggvbbtzroeidwhcu.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhmZ3ZnZ3ZiYnR6cm9laWR3aGN1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM0MTA0MDIsImV4cCI6MjA5ODk4NjQwMn0.jET7THDbxYsEzwe2KMjEAU_g8yf_ngAmEV5m9qy_z2o';

export const GMAIL_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// 1x1 transparent GIF (43 bytes)
const TRANSPARENT_GIF_BYTES = new Uint8Array([
  71, 73, 70, 56, 57, 97, 1, 0, 1, 0, 128, 0, 0, 0, 0, 0,
  255, 255, 255, 33, 249, 4, 1, 0, 0, 0, 0, 44, 0, 0, 0, 0,
  1, 0, 1, 0, 0, 2, 2, 68, 1, 0, 59,
]);

interface GmailConnectionRow {
  id: string;
  google_client_id: string;
  google_client_secret: string;
  gmail_email: string;
  send_from_email: string;
  send_from_aliases: Array<{ email: string; displayName?: string; isDefault?: boolean }>;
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
}

function getSupabaseAuth(env: GmailWorkerEnv, bearerToken: string) {
  const baseUrl = env.SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const apiKey = env.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
  return {
    baseUrl,
    headers: {
      'Content-Type': 'application/json',
      apikey: apiKey,
      Authorization: `Bearer ${bearerToken}`,
    },
  };
}

async function sbRest<T = any>(
  env: GmailWorkerEnv,
  bearerToken: string,
  path: string,
  init?: RequestInit & { prefer?: string }
): Promise<{ ok: boolean; status: number; data: T }> {
  const { baseUrl, headers } = getSupabaseAuth(env, bearerToken);
  const reqHeaders: Record<string, string> = {
    ...headers,
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (init?.prefer) reqHeaders['Prefer'] = init.prefer;

  const res = await fetch(`${baseUrl}/rest/v1/${path}`, {
    ...init,
    headers: reqHeaders,
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { ok: res.ok, status: res.status, data };
}

async function fetchPrimaryConnection(
  env: GmailWorkerEnv,
  bearerToken: string
): Promise<GmailConnectionRow | null> {
  const { ok, data } = await sbRest<GmailConnectionRow[]>(
    env,
    bearerToken,
    'admin_gmail_connections?id=eq.primary&select=*'
  );
  if (!ok || !Array.isArray(data) || data.length === 0) return null;
  return data[0];
}

async function patchPrimaryConnection(
  env: GmailWorkerEnv,
  bearerToken: string,
  patch: Record<string, unknown>
): Promise<void> {
  await sbRest(env, bearerToken, 'admin_gmail_connections?id=eq.primary', {
    method: 'PATCH',
    body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
  });
}

async function ensureFreshAccessToken(
  env: GmailWorkerEnv,
  bearerToken: string,
  conn: GmailConnectionRow
): Promise<string> {
  const expiresAt = conn.token_expires_at ? new Date(conn.token_expires_at).getTime() : 0;
  if (conn.access_token && expiresAt > Date.now() + 90_000) {
    return conn.access_token;
  }

  if (!conn.refresh_token || !conn.google_client_id || !conn.google_client_secret) {
    if (conn.access_token) return conn.access_token;
    throw new Error('Gmail is not connected. Please connect your Gmail account first.');
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: conn.google_client_id,
      client_secret: conn.google_client_secret,
      refresh_token: conn.refresh_token,
      grant_type: 'refresh_token',
    }).toString(),
  });

  const tokenJson = (await tokenRes.json().catch(() => ({}))) as Record<string, any>;
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(
      tokenJson.error_description || tokenJson.error || 'Failed to refresh Gmail access token. Please reconnect Gmail.'
    );
  }

  const nextExpiry = new Date(Date.now() + Number(tokenJson.expires_in || 3500) * 1000).toISOString();
  await patchPrimaryConnection(env, bearerToken, {
    access_token: tokenJson.access_token,
    token_expires_at: nextExpiry,
  });

  return tokenJson.access_token as string;
}

async function fetchVerifiedSendAsAliases(
  accessToken: string,
  fallbackEmail: string
): Promise<Array<{ email: string; displayName?: string; isDefault?: boolean }>> {
  try {
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/settings/sendAs', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      return fallbackEmail ? [{ email: fallbackEmail, isDefault: true }] : [];
    }
    const json = (await res.json()) as { sendAs?: any[] };
    const list = (json.sendAs || [])
      .filter((a) => !a.verificationStatus || a.verificationStatus === 'accepted')
      .map((a) => ({
        email: String(a.sendAsEmail || '').trim(),
        displayName: String(a.displayName || '').trim() || undefined,
        isDefault: Boolean(a.isDefault),
      }))
      .filter((a) => Boolean(a.email));

    if (list.length === 0 && fallbackEmail) {
      return [{ email: fallbackEmail, isDefault: true }];
    }
    return list;
  } catch {
    return fallbackEmail ? [{ email: fallbackEmail, isDefault: true }] : [];
  }
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(data?: string): string {
  if (!data) return '';
  try {
    const normalized = data.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
    const binary = atob(normalized + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return '';
  }
}

function extractEmailAddress(headerVal: string): string {
  if (!headerVal) return '';
  const match = headerVal.match(/<([^>]+)>/);
  const raw = match ? match[1] : headerVal.split(',')[0] || headerVal;
  return raw.trim().toLowerCase();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractBodyFromPayload(payload: any): { text: string; html: string } {
  let text = '';
  let html = '';

  const walk = (part: any) => {
    if (!part) return;
    const mime = String(part.mimeType || '').toLowerCase();
    if (mime === 'text/plain' && part.body?.data && !text) {
      text = decodeBase64Url(part.body.data);
    } else if (mime === 'text/html' && part.body?.data && !html) {
      html = decodeBase64Url(part.body.data);
    }
    if (Array.isArray(part.parts)) {
      for (const child of part.parts) walk(child);
    }
  };

  walk(payload);

  if (!text && html) {
    text = html
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .trim();
  }

  return { text: text.slice(0, 20000), html: html.slice(0, 40000) };
}

function getHeader(headers: Array<{ name: string; value: string }>, name: string): string {
  const lower = name.toLowerCase();
  return headers.find((h) => h.name?.toLowerCase() === lower)?.value || '';
}

function extractBearer(request: Request): string | null {
  const auth = request.headers.get('authorization') || '';
  if (!auth.toLowerCase().startsWith('bearer ')) return null;
  return auth.slice(7).trim() || null;
}

export async function performGmailSync(
  env: GmailWorkerEnv,
  bearerToken: string
): Promise<{ synced: number; new_inbound: number; last_synced_at: string }> {
  const conn = await fetchPrimaryConnection(env, bearerToken);
  if (!conn || !conn.gmail_email || (!conn.access_token && !conn.refresh_token)) {
    throw new Error('Gmail account is not connected.');
  }

  const nowIso = new Date().toISOString();

  // Only sync replies to Leads & Brands that Admin has messaged from Reward Mate first
  const { data: platformSentRows } = await sbRest<
    Array<{
      gmail_thread_id: string | null;
      contact_email: string | null;
      to_email: string | null;
      lead_id: string | null;
      sent_at: string;
    }>
  >(
    env,
    bearerToken,
    'admin_email_messages?sent_from_dashboard=eq.true&select=gmail_thread_id,contact_email,to_email,lead_id,sent_at&order=sent_at.asc&limit=500'
  );

  const sentFromPlatform = platformSentRows || [];
  if (sentFromPlatform.length === 0) {
    // No emails have been sent from Reward Mate yet — do NOT pull historical/unrelated Gmail emails
    await patchPrimaryConnection(env, bearerToken, { last_synced_at: nowIso });
    return { synced: 0, new_inbound: 0, last_synced_at: nowIso };
  }

  const platformThreadIds = new Set<string>();
  const threadFirstSentMs = new Map<string, number>();
  const contactFirstSentMs = new Map<string, number>();
  const contactLeadId = new Map<string, string>();

  let earliestPlatformSendMs = Infinity;
  for (const row of sentFromPlatform) {
    const sentMs = row.sent_at ? new Date(row.sent_at).getTime() : 0;
    if (sentMs > 0 && sentMs < earliestPlatformSendMs) {
      earliestPlatformSendMs = sentMs;
    }
    if (row.gmail_thread_id) {
      platformThreadIds.add(row.gmail_thread_id);
      const prev = threadFirstSentMs.get(row.gmail_thread_id);
      if (prev === undefined || sentMs < prev) {
        threadFirstSentMs.set(row.gmail_thread_id, sentMs);
      }
    }
    const targetEmail = (row.contact_email || row.to_email || '').trim().toLowerCase();
    if (targetEmail) {
      const prev = contactFirstSentMs.get(targetEmail);
      if (prev === undefined || sentMs < prev) {
        contactFirstSentMs.set(targetEmail, sentMs);
      }
      if (row.lead_id && !contactLeadId.has(targetEmail)) {
        contactLeadId.set(targetEmail, row.lead_id);
      }
    }
  }

  const connectedAtMs = conn.connected_at ? new Date(conn.connected_at).getTime() : 0;
  const cutoffMs = Math.max(
    connectedAtMs,
    Number.isFinite(earliestPlatformSendMs) ? earliestPlatformSendMs : connectedAtMs
  );
  // Small 60s buffer for Gmail search granularity; exact timestamp check is enforced per message below
  const cutoffEpochSec = Math.max(0, Math.floor(cutoffMs / 1000) - 60);

  const accessToken = await ensureFreshAccessToken(env, bearerToken, conn);

  // Fetch ONLY future inbound messages received after Admin started messaging on Reward Mate
  const listUrl =
    'https://gmail.googleapis.com/gmail/v1/users/me/messages?q=' +
    encodeURIComponent(`in:inbox after:${cutoffEpochSec}`) +
    '&maxResults=40';

  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const listJson = (await listRes.json().catch(() => ({}))) as { messages?: Array<{ id: string }>; error?: any };
  if (!listRes.ok) {
    throw new Error(listJson.error?.message || 'Gmail API sync request failed.');
  }

  const messageRefs = listJson.messages || [];

  if (messageRefs.length === 0) {
    await patchPrimaryConnection(env, bearerToken, { last_synced_at: nowIso });
    return { synced: 0, new_inbound: 0, last_synced_at: nowIso };
  }

  // Check existing gmail_message_ids to avoid re-fetching already stored messages
  const { data: existingRows } = await sbRest<Array<{ gmail_message_id: string }>>(
    env,
    bearerToken,
    'admin_email_messages?select=gmail_message_id&order=sent_at.desc&limit=500'
  );
  const existingIds = new Set((existingRows || []).map((r) => r.gmail_message_id).filter(Boolean));
  const missingRefs = messageRefs.filter((m) => !existingIds.has(m.id)).slice(0, 25);

  if (missingRefs.length === 0) {
    await patchPrimaryConnection(env, bearerToken, { last_synced_at: nowIso });
    return { synced: 0, new_inbound: 0, last_synced_at: nowIso };
  }

  // Build quick email -> lead_id lookup from advertiser & publisher profiles, contact inquiries, and manual admin_leads
  const [{ data: allProfiles }, { data: inquiries }, { data: manualLeads }] = await Promise.all([
    sbRest<Array<{ id: string; user_type?: string; email?: string; contact_email?: string }>>(
      env,
      bearerToken,
      'profiles?user_type=in.(advertiser,publisher)&select=id,user_type,email,contact_email'
    ),
    sbRest<Array<{ id: string; email?: string }>>(
      env,
      bearerToken,
      'contact_inquiries?select=id,email&order=created_at.desc&limit=200'
    ),
    sbRest<Array<{ id: string; email?: string }>>(
      env,
      bearerToken,
      'admin_leads?select=id,email&limit=300'
    ),
  ]);

  const emailToLead = new Map<string, string>();
  for (const p of allProfiles || []) {
    const prefix = p.user_type === 'publisher' ? 'pub' : 'adv';
    if (p.email) emailToLead.set(p.email.toLowerCase(), `${prefix}:${p.id}`);
    if (p.contact_email) emailToLead.set(p.contact_email.toLowerCase(), `${prefix}:${p.id}`);
  }
  for (const inq of inquiries || []) {
    if (inq.email && !emailToLead.has(inq.email.toLowerCase())) {
      emailToLead.set(inq.email.toLowerCase(), `inq:${inq.id}`);
    }
  }
  for (const ml of manualLeads || []) {
    if (ml.email && !emailToLead.has(ml.email.toLowerCase())) {
      emailToLead.set(ml.email.toLowerCase(), ml.id);
    }
  }

  const ownEmails = new Set<string>(
    [
      conn.gmail_email,
      conn.send_from_email,
      ...(Array.isArray(conn.send_from_aliases) ? conn.send_from_aliases.map((a) => a.email) : []),
    ]
      .filter(Boolean)
      .map((e) => e.toLowerCase())
  );

  let synced = 0;
  let newInbound = 0;
  const rowsToInsert: Record<string, unknown>[] = [];

  for (const ref of missingRefs) {
    const msgRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=full`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!msgRes.ok) continue;
    const msg = (await msgRes.json()) as any;
    const headers = msg.payload?.headers || [];
    const fromRaw = getHeader(headers, 'From');
    const toRaw = getHeader(headers, 'To');
    const ccRaw = getHeader(headers, 'Cc');
    const subject = getHeader(headers, 'Subject') || '(No Subject)';
    const rfcMessageId = getHeader(headers, 'Message-ID') || null;
    const fromEmail = extractEmailAddress(fromRaw);
    const toEmail = extractEmailAddress(toRaw);
    const labelIds: string[] = Array.isArray(msg.labelIds) ? msg.labelIds : [];

    // Ignore our own outbound messages (already logged when sent from Reward Mate)
    const isOutbound =
      ownEmails.has(fromEmail) || (labelIds.includes('SENT') && !labelIds.includes('INBOX'));
    if (isOutbound) continue;

    const msgSentMs = msg.internalDate ? Number(msg.internalDate) : Date.now();
    // Strictly ignore any historical emails from before connecting
    if (connectedAtMs > 0 && msgSentMs < connectedAtMs) continue;

    // Must be an actual reply to a thread or contact Admin messaged in Reward Mate first
    const threadId: string | null = msg.threadId || null;
    const threadStart = threadId ? threadFirstSentMs.get(threadId) : undefined;
    const contactStart = contactFirstSentMs.get(fromEmail);
    const isReplyToPlatformThread =
      threadId !== null &&
      platformThreadIds.has(threadId) &&
      (threadStart === undefined || msgSentMs >= threadStart);
    const isReplyFromMessagedContact =
      contactStart !== undefined && msgSentMs >= contactStart;

    if (!isReplyToPlatformThread && !isReplyFromMessagedContact) {
      continue;
    }

    const contactEmail = fromEmail;
    const leadId = contactLeadId.get(contactEmail) || emailToLead.get(contactEmail) || null;
    const { text, html } = extractBodyFromPayload(msg.payload);
    const sentAt = new Date(msgSentMs).toISOString();

    rowsToInsert.push({
      lead_id: leadId,
      contact_email: contactEmail,
      direction: 'inbound',
      gmail_message_id: msg.id,
      gmail_thread_id: threadId,
      rfc_message_id: rfcMessageId,
      from_email: fromEmail || fromRaw,
      to_email: toEmail || toRaw,
      cc_email: ccRaw,
      subject,
      body_text: text || msg.snippet || '',
      body_html: html,
      snippet: String(msg.snippet || text || '').slice(0, 260),
      status: 'received',
      is_read_by_admin: false,
      sent_from_dashboard: false,
      sent_at: sentAt,
    });

    newInbound++;
  }

  if (rowsToInsert.length > 0) {
    const insertRes = await sbRest(env, bearerToken, 'admin_email_messages?on_conflict=gmail_message_id', {
      method: 'POST',
      prefer: 'resolution=ignore-duplicates,return=minimal',
      body: JSON.stringify(rowsToInsert),
    });
    if (insertRes.ok) {
      synced = rowsToInsert.length;
    }
  }

  await patchPrimaryConnection(env, bearerToken, { last_synced_at: nowIso });
  return { synced, new_inbound: newInbound, last_synced_at: nowIso };
}

export async function runScheduledGmailSync(env: GmailWorkerEnv): Promise<void> {
  if (!env.SUPABASE_SERVICE_ROLE_KEY) {
    return;
  }
  try {
    const conn = await fetchPrimaryConnection(env, env.SUPABASE_SERVICE_ROLE_KEY);
    if (!conn || !conn.auto_sync_enabled || !conn.refresh_token) return;
    const result = await performGmailSync(env, env.SUPABASE_SERVICE_ROLE_KEY);
    console.log(JSON.stringify({ event: 'gmail_cron_sync_ok', ...result }));
  } catch (err: any) {
    console.log(JSON.stringify({ event: 'gmail_cron_sync_error', error: err?.message || 'sync failed' }));
  }
}

export async function handleGmailRequest(
  request: Request,
  env: GmailWorkerEnv,
  url: URL
): Promise<Response | null> {
  const { pathname } = url;
  if (!pathname.startsWith('/api/gmail/')) return null;

  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: GMAIL_CORS_HEADERS });
  }

  // 1. Open-tracking 1x1 pixel (public GET)
  if (pathname === '/api/gmail/track-open' && request.method === 'GET') {
    const tid = (url.searchParams.get('tid') || '').trim();
    if (/^[0-9a-f-]{36}$/i.test(tid)) {
      const baseUrl = env.SUPABASE_URL || DEFAULT_SUPABASE_URL;
      const anonKey = env.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
      await fetch(`${baseUrl}/rest/v1/rpc/record_email_open`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
        body: JSON.stringify({
          p_tracking_id: tid,
          p_user_agent: request.headers.get('user-agent') || '',
        }),
      }).catch(() => {});
    }

    return new Response(TRANSPARENT_GIF_BYTES, {
      status: 200,
      headers: {
        'Content-Type': 'image/gif',
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        Pragma: 'no-cache',
        Expires: '0',
      },
    });
  }

  // 2. OAuth Callback redirect back into Admin Dashboard
  if (pathname === '/api/gmail/oauth/callback' && request.method === 'GET') {
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state') || '';
    const err = url.searchParams.get('error');
    const target = new URL('/dashboard', url.origin);
    if (err) {
      target.searchParams.set('gmail_oauth_error', err);
    } else if (code) {
      target.searchParams.set('gmail_oauth_code', code);
      if (state) target.searchParams.set('gmail_oauth_state', state);
    }
    return Response.redirect(target.toString(), 302);
  }

  // All remaining endpoints require the signed-in Admin's Supabase JWT
  const bearer = extractBearer(request);
  if (!bearer) {
    return Response.json(
      { ok: false, error: 'Missing Authorization token.' },
      { status: 401, headers: GMAIL_CORS_HEADERS }
    );
  }

  // 3. Exchange Google OAuth Code for Tokens & Fetch Verified Send-From Aliases
  if (pathname === '/api/gmail/oauth/exchange' && request.method === 'POST') {
    try {
      const body = (await request.json().catch(() => ({}))) as {
        code?: string;
        redirect_uri?: string;
      };
      if (!body.code) {
        return Response.json(
          { ok: false, error: 'Missing OAuth code.' },
          { status: 400, headers: GMAIL_CORS_HEADERS }
        );
      }

      const conn = await fetchPrimaryConnection(env, bearer);
      if (!conn || !conn.google_client_id || !conn.google_client_secret) {
        return Response.json(
          { ok: false, error: 'Save your Google Client ID and Client Secret first.' },
          { status: 400, headers: GMAIL_CORS_HEADERS }
        );
      }

      const redirectUri = body.redirect_uri || `${url.origin}/api/gmail/oauth/callback`;
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: body.code,
          client_id: conn.google_client_id,
          client_secret: conn.google_client_secret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }).toString(),
      });

      const tokenJson = (await tokenRes.json().catch(() => ({}))) as Record<string, any>;
      if (!tokenRes.ok || !tokenJson.access_token) {
        return Response.json(
          {
            ok: false,
            error: tokenJson.error_description || tokenJson.error || 'Google token exchange failed.',
          },
          { status: 400, headers: GMAIL_CORS_HEADERS }
        );
      }

      const accessToken = String(tokenJson.access_token);
      const refreshToken = String(tokenJson.refresh_token || conn.refresh_token || '');
      const expiresAt = new Date(Date.now() + Number(tokenJson.expires_in || 3500) * 1000).toISOString();

      const profileRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const profileJson = (await profileRes.json().catch(() => ({}))) as { emailAddress?: string };
      const gmailEmail = String(profileJson.emailAddress || '').trim();
      const aliases = await fetchVerifiedSendAsAliases(accessToken, gmailEmail);
      const nextSendFrom = conn.send_from_email?.trim() || gmailEmail;

      await patchPrimaryConnection(env, bearer, {
        gmail_email: gmailEmail,
        send_from_email: nextSendFrom,
        send_from_aliases: aliases,
        access_token: accessToken,
        refresh_token: refreshToken,
        token_expires_at: expiresAt,
        scopes: String(tokenJson.scope || ''),
        connected_at: new Date().toISOString(),
      });

      return Response.json(
        { ok: true, gmail_email: gmailEmail, send_from_email: nextSendFrom, aliases },
        { status: 200, headers: GMAIL_CORS_HEADERS }
      );
    } catch (err: any) {
      return Response.json(
        { ok: false, error: err?.message || 'OAuth exchange failed.' },
        { status: 500, headers: GMAIL_CORS_HEADERS }
      );
    }
  }

  // 4. Refresh Verified Send-From Aliases
  if (pathname === '/api/gmail/aliases' && request.method === 'POST') {
    try {
      const conn = await fetchPrimaryConnection(env, bearer);
      if (!conn || !conn.gmail_email) {
        return Response.json(
          { ok: false, error: 'Gmail is not connected.' },
          { status: 400, headers: GMAIL_CORS_HEADERS }
        );
      }
      const accessToken = await ensureFreshAccessToken(env, bearer, conn);
      const aliases = await fetchVerifiedSendAsAliases(accessToken, conn.gmail_email);
      await patchPrimaryConnection(env, bearer, { send_from_aliases: aliases });
      return Response.json(
        { ok: true, aliases, send_from_email: conn.send_from_email || conn.gmail_email },
        { status: 200, headers: GMAIL_CORS_HEADERS }
      );
    } catch (err: any) {
      return Response.json(
        { ok: false, error: err?.message || 'Failed to fetch aliases.' },
        { status: 400, headers: GMAIL_CORS_HEADERS }
      );
    }
  }

  // 5. Send Email via Gmail API (supports customizable Send-From email + open tracking + threading)
  if (pathname === '/api/gmail/send' && request.method === 'POST') {
    try {
      const body = (await request.json().catch(() => ({}))) as {
        to?: string;
        cc?: string;
        subject?: string;
        body_text?: string;
        send_from_email?: string;
        display_name?: string;
        lead_id?: string | null;
        thread_id?: string | null;
        in_reply_to?: string | null;
        track_read_receipts?: boolean;
        request_mdn_receipt?: boolean;
      };

      const to = (body.to || '').trim();
      const subject = (body.subject || '').trim() || '(No Subject)';
      const rawText = (body.body_text || '').trim();
      if (!to || !rawText) {
        return Response.json(
          { ok: false, error: 'Recipient email and message body are required.' },
          { status: 400, headers: GMAIL_CORS_HEADERS }
        );
      }

      const conn = await fetchPrimaryConnection(env, bearer);
      if (!conn || !conn.gmail_email) {
        return Response.json(
          { ok: false, error: 'Please connect your Gmail account first.' },
          { status: 400, headers: GMAIL_CORS_HEADERS }
        );
      }

      const accessToken = await ensureFreshAccessToken(env, bearer, conn);
      const fromEmail = (body.send_from_email || conn.send_from_email || conn.gmail_email).trim();
      const displayName = (body.display_name || conn.display_name || 'Reward Mate').trim();
      const fromHeader = displayName ? `"${displayName.replace(/"/g, '')}" <${fromEmail}>` : fromEmail;

      const fullText = conn.signature?.trim()
        ? `${rawText}\n\n--\n${conn.signature.trim()}`
        : rawText;

      const shouldTrackOpen =
        typeof body.track_read_receipts === 'boolean'
          ? body.track_read_receipts
          : Boolean(conn.track_read_receipts);
      const shouldRequestMdn =
        typeof body.request_mdn_receipt === 'boolean'
          ? body.request_mdn_receipt
          : Boolean(conn.request_mdn_receipt);

      const trackingId = shouldTrackOpen ? crypto.randomUUID() : null;
      const trackHost = url.hostname.endsWith('rewardmate.com.au')
        ? 'https://click.rewardmate.com.au'
        : url.origin;
      const pixelTag = trackingId
        ? `<img src="${trackHost}/api/gmail/track-open?tid=${trackingId}" width="1" height="1" alt="" style="display:none;width:1px;height:1px;" />`
        : '';

      const htmlBody = `<div style="font-family:Poppins,Arial,sans-serif;font-size:14px;line-height:1.6;color:#181818;">${escapeHtml(
        fullText
      ).replace(/\n/g, '<br/>')}${pixelTag}</div>`;

      const boundary = `rm_boundary_${Date.now()}`;
      const mimeHeaders = [
        `From: ${fromHeader}`,
        `To: ${to}`,
        ...(body.cc?.trim() ? [`Cc: ${body.cc.trim()}`] : []),
        `Reply-To: ${fromEmail}`,
        `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`,
        'MIME-Version: 1.0',
        ...(shouldRequestMdn ? [`Disposition-Notification-To: ${fromEmail}`] : []),
        ...(body.in_reply_to ? [`In-Reply-To: ${body.in_reply_to}`, `References: ${body.in_reply_to}`] : []),
        `Content-Type: multipart/alternative; boundary="${boundary}"`,
      ];

      const rawMime = [
        ...mimeHeaders,
        '',
        `--${boundary}`,
        'Content-Type: text/plain; charset="UTF-8"',
        'Content-Transfer-Encoding: 8bit',
        '',
        fullText,
        `--${boundary}`,
        'Content-Type: text/html; charset="UTF-8"',
        'Content-Transfer-Encoding: 8bit',
        '',
        htmlBody,
        `--${boundary}--`,
      ].join('\r\n');

      const sendPayload: Record<string, unknown> = { raw: encodeBase64Url(rawMime) };
      if (body.thread_id) sendPayload.threadId = body.thread_id;

      const gmailRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(sendPayload),
      });

      const gmailJson = (await gmailRes.json().catch(() => ({}))) as Record<string, any>;
      if (!gmailRes.ok) {
        return Response.json(
          {
            ok: false,
            error:
              gmailJson.error?.message ||
              'Gmail rejected sending from this address. Make sure the Send-From address is verified under Gmail Settings → Accounts → Send mail as.',
          },
          { status: 400, headers: GMAIL_CORS_HEADERS }
        );
      }

      const savedRow = {
        lead_id: body.lead_id || null,
        contact_email: extractEmailAddress(to),
        direction: 'outbound',
        gmail_message_id: gmailJson.id || null,
        gmail_thread_id: gmailJson.threadId || body.thread_id || null,
        from_email: fromEmail,
        to_email: extractEmailAddress(to),
        cc_email: body.cc?.trim() || '',
        subject,
        body_text: fullText,
        body_html: htmlBody,
        snippet: rawText.slice(0, 260),
        tracking_id: trackingId,
        status: 'sent',
        is_read_by_admin: true,
        sent_from_dashboard: true,
        sent_at: new Date().toISOString(),
      };

      const insertRes = await sbRest(env, bearer, 'admin_email_messages', {
        method: 'POST',
        prefer: 'return=representation',
        body: JSON.stringify(savedRow),
      });

      return Response.json(
        {
          ok: true,
          message: Array.isArray(insertRes.data) ? insertRes.data[0] : savedRow,
        },
        { status: 200, headers: GMAIL_CORS_HEADERS }
      );
    } catch (err: any) {
      return Response.json(
        { ok: false, error: err?.message || 'Failed to send Gmail message.' },
        { status: 500, headers: GMAIL_CORS_HEADERS }
      );
    }
  }

  // 6. Background / Manual Gmail Inbox Sync
  if (pathname === '/api/gmail/sync' && request.method === 'POST') {
    try {
      const result = await performGmailSync(env, bearer);
      console.log(JSON.stringify({ event: 'gmail_sync_ok', ...result }));
      return Response.json({ ok: true, ...result }, { status: 200, headers: GMAIL_CORS_HEADERS });
    } catch (err: any) {
      console.log(JSON.stringify({ event: 'gmail_sync_error', error: err?.message }));
      return Response.json(
        { ok: false, error: err?.message || 'Failed to sync Gmail inbox.' },
        { status: 400, headers: GMAIL_CORS_HEADERS }
      );
    }
  }

  return null;
}
