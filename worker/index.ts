/// <reference types="@cloudflare/workers-types" />

import { handleGmailRequest, runScheduledGmailSync } from './gmail';
import { handleTrackingCheckRequest } from './trackingCheck';

interface Env {
  ASSETS: Fetcher;
  AI?: Ai;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

const DEFAULT_SUPABASE_URL = 'https://hfgvggvbbtzroeidwhcu.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhmZ3ZnZ3ZiYnR6cm9laWR3aGN1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM0MTA0MDIsImV4cCI6MjA5ODk4NjQwMn0.jET7THDbxYsEzwe2KMjEAU_g8yf_ngAmEV5m9qy_z2o';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-RewardMate-Secret',
};

function detectDevice(ua: string): string {
  const lower = ua.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(lower)) return 'tablet';
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/.test(lower)) return 'mobile';
  return 'desktop';
}

function getRootDomain(hostname: string): string {
  const parts = hostname.toLowerCase().replace(/^www\./, '').split('.');
  if (parts.length <= 2) return parts.join('.');
  const lastTwo = parts.slice(-2).join('.');
  if (['com.au', 'net.au', 'org.au', 'co.uk', 'co.nz'].includes(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

function buildDestinationUrl(
  landingPageUrl: string,
  requestedDeepUrl: string | null,
  allowDeeplinks: boolean,
  clickId: string,
  code: string,
  sub1: string | null
): string {
  let targetUrl = landingPageUrl;

  if (requestedDeepUrl && allowDeeplinks) {
    try {
      const parsedLanding = new URL(landingPageUrl);
      const parsedDeep = new URL(requestedDeepUrl);
      if (
        (parsedDeep.protocol === 'https:' || parsedDeep.protocol === 'http:') &&
        getRootDomain(parsedDeep.hostname) === getRootDomain(parsedLanding.hostname)
      ) {
        targetUrl = parsedDeep.toString();
      }
    } catch {
      // ignore invalid deep link
    }
  }

  try {
    const finalUrl = new URL(targetUrl);
    finalUrl.searchParams.set('rm_click_id', clickId);
    finalUrl.searchParams.set('rm_code', code);
    finalUrl.searchParams.set('utm_source', 'rewardmate');
    finalUrl.searchParams.set('utm_medium', 'affiliate');
    if (sub1) finalUrl.searchParams.set('rm_sub1', sub1);
    return finalUrl.toString();
  } catch {
    return targetUrl;
  }
}

async function callSupabaseRpc(
  env: Env,
  fnName: string,
  payload: Record<string, unknown>
): Promise<{ status: number; data: any }> {
  const baseUrl = env.SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const anonKey = env.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;

  const res = await fetch(`${baseUrl}/rest/v1/rpc/${fnName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({ ok: false, error: 'Invalid upstream JSON' }));
  return { status: res.status, data };
}

function renderPixelScript(origin: string): string {
  const postbackEndpoint = `${origin}/api/postback`;
  return `/*! Reward Mate First-Party Attribution Tag v1.0 */
(function(w, d) {
  var COOKIE_KEY = 'rm_click_id';
  var STORAGE_KEY = 'rm_click_attribution';
  var DEFAULT_DAYS = 30;

  function setCookie(name, value, days) {
    var expires = new Date(Date.now() + days * 864e5).toUTCString();
    d.cookie = name + '=' + encodeURIComponent(value) + '; expires=' + expires + '; path=/; SameSite=Lax';
  }

  function getCookie(name) {
    var match = d.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : null;
  }

  function captureFromUrl() {
    try {
      var params = new URLSearchParams(w.location.search);
      var cid = params.get('rm_click_id');
      if (cid) {
        setCookie(COOKIE_KEY, cid, DEFAULT_DAYS);
        w.localStorage.setItem(STORAGE_KEY, JSON.stringify({
          click_id: cid,
          code: params.get('rm_code') || null,
          sub1: params.get('rm_sub1') || null,
          ts: Date.now()
        }));
      }
    } catch (e) {}
  }

  function getClickId() {
    var fromCookie = getCookie(COOKIE_KEY);
    if (fromCookie) return fromCookie;
    try {
      var raw = w.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.click_id && (Date.now() - (parsed.ts || 0)) < DEFAULT_DAYS * 864e5) {
        return parsed.click_id;
      }
    } catch (e) {}
    return null;
  }

  function trackConversion(opts) {
    opts = opts || {};
    var cid = opts.clickId || opts.click_id || getClickId();
    var coupon = opts.coupon || opts.coupon_code || null;
    if (!cid && !coupon) {
      return Promise.resolve({ ok: false, skipped: true, reason: 'No Reward Mate click_id or coupon found' });
    }
    return fetch('${postbackEndpoint}', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        secret: opts.secret,
        click_id: cid,
        coupon: coupon,
        order_id: opts.orderId || opts.order_id,
        amount: opts.amount || opts.sale_amount || 0,
        currency: opts.currency || 'AUD',
        status: opts.status || 'pending',
        attribution_method: 'pixel'
      })
    }).then(function(r) { return r.json(); });
  }

  captureFromUrl();
  w.RewardMate = {
    version: '1.0.0',
    getClickId: getClickId,
    trackConversion: trackConversion
  };
})(window, document);
`;
}

const FALLBACK_TO_AUD_RATES: Record<string, number> = {
  AUD: 1.0,
  USD: 1.54,
  NZD: 0.91,
  GBP: 1.96,
  EUR: 1.66,
  CAD: 1.11,
  SGD: 1.15,
  HKD: 0.2,
  JPY: 0.01,
};

let fxCache: { fetchedAt: number; ratesFromAud: Record<string, number> } | null = null;

async function getFxRateToAud(currencyCode: string): Promise<number> {
  const code = (currencyCode || 'AUD').trim().toUpperCase();
  if (code === 'AUD') return 1.0;

  try {
    const now = Date.now();
    if (!fxCache || now - fxCache.fetchedAt > 3600_000) {
      const res = await fetch('https://open.er-api.com/v6/latest/AUD', {
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) {
        const json = (await res.json().catch(() => ({}))) as { rates?: Record<string, number> };
        if (json.rates && typeof json.rates.USD === 'number') {
          fxCache = { fetchedAt: now, ratesFromAud: json.rates };
        }
      }
    }
    const perAud = fxCache?.ratesFromAud?.[code];
    if (typeof perAud === 'number' && perAud > 0) {
      return Number((1 / perAud).toFixed(6));
    }
  } catch {
    // fall back to static rates below
  }

  return FALLBACK_TO_AUD_RATES[code] ?? 1.0;
}

const RESERVED_CLICK_PATHS = new Set([
  'api',
  'postback',
  'rm-pixel.js',
  'health',
  'robots.txt',
  'favicon.ico',
  'assets',
]);

async function parsePostBody(request: Request): Promise<Record<string, unknown>> {
  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/x-www-form-urlencoded')) {
    const raw = await request.text().catch(() => '');
    const params = new URLSearchParams(raw);
    const out: Record<string, string> = {};
    params.forEach((v, k) => {
      out[k] = v;
    });
    return out;
  }
  return request.json().catch(() => ({})) as Promise<Record<string, unknown>>;
}

interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

function buildAiSystemPrompt(context: Record<string, any> | undefined): string {
  const role = String(context?.role || 'publisher').toLowerCase();
  const userName = context?.userName || 'Partner';
  const businessName = context?.businessName || '';
  const stats = context?.stats || {};
  const campaigns = Array.isArray(context?.campaigns) ? context.campaigns.slice(0, 12) : [];
  const links = Array.isArray(context?.links) ? context.links.slice(0, 10) : [];

  const campaignLines =
    campaigns.length > 0
      ? campaigns
          .map(
            (c: any) =>
              `- ${c.name} (${c.payout_type === 'revshare' ? `${c.payout_amount}% RevShare` : `$${Number(c.payout_amount || 0).toFixed(2)} AUD ${String(c.payout_type || 'cpa').toUpperCase()}`}, status: ${c.status || 'active'}, URL: ${c.landing_page_url || 'N/A'})`
          )
          .join('\n')
      : '- No active campaigns yet.';

  const linkLines =
    links.length > 0
      ? links
          .map(
            (l: any) =>
              `- ${l.campaign_name || l.code}: https://click.rewardmate.com.au/r/${l.code}`
          )
          .join('\n')
      : '- No tracking links generated yet.';

  return `You are Reward Mate AI, the built-in performance marketing co-pilot for Reward Mate — Australia's independent affiliate network (rewardmate.com.au).
Be concise, practical, encouraging, and specific. Use Australian English and AUD currency. Format answers cleanly with short paragraphs or bullet points so they are easy to scan and copy.

Platform facts you know:
- Click tracking subdomain: https://click.rewardmate.com.au/r/<code> (also accepts ?sub1=...&sub2=...&url=<encoded_deep_link> for SubID tracking and deep linking).
- First-party attribution pixel: <script src="https://click.rewardmate.com.au/rm-pixel.js" async></script> + window.RewardMate.trackConversion({ secret, orderId, amount, coupon, currency: 'AUD' }).
- Server-to-Server (S2S) postback endpoint: https://click.rewardmate.com.au/api/postback?secret=<SECRET>&click_id={rm_click_id}&order_id={order_id}&amount={order_total}&currency=AUD (also supports clickless coupon attribution via &coupon=CODE).
- Payouts: Publishers configure PayPal or Australian Bank Transfer (BSB + Account Number) in Account Settings and withdraw cleared wallet earnings from the Wallet tab.

Current signed-in user context:
- Role: ${role}
- Name: ${userName}${businessName ? ` (${businessName})` : ''}
- Live metrics: ${JSON.stringify(stats)}
- Available/owned campaigns:
${campaignLines}
- Tracking links:
${linkLines}

When the user asks for ad copy, email copy, social scripts, or strategy, tailor it directly to their real campaigns and include their real click.rewardmate.com.au tracking link when available. Never fabricate conversions or balances that contradict the live metrics above.`;
}

