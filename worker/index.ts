/// <reference types="@cloudflare/workers-types" />

interface Env {
  ASSETS: Fetcher;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
}

const DEFAULT_SUPABASE_URL = 'https://hfgvggvbbtzroeidwhcu.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhmZ3ZnZ3ZiYnR6cm9laWR3aGN1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM0MTA0MDIsImV4cCI6MjA5ODk4NjQwMn0.jET7THDbxYsEzwe2KMjEAU_g8yf_ngAmEV5m9qy_z2o';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-RewardMate-Secret',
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
      const currency = pick(['currency']) || 'AUD';
      const attributionMethod = pick(['attribution_method']) || 'click';
      const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'server';

      const { data } = await callSupabaseRpc(env, 'record_postback_conversion', {
        p_secret: secret,
        p_click_id: clickId,
        p_coupon_code: coupon,
        p_transaction_id: orderId,
        p_sale_amount: amountRaw ? Number(amountRaw) : 0,
        p_payout_override: payoutRaw ? Number(payoutRaw) : null,
        p_status: status,
        p_currency: currency,
        p_attribution_method: attributionMethod,
        p_ip_address: ip,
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
        })
      );
      return Response.json(data, { status: httpStatus, headers: CORS_HEADERS });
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
};
