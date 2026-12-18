/// <reference types="@cloudflare/workers-types" />

export interface TrackingCheckEnv {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
}

const DEFAULT_SUPABASE_URL = 'https://hfgvggvbbtzroeidwhcu.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhmZ3ZnZ3ZiYnR6cm9laWR3aGN1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM0MTA0MDIsImV4cCI6MjA5ODk4NjQwMn0.jET7THDbxYsEzwe2KMjEAU_g8yf_ngAmEV5m9qy_z2o';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function extractBearer(request: Request): string | null {
  const auth = request.headers.get('authorization') || '';
  if (!auth.toLowerCase().startsWith('bearer ')) return null;
  return auth.slice(7).trim() || null;
}

async function sbRest<T = any>(
  env: TrackingCheckEnv,
  bearer: string,
  path: string,
  init?: RequestInit & { prefer?: string }
): Promise<{ ok: boolean; status: number; data: T }> {
  const baseUrl = env.SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const apiKey = env.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: apiKey,
    Authorization: `Bearer ${bearer}`,
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (init?.prefer) headers['Prefer'] = init.prefer;

  const res = await fetch(`${baseUrl}/rest/v1/${path}`, {
    ...init,
    headers,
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

function normalizeSafeHttpUrl(raw?: string | null): string | null {
  if (!raw || !raw.trim()) return null;
  try {
    const trimmed = raw.trim();
    const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.toLowerCase();
    if (
      (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
      !host.includes('.') ||
      host === 'localhost' ||
      /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|::1|fc|fd)/.test(host)
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function detectPlatform(html: string, headers: Headers): string {
  const lower = html.toLowerCase();
  const poweredBy = (headers.get('x-powered-by') || '').toLowerCase();
  const server = (headers.get('server') || '').toLowerCase();

  if (
    headers.has('x-shopify-stage') ||
    headers.has('x-shopid') ||
    lower.includes('cdn.shopify.com') ||
    lower.includes('shopify.theme') ||
    lower.includes('myshopify.com')
  ) {
    return 'Shopify';
  }
  if (
    lower.includes('woocommerce') ||
    lower.includes('wc-add-to-cart') ||
    lower.includes('/plugins/woocommerce/')
  ) {
    return 'WooCommerce';
  }
  if (lower.includes('bigcommerce.com') || lower.includes('stencil-utils')) {
    return 'BigCommerce';
  }
  if (lower.includes('magento_') || lower.includes('mage/cookies')) {
    return 'Magento';
  }
  if (lower.includes('static1.squarespace.com') || lower.includes('squarespace.constants')) {
    return 'Squarespace';
  }
  if (lower.includes('data-wf-site') || lower.includes('webflow.js')) {
    return 'Webflow';
  }
  if (headers.has('x-wix-request-id') || lower.includes('wixstatic.com')) {
    return 'Wix';
  }
  if (lower.includes('/wp-content/') || lower.includes('/wp-includes/') || poweredBy.includes('wordpress')) {
    return 'WordPress';
  }
  if (server.includes('cloudflare') && lower.includes('__next')) {
    return 'Next.js';
  }
  return 'Custom Site';
}

function detectRewardMatePixel(html: string): {
  pixelScriptFound: boolean;
  conversionCallFound: boolean;
  postbackUrlFound: boolean;
} {
  const lower = html.toLowerCase();
  const pixelScriptFound =
    lower.includes('rm-pixel.js') ||
    lower.includes('click.rewardmate.com.au/rm-pixel');
  const conversionCallFound =
    lower.includes('window.rewardmate') ||
    lower.includes('rewardmate.trackconversion');
  const postbackUrlFound =
    lower.includes('click.rewardmate.com.au/api/postback') ||
    lower.includes('rewardmate.com.au/api/postback');

  return { pixelScriptFound, conversionCallFound, postbackUrlFound };
}

export async function handleTrackingCheckRequest(
  request: Request,
  env: TrackingCheckEnv,
  url: URL
): Promise<Response | null> {
  if (url.pathname !== '/api/tracking/check-brand') return null;

  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (request.method !== 'POST') {
    return Response.json(
      { ok: false, error: 'Method not allowed' },
      { status: 405, headers: CORS_HEADERS }
    );
  }

  const bearer = extractBearer(request);
  if (!bearer) {
    return Response.json(
      { ok: false, error: 'Missing Authorization header.' },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      advertiser_id?: string;
      website_url?: string | null;
      campaign_urls?: string[];
    };

    const advertiserId = (body.advertiser_id || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(advertiserId)) {
      return Response.json(
        { ok: false, error: 'Valid advertiser_id is required.' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // 1. Ensure tracking key exists (Admin RLS enforced by Supabase JWT)
    let keyRow: any = null;
    const existingKeyRes = await sbRest<any[]>(
      env,
      bearer,
      `advertiser_tracking_keys?advertiser_id=eq.${advertiserId}&select=*`
    );
    if (!existingKeyRes.ok) {
      return Response.json(
        { ok: false, error: 'Not authorized to inspect brand tracking keys.' },
        { status: existingKeyRes.status || 403, headers: CORS_HEADERS }
      );
    }

    if (Array.isArray(existingKeyRes.data) && existingKeyRes.data.length > 0) {
      keyRow = existingKeyRes.data[0];
    } else {
      const insertKeyRes = await sbRest<any[]>(env, bearer, 'advertiser_tracking_keys', {
        method: 'POST',
        prefer: 'return=representation',
        body: JSON.stringify({ advertiser_id: advertiserId }),
      });
      if (insertKeyRes.ok && Array.isArray(insertKeyRes.data) && insertKeyRes.data[0]) {
        keyRow = insertKeyRes.data[0];
      }
    }

    // 2. Pull live campaigns, affiliate links, clicks & conversions for this brand
    const campsRes = await sbRest<Array<{ id: string; status: string; landing_page_url?: string }>>(
      env,
      bearer,
      `campaigns?advertiser_id=eq.${advertiserId}&select=id,status,landing_page_url`
    );
    const brandCampaigns = Array.isArray(campsRes.data) ? campsRes.data : [];
    const activeCampaigns = brandCampaigns.filter((c) => c.status === 'active');
    const campaignIds = brandCampaigns.map((c) => c.id);

    let affiliateLinksCount = 0;
    let clickCount = 0;
    let lastClickAt: string | null = null;
    let conversionCount = 0;
    let lastConversionAt: string | null = null;
    let attributionMethods: string[] = [];

    if (campaignIds.length > 0) {
      const idList = `(${campaignIds.join(',')})`;
      const [linksRes, clicksRes, convsRes] = await Promise.all([
        sbRest<Array<{ id: string }>>(
          env,
          bearer,
          `affiliate_links?campaign_id=in.${idList}&select=id`
        ),
        sbRest<Array<{ id: string; created_at: string }>>(
          env,
          bearer,
          `clicks?campaign_id=in.${idList}&select=id,created_at&order=created_at.desc&limit=500`
        ),
        sbRest<Array<{ id: string; created_at: string; attribution_method?: string; status?: string }>>(
          env,
          bearer,
          `conversions?campaign_id=in.${idList}&select=id,created_at,attribution_method,status&order=created_at.desc&limit=500`
        ),
      ]);

      affiliateLinksCount = Array.isArray(linksRes.data) ? linksRes.data.length : 0;
      const clicksList = Array.isArray(clicksRes.data) ? clicksRes.data : [];
      clickCount = clicksList.length;
      lastClickAt = clicksList[0]?.created_at || null;

      const convList = Array.isArray(convsRes.data) ? convsRes.data : [];
      conversionCount = convList.length;
      lastConversionAt = convList[0]?.created_at || null;
      attributionMethods = Array.from(
        new Set(convList.map((c) => c.attribution_method).filter(Boolean) as string[])
      );
    }

    // 3. Build candidate storefront URLs (brand website + campaign landing pages)
    const candidateSet = new Set<string>();
    const addCandidate = (u?: string | null) => {
      const safe = normalizeSafeHttpUrl(u);
      if (safe) candidateSet.add(safe);
    };
    addCandidate(body.website_url);
    for (const u of body.campaign_urls || []) addCandidate(u);
    for (const c of activeCampaigns) addCandidate(c.landing_page_url);
    for (const c of brandCampaigns) addCandidate(c.landing_page_url);

    const candidateUrls = Array.from(candidateSet).slice(0, 2);

    let siteReachable: boolean | null = null;
    let siteHttpStatus: number | null = null;
    let platformDetected: string | null = null;
    let pixelDetected = false;
    let pixelScriptFound = false;
    let conversionCallFound = false;
    let postbackUrlFound = false;
    let pixelUrlChecked: string | null = candidateUrls[0] || null;
    let fetchError: string | null = null;

    for (const targetUrl of candidateUrls) {
      try {
        const res = await fetch(targetUrl, {
          redirect: 'follow',
          headers: {
            'User-Agent': 'RewardMateVerifier/1.0 (+https://rewardmate.com.au)',
            Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
          },
          signal: AbortSignal.timeout(6000),
        });
        siteHttpStatus = res.status;
        if (res.ok) {
          siteReachable = true;
          const html = (await res.text()).slice(0, 260000);
          if (!platformDetected) {
            platformDetected = detectPlatform(html, res.headers);
          }
          const scan = detectRewardMatePixel(html);
          pixelScriptFound = pixelScriptFound || scan.pixelScriptFound;
          conversionCallFound = conversionCallFound || scan.conversionCallFound;
          postbackUrlFound = postbackUrlFound || scan.postbackUrlFound;
          if (scan.pixelScriptFound || scan.conversionCallFound || scan.postbackUrlFound) {
            pixelDetected = true;
            pixelUrlChecked = res.url || targetUrl;
            break;
          }
          pixelUrlChecked = res.url || targetUrl;
        } else {
          if (siteReachable === null) siteReachable = false;
          fetchError = `HTTP ${res.status}`;
        }
      } catch (err: any) {
        if (siteReachable === null) siteReachable = false;
        fetchError = err?.name === 'TimeoutError' ? 'Timed out after 6s' : err?.message || 'Site unreachable';
      }
    }

    const postbackVerified = conversionCount > 0;
    const clickTrackingOk = clickCount > 0 || (activeCampaigns.length > 0 && affiliateLinksCount > 0);
    const hasTrackingKey = Boolean(keyRow?.postback_secret);

    // 4. Determine overall integration status & human-readable diagnostic summary
    let integrationStatus: 'verified' | 'partial' | 'warning' | 'missing' = 'warning';
    let summary = '';

    if (pixelDetected && postbackVerified) {
      integrationStatus = 'verified';
      summary = `Fully verified (${platformDetected || 'Web'}): rm-pixel.js detected & ${conversionCount} conversion${conversionCount === 1 ? '' : 's'} tracked.`;
    } else if (pixelDetected) {
      integrationStatus = 'verified';
      summary = `Pixel detected on ${pixelUrlChecked} (${platformDetected || 'Web'})${clickCount > 0 ? ` · ${clickCount} clicks logged` : ' · Ready for conversions'}.`;
    } else if (postbackVerified) {
      integrationStatus = 'verified';
      summary = `S2S Postback verified: ${conversionCount} conversion${conversionCount === 1 ? '' : 's'} recorded${clickCount > 0 ? ` across ${clickCount} clicks` : ''}.`;
    } else if (candidateUrls.length === 0) {
      integrationStatus = 'missing';
      summary = 'No website or campaign landing URL configured to scan for tracking pixel.';
    } else if (siteReachable === false) {
      integrationStatus = 'missing';
      summary = `Storefront unreachable (${fetchError || 'connection failed'}) — cannot verify rm-pixel.js.`;
    } else if (clickCount > 0) {
      integrationStatus = 'partial';
      summary = `${clickCount} click${clickCount === 1 ? '' : 's'} tracked (${platformDetected || 'Web'}), but rm-pixel.js was not detected in storefront HTML and 0 conversions recorded yet.`;
    } else {
      integrationStatus = 'warning';
      summary = `Storefront reachable (${platformDetected || 'Web'}), but rm-pixel.js not detected in <head> and 0 clicks/conversions recorded yet.`;
    }

    const nowIso = new Date().toISOString();
    const syncDetails = {
      has_tracking_key: hasTrackingKey,
      pixel_script_found: pixelScriptFound,
      conversion_call_found: conversionCallFound,
      postback_url_found: postbackUrlFound,
      campaigns_count: brandCampaigns.length,
      active_campaigns_count: activeCampaigns.length,
      affiliate_links_count: affiliateLinksCount,
      click_count: clickCount,
      last_click_at: lastClickAt,
      conversion_count: conversionCount,
      last_conversion_at: lastConversionAt,
      attribution_methods: attributionMethods,
      checked_urls: candidateUrls,
      fetch_error: fetchError,
    };

    const patchRes = await sbRest<any[]>(
      env,
      bearer,
      `advertiser_tracking_keys?advertiser_id=eq.${advertiserId}`,
      {
        method: 'PATCH',
        prefer: 'return=representation',
        body: JSON.stringify({
          integration_status: integrationStatus,
          pixel_detected: pixelDetected,
          pixel_url_checked: pixelUrlChecked,
          platform_detected: platformDetected,
          site_reachable: siteReachable,
          site_http_status: siteHttpStatus,
          click_tracking_ok: clickTrackingOk,
          postback_verified: postbackVerified,
          last_sync_checked_at: nowIso,
          last_sync_summary: summary,
          last_sync_details: syncDetails,
          updated_at: nowIso,
        }),
      }
    );

    const updated = Array.isArray(patchRes.data) && patchRes.data[0] ? patchRes.data[0] : {
      ...keyRow,
      advertiser_id: advertiserId,
      integration_status: integrationStatus,
      pixel_detected: pixelDetected,
      pixel_url_checked: pixelUrlChecked,
      platform_detected: platformDetected,
      site_reachable: siteReachable,
      site_http_status: siteHttpStatus,
      click_tracking_ok: clickTrackingOk,
      postback_verified: postbackVerified,
      last_sync_checked_at: nowIso,
      last_sync_summary: summary,
      last_sync_details: syncDetails,
    };

    console.log(
      JSON.stringify({
        event: 'brand_tracking_checked',
        advertiser_id: advertiserId,
        integration_status: integrationStatus,
        pixel_detected: pixelDetected,
        platform_detected: platformDetected,
        click_count: clickCount,
        conversion_count: conversionCount,
      })
    );

    return Response.json({ ok: true, tracking: updated }, { status: 200, headers: CORS_HEADERS });
  } catch (err: any) {
    return Response.json(
      { ok: false, error: err?.message || 'Brand tracking verification failed.' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