function extractAiReply(result: unknown): string {
  if (!result) return '';
  if (typeof result === 'string') return result.trim();
  const obj = result as Record<string, any>;
  if (typeof obj.response === 'string') return obj.response.trim();
  if (Array.isArray(obj.choices) && obj.choices[0]?.message?.content) {
    return String(obj.choices[0].message.content).trim();
  }
  return '';
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname, hostname } = url;
    const isClickHost = hostname === 'click.rewardmate.com.au' || hostname.startsWith('click.');

    if (
      request.method === 'OPTIONS' &&
      (isClickHost || pathname.startsWith('/api/') || pathname.startsWith('/r/') || pathname.startsWith('/click/'))
    ) {
      return new Response('ok', { headers: CORS_HEADERS });
    }

    // 0. Healthcheck & Click-Host Housekeeping
    if (pathname.startsWith('/api/gmail/')) {
      const gmailResponse = await handleGmailRequest(request, env, url);
      if (gmailResponse) return gmailResponse;
    }

    if (pathname === '/api/tracking/check-brand') {
      const trackingResp = await handleTrackingCheckRequest(request, env, url);
      if (trackingResp) return trackingResp;
    }

    if (pathname === '/health') {
      return Response.json(
        {
          ok: true,
          service: 'rewardmate-tracker',
          host: hostname,
          click_subdomain: isClickHost,
          timestamp: new Date().toISOString(),
        },
        { status: 200, headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store' } }
      );
    }

    if (isClickHost && pathname === '/robots.txt') {
      return new Response('User-agent: *\nDisallow: /\n', {
        status: 200,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' },
      });
    }

    if (isClickHost && (pathname === '/' || pathname === '')) {
      return Response.redirect('https://rewardmate.com.au', 302);
    }

    // 1. First-Party Attribution JS Pixel: /rm-pixel.js
    if (pathname === '/rm-pixel.js') {
      const pixelOrigin = hostname.endsWith('rewardmate.com.au')
        ? 'https://click.rewardmate.com.au'
        : url.origin;
      return new Response(renderPixelScript(pixelOrigin), {
        status: 200,
        headers: {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
          'Access-Control-Allow-Origin': '*',
        },
      });
    }

    // 1B. Website Favicon Resolver: GET /api/favicon?url=https://example.com
    if (pathname === '/api/favicon' && request.method === 'GET') {
      const rawUrl = (url.searchParams.get('url') || '').trim();
      if (!rawUrl) {
        return Response.json({ ok: false, error: 'Missing url parameter' }, { status: 400, headers: CORS_HEADERS });
      }
      let target: URL;
      try {
        target = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
      } catch {
        return Response.json({ ok: false, error: 'Invalid URL' }, { status: 400, headers: CORS_HEADERS });
      }

      const host = target.hostname.toLowerCase();
      // Basic SSRF protection: block localhost/private IPs and non-http(s)
      if (
        (target.protocol !== 'http:' && target.protocol !== 'https:') ||
        !host.includes('.') ||
        host === 'localhost' ||
        /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|::1|fc|fd)/.test(host)
      ) {
        return Response.json({ ok: false, error: 'Disallowed host' }, { status: 400, headers: CORS_HEADERS });
      }

      const fallbackFavicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host.replace(/^www\./, ''))}&sz=128`;
      try {
        const res = await fetch(target.origin, {
          redirect: 'follow',
          headers: { 'User-Agent': 'RewardMateBot/1.0 (+https://rewardmate.com.au)' },
          signal: AbortSignal.timeout(4500),
        });
        if (res.ok) {
          const html = (await res.text()).slice(0, 65000);
          const linkTags = html.match(/<link\b[^>]*>/gi) || [];
          const candidates: Array<{ href: string; score: number }> = [];

          for (const tag of linkTags) {
            const relMatch = tag.match(/\brel\s*=\s*["']([^"']+)["']/i);
            const hrefMatch = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i);
            if (!relMatch || !hrefMatch) continue;
            const rel = relMatch[1].toLowerCase();
            if (!/\b(icon|shortcut icon|apple-touch-icon)\b/.test(rel)) continue;

            const sizesMatch = tag.match(/\bsizes\s*=\s*["'](\d+)x\d+["']/i);
            const sizeVal = sizesMatch ? Number(sizesMatch[1]) : 0;
            let score = sizeVal;
            if (rel.includes('apple-touch-icon')) score += 150;
            if (hrefMatch[1].toLowerCase().endsWith('.png')) score += 40;
            if (hrefMatch[1].toLowerCase().endsWith('.svg')) score += 30;

            try {
              const resolved = new URL(hrefMatch[1], res.url || target.origin).toString();
              if (resolved.startsWith('http://') || resolved.startsWith('https://')) {
                candidates.push({ href: resolved, score });
              }
            } catch {
              // ignore malformed href
            }
          }

          if (candidates.length > 0) {
            candidates.sort((a, b) => b.score - a.score);
            return Response.json(
              { ok: true, favicon_url: candidates[0].href, source: 'site_html' },
              { status: 200, headers: { ...CORS_HEADERS, 'Cache-Control': 'public, max-age=86400' } }
            );
          }
        }
      } catch {
        // fallback cleanly below
      }

      return Response.json(
        { ok: true, favicon_url: fallbackFavicon, source: 'fallback' },
        { status: 200, headers: { ...CORS_HEADERS, 'Cache-Control': 'public, max-age=86400' } }
      );
    }

    // 2. S2S & Pixel Conversion Postback Endpoint: GET or POST /api/postback (or /postback on click host)
    const isPostbackPath = pathname === '/api/postback' || (isClickHost && pathname === '/postback');
    if (isPostbackPath && (request.method === 'GET' || request.method === 'POST')) {
      let body: Record<string, any> = {};
      if (request.method === 'POST') {
        body = await parsePostBody(request);
      }

      const pick = (keys: string[]): string | null => {
        for (const k of keys) {
          const q = url.searchParams.get(k);
          if (q !== null && q !== '') return q.trim();
          if (body[k] !== undefined && body[k] !== null && body[k] !== '') return String(body[k]).trim();
        }
        return null;
      };

      const secret = request.headers.get('x-rewardmate-secret')?.trim() || pick(['secret', 'api_key', 'key']);
      const clickId = pick(['click_id', 'rm_click_id', 'cid']);
      const coupon = pick(['coupon', 'coupon_code', 'promo_code']);
      const orderId = pick(['order_id', 'transaction_id', 'tx_id', 'txn_id']);
      const amountRaw = pick(['amount', 'sale_amount', 'order_total', 'revenue']);
      const payoutRaw = pick(['payout', 'commission']);
      const status = pick(['status']) || 'pending';
      const originalCurrency = (pick(['currency']) || 'AUD').toUpperCase();
      const attributionMethod = pick(['attribution_method']) || 'click';
      const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'server';

      const originalSaleAmount = amountRaw ? Math.max(0, Number(amountRaw) || 0) : 0;
      const fxRateToAud = await getFxRateToAud(originalCurrency);
      const audSaleAmount = Number((originalSaleAmount * fxRateToAud).toFixed(2));
      const audPayoutOverride =
        payoutRaw !== null && payoutRaw !== ''
          ? Number((Number(payoutRaw) * fxRateToAud).toFixed(2))
          : null;

      const { data } = await callSupabaseRpc(env, 'record_postback_conversion', {
        p_secret: secret,
        p_click_id: clickId,
        p_coupon_code: coupon,
        p_transaction_id: orderId,
        p_sale_amount: audSaleAmount,
        p_payout_override: audPayoutOverride,
        p_status: status,
        p_currency: 'AUD',
        p_attribution_method: attributionMethod,
        p_ip_address: ip,
        p_original_sale_amount: originalSaleAmount,
        p_original_currency: originalCurrency,
        p_fx_rate_to_aud: fxRateToAud,
      });

      const httpStatus = data?.ok ? 200 : Number(data?.status_code || 400);
      console.log(
        JSON.stringify({
          event: 'postback_processed',
          host: hostname,
          ok: Boolean(data?.ok),
          duplicate: Boolean(data?.duplicate),
          httpStatus,
          attributionMethod,
          originalCurrency,
          fxRateToAud,
        })
      );
      return Response.json(data, { status: httpStatus, headers: CORS_HEADERS });
    }

    // 2B. Reward Mate AI Co-Pilot Endpoint: POST /api/ai/chat
    if (pathname === '/api/ai/chat' && request.method === 'POST') {
      if (!env.AI) {
        return Response.json(
          { ok: false, error: 'Workers AI binding is not configured on this environment.' },
          { status: 503, headers: CORS_HEADERS }
        );
      }

      const body = (await request.json().catch(() => ({}))) as {
        messages?: AiChatMessage[];
        context?: Record<string, any>;
      };

      const incoming = Array.isArray(body.messages) ? body.messages : [];
      const sanitized: AiChatMessage[] = incoming
        .filter(
          (m): m is AiChatMessage =>
            !!m &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string' &&
            m.content.trim().length > 0
        )
        .slice(-10)
        .map((m) => ({
          role: m.role,
          content: m.content.trim().slice(0, 2000),
        }));

      if (sanitized.length === 0) {
        return Response.json(
          { ok: false, error: 'Please provide at least one message.' },
          { status: 400, headers: CORS_HEADERS }
        );
      }

      const systemPrompt = buildAiSystemPrompt(body.context);
      const chatMessages = [{ role: 'system' as const, content: systemPrompt }, ...sanitized];
      const primaryModel = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
      const fallbackModel = '@cf/meta/llama-3.1-8b-instruct-fast';

      try {
        let modelUsed = primaryModel;
        let rawResult: unknown;
        try {
          rawResult = await env.AI.run(primaryModel as any, {
            messages: chatMessages,
            max_tokens: 750,
            temperature: 0.5,
          });
        } catch {
          modelUsed = fallbackModel;
          rawResult = await env.AI.run(fallbackModel as any, {
            messages: chatMessages,
            max_tokens: 750,
            temperature: 0.5,
          });
        }

        const reply = extractAiReply(rawResult);
        if (!reply) {
          throw new Error('Empty AI response');
        }

        console.log(
          JSON.stringify({
            event: 'ai_chat_completed',
            host: hostname,
            role: body.context?.role || 'unknown',
            model: modelUsed,
            turns: sanitized.length,
          })
        );

        return Response.json(
          { ok: true, reply, model: modelUsed },
          { status: 200, headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store' } }
        );
      } catch (err: any) {
        console.log(
          JSON.stringify({
            event: 'ai_chat_error',
            host: hostname,
            error: err?.message || 'AI inference failed',
          })
        );
        return Response.json(
          { ok: false, error: 'AI assistant is temporarily busy. Please try again in a moment.' },
          { status: 502, headers: CORS_HEADERS }
        );
      }
    }

    // 3. Edge Click Tracker & 302 Redirect:
    //    - /r/:code or /click/:code on any host
    //    - /:code directly on click.rewardmate.com.au
    const prefixedClickMatch = pathname.match(/^\/(?:r|click)\/([^/]+)\/?$/);
    const bareClickMatch =
      !prefixedClickMatch && isClickHost ? pathname.match(/^\/([^/]+)\/?$/) : null;
    const rawCode =
      prefixedClickMatch?.[1] ||
      (bareClickMatch && !RESERVED_CLICK_PATHS.has(bareClickMatch[1].toLowerCase())
        ? bareClickMatch[1]
        : null);

    if (rawCode && request.method === 'HEAD') {
      return new Response(null, { status: 200, headers: { 'Cache-Control': 'no-store' } });
    }

    if (rawCode && request.method === 'GET') {
      const code = decodeURIComponent(rawCode);
      const sub1 = url.searchParams.get('sub1');
      const sub2 = url.searchParams.get('sub2');
      const deepUrl = url.searchParams.get('url');
      const mode = url.searchParams.get('mode');
      const ua = request.headers.get('user-agent') || 'unknown';
      const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
      const country = request.headers.get('cf-ipcountry') || 'AU';
      const referrer = request.headers.get('referer') || 'Direct';

      const { data } = await callSupabaseRpc(env, 'record_affiliate_click', {
        p_code: code,
        p_sub_id: sub1,
        p_sub_id_2: sub2,
        p_destination_url: deepUrl,
        p_ip_address: ip,
        p_user_agent: ua,
        p_referrer: referrer,
        p_country: country,
        p_device_type: detectDevice(ua),
      });

      if (!data?.ok) {
        console.log(
          JSON.stringify({
            event: 'click_rejected',
            host: hostname,
            code,
            error: data?.error || 'Tracking link not found',
          })
        );
        if (mode === 'json') {
          return Response.json(
            { ok: false, error: data?.error || 'Tracking link not found' },
            { status: 404, headers: CORS_HEADERS }
          );
        }
        return Response.redirect('https://rewardmate.com.au', 302);
      }

      const redirectUrl = buildDestinationUrl(
        data.landing_page_url,
        deepUrl,
        data.allow_deeplinks !== false,
        data.click_id,
        data.code,
        sub1
      );
      const maxAge = Number(data.cookie_window_days || 30) * 86400;
      const domainAttr = hostname.endsWith('rewardmate.com.au') ? '; Domain=.rewardmate.com.au' : '';
      const cookieHeader = `rm_click_id=${data.click_id}; Max-Age=${maxAge}; Path=/${domainAttr}; SameSite=Lax; Secure`;

      console.log(
        JSON.stringify({
          event: 'click_tracked',
          host: hostname,
          code: data.code,
          click_id: data.click_id,
          country,
          sub1: sub1 || null,
        })
      );

      if (mode === 'json') {
        return Response.json(
          {
            ok: true,
            click_id: data.click_id,
            redirect_url: redirectUrl,
            campaign_name: data.campaign_name,
          },
          { status: 200, headers: { ...CORS_HEADERS, 'Set-Cookie': cookieHeader } }
        );
      }

      return new Response(null, {
        status: 302,
        headers: {
          Location: redirectUrl,
          'Set-Cookie': cookieHeader,
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      });
    }

    // Any unknown path on click.rewardmate.com.au should redirect cleanly to the main site
    if (isClickHost) {
      return Response.redirect('https://rewardmate.com.au', 302);
    }

    // 4. Static SPA Assets fallback (rewardmate.com.au / app.rewardmate.com.au)
    return env.ASSETS.fetch(request);
  },

  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runScheduledGmailSync(env));
  },
};
