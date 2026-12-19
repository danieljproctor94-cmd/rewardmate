import { supabase, isSupabaseConfigured } from '../supabaseClient';
import type { Campaign } from './mockDatabase';

// ============================================================
// TYPES
// ============================================================

export interface TrafficSource {
  id: string;
  publisher_id: string;
  name: string;
  url: string;
  source_type: string;
  is_default: boolean;
  status: 'active' | 'pending' | 'rejected';
  created_at: string;
}

export type BrandIntegrationStatus =
  | 'verified'
  | 'partial'
  | 'warning'
  | 'missing'
  | 'not_checked';

export interface BrandTrackingSyncDetails {
  has_tracking_key?: boolean;
  pixel_script_found?: boolean;
  conversion_call_found?: boolean;
  postback_url_found?: boolean;
  campaigns_count?: number;
  active_campaigns_count?: number;
  affiliate_links_count?: number;
  click_count?: number;
  last_click_at?: string | null;
  conversion_count?: number;
  last_conversion_at?: string | null;
  attribution_methods?: string[];
  checked_urls?: string[];
  fetch_error?: string | null;
}

export const SUPPORTED_TRACKING_CURRENCIES = [
  { code: 'AUD', label: 'AUD — Australian Dollar' },
  { code: 'USD', label: 'USD — US Dollar' },
  { code: 'NZD', label: 'NZD — New Zealand Dollar' },
  { code: 'GBP', label: 'GBP — British Pound' },
  { code: 'EUR', label: 'EUR — Euro' },
  { code: 'CAD', label: 'CAD — Canadian Dollar' },
  { code: 'SGD', label: 'SGD — Singapore Dollar' },
] as const;

export interface AdvertiserTrackingKey {
  advertiser_id: string;
  postback_secret: string;
  webhook_url?: string | null;
  cookie_window_days: number;
  default_currency?: string;
  integration_status?: BrandIntegrationStatus;
  pixel_detected?: boolean;
  pixel_url_checked?: string | null;
  platform_detected?: string | null;
  site_reachable?: boolean | null;
  site_http_status?: number | null;
  click_tracking_ok?: boolean | null;
  postback_verified?: boolean;
  last_sync_checked_at?: string | null;
  last_sync_summary?: string | null;
  last_sync_details?: BrandTrackingSyncDetails | null;
  created_at: string;
  updated_at: string;
}

export interface CouponCode {
  id: string;
  advertiser_id: string;
  campaign_id: string;
  publisher_id?: string | null;
  code: string;
  discount_description: string;
  status: 'active' | 'paused' | 'expired';
  uses_count: number;
  expires_at?: string | null;
  created_at: string;
  campaign?: Campaign;
  publisher?: {
    id: string;
    full_name?: string;
    business_name?: string;
    email?: string;
  } | null;
  advertiser?: {
    id: string;
    full_name?: string;
    business_name?: string;
  } | null;
}

export interface PayoutRequest {
  id: string;
  publisher_id: string;
  amount: number;
  payout_method: 'paypal' | 'bank';
  payout_details: {
    paypal_email?: string;
    bank_name?: string;
    bank_bsb?: string;
    bank_account_number?: string;
    bank_account_name?: string;
  };
  status: 'pending' | 'processing' | 'paid' | 'rejected';
  payment_reference?: string | null;
  admin_notes?: string | null;
  transaction_id?: string | null;
  processed_by?: string | null;
  processed_at?: string | null;
  created_at: string;
  publisher?: {
    id: string;
    full_name?: string;
    business_name?: string;
    email?: string;
    wallet_balance?: number;
  };
}

export interface PlatformBankDetails {
  bank_name: string;
  bsb: string;
  account_number: string;
  account_name: string;
}

export const DEFAULT_BANK_DETAILS: PlatformBankDetails = {
  bank_name: 'Bendigo Bank',
  bsb: '633-000',
  account_number: 'Configure in Admin Settings',
  account_name: 'REWARD MATE PTY LTD',
};

// ============================================================
// TRACKING URL BUILDER & CLICK ATTRIBUTION
// ============================================================

export function getPublicTrackingOrigin(): string {
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') {
    return window.location.origin;
  }
  return 'https://click.rewardmate.com.au';
}

export function buildTrackingUrl(
  code: string,
  opts?: { sub1?: string; sub2?: string; deepUrl?: string }
): string {
  const host = window.location.hostname;
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  const origin = getPublicTrackingOrigin();
  const base = isLocal
    ? `${origin}/click/${encodeURIComponent(code)}`
    : `${origin}/r/${encodeURIComponent(code)}`;
  const params = new URLSearchParams();
  if (opts?.sub1?.trim()) params.set('sub1', opts.sub1.trim());
  if (opts?.sub2?.trim()) params.set('sub2', opts.sub2.trim());
  if (opts?.deepUrl?.trim()) params.set('url', opts.deepUrl.trim());
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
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

export function composeDestinationUrl(
  landingPageUrl: string,
  requestedDeepUrl: string | null | undefined,
  allowDeeplinks: boolean,
  clickId: string,
  code: string,
  sub1?: string | null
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
      // fallback to landingPageUrl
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

function detectClientDevice(): string {
  const ua = navigator.userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(ua)) return 'tablet';
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/.test(ua)) return 'mobile';
  return 'desktop';
}

export async function trackAffiliateClick(
  code: string,
  opts?: { sub1?: string | null; sub2?: string | null; destinationUrl?: string | null }
): Promise<{
  ok: boolean;
  click_id?: string;
  redirect_url?: string;
  campaign_name?: string;
  cookie_window_days?: number;
  error?: string;
}> {
  if (!isSupabaseConfigured) {
    const allLinks = JSON.parse(localStorage.getItem('rewardmate_mock_links') || '[]');
    const allCampaigns = JSON.parse(localStorage.getItem('rewardmate_mock_campaigns') || '[]');
    const link = allLinks.find((l: any) => l.code?.toLowerCase() === code.toLowerCase());
    if (!link) return { ok: false, error: 'Tracking link not found' };
    const camp = allCampaigns.find((c: any) => c.id === link.campaign_id);
    if (!camp) return { ok: false, error: 'Campaign not found' };

    const clickId = `click-${Date.now()}`;
    const clicks = JSON.parse(localStorage.getItem('rewardmate_mock_clicks') || '[]');
    clicks.push({
      id: clickId,
      link_id: link.id,
      publisher_id: link.publisher_id,
      campaign_id: link.campaign_id,
      ip_address: '127.0.0.1',
      user_agent: navigator.userAgent,
      referrer: document.referrer || 'Direct',
      sub_id: opts?.sub1 || null,
      sub_id_2: opts?.sub2 || null,
      destination_url: opts?.destinationUrl || camp.landing_page_url,
      device_type: detectClientDevice(),
      created_at: new Date().toISOString(),
    });
    localStorage.setItem('rewardmate_mock_clicks', JSON.stringify(clicks));

    return {
      ok: true,
      click_id: clickId,
      campaign_name: camp.name,
      cookie_window_days: camp.cookie_window_days || 30,
      redirect_url: composeDestinationUrl(
        camp.landing_page_url,
        opts?.destinationUrl,
        camp.allow_deeplinks !== false,
        clickId,
        link.code,
        opts?.sub1
      ),
    };
  }

  const { data, error } = await supabase.rpc('record_affiliate_click', {
    p_code: code,
    p_sub_id: opts?.sub1 || null,
    p_sub_id_2: opts?.sub2 || null,
    p_destination_url: opts?.destinationUrl || null,
    p_ip_address: 'browser',
    p_user_agent: navigator.userAgent,
    p_referrer: document.referrer || 'Direct',
    p_country: 'AU',
    p_device_type: detectClientDevice(),
  });

  if (error) {
    return { ok: false, error: error.message };
  }
  if (!data?.ok) {
    return { ok: false, error: data?.error || 'Tracking link invalid or inactive' };
  }

  const redirectUrl = composeDestinationUrl(
    data.landing_page_url,
    opts?.destinationUrl,
    data.allow_deeplinks !== false,
    data.click_id,
    data.code,
    opts?.sub1
  );

  return {
    ok: true,
    click_id: data.click_id,
    campaign_name: data.campaign_name,
    cookie_window_days: data.cookie_window_days || 30,
    redirect_url: redirectUrl,
  };
}

export async function firePostbackConversion(params: {
  secret: string;
  clickId?: string | null;
  couponCode?: string | null;
  transactionId: string;
  saleAmount: number;
  payoutOverride?: number | null;
  status?: 'pending' | 'approved';
  currency?: string;
  attributionMethod?: 'click' | 'coupon' | 'pixel';
}): Promise<any> {
  const currency = (params.currency || 'AUD').trim().toUpperCase();

  // Route through live Cloudflare Worker /api/postback when currency != AUD so live FX -> AUD runs
  if (currency !== 'AUD') {
    const endpoint =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
        ? 'https://click.rewardmate.com.au/api/postback'
        : `${getPublicTrackingOrigin()}/api/postback`;

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secret: params.secret,
          click_id: params.clickId || undefined,
          coupon: params.couponCode || undefined,
          order_id: params.transactionId,
          amount: params.saleAmount,
          payout: params.payoutOverride ?? undefined,
          status: params.status || 'pending',
          currency,
          attribution_method: params.attributionMethod || 'click',
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        return await res.json();
      }
    } catch {
      // fall through to direct RPC fallback below
    }
  }

  const { data, error } = await supabase.rpc('record_postback_conversion', {
    p_secret: params.secret,
    p_click_id: params.clickId || null,
    p_coupon_code: params.couponCode || null,
    p_transaction_id: params.transactionId,
    p_sale_amount: params.saleAmount,
    p_payout_override: params.payoutOverride ?? null,
    p_status: params.status || 'pending',
    p_currency: currency,
    p_attribution_method: params.attributionMethod || 'click',
    p_ip_address: 'dashboard-tester',
    p_original_sale_amount: params.saleAmount,
    p_original_currency: currency,
    p_fx_rate_to_aud: 1.0,
  });
  if (error) throw error;
  return data;
}

// ============================================================
// ADVERTISER TRACKING KEYS
// ============================================================

export async function getAdvertiserTrackingKey(
  advertiserId: string
): Promise<AdvertiserTrackingKey | null> {
  if (!isSupabaseConfigured) {
    const key = `rm_mock_tracking_key_${advertiserId}`;
    const stored = localStorage.getItem(key);
    if (stored) return JSON.parse(stored);
    const created: AdvertiserTrackingKey = {
      advertiser_id: advertiserId,
      postback_secret: `rm_live_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`,
      cookie_window_days: 30,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    localStorage.setItem(key, JSON.stringify(created));
    return created;
  }

  const { data, error } = await supabase
    .from('advertiser_tracking_keys')
    .select('*')
    .eq('advertiser_id', advertiserId)
    .maybeSingle();

  if (error) throw error;
  if (data) return data as AdvertiserTrackingKey;

  // Auto-provision if missing
  const { data: inserted, error: insErr } = await supabase
    .from('advertiser_tracking_keys')
    .insert({ advertiser_id: advertiserId })
    .select('*')
    .single();
  if (insErr) throw insErr;
  return inserted as AdvertiserTrackingKey;
}

export async function rotateAdvertiserPostbackSecret(
  advertiserId: string
): Promise<AdvertiserTrackingKey> {
  if (!isSupabaseConfigured) {
    const created: AdvertiserTrackingKey = {
      advertiser_id: advertiserId,
      postback_secret: `rm_live_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`,
      cookie_window_days: 30,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    localStorage.setItem(`rm_mock_tracking_key_${advertiserId}`, JSON.stringify(created));
    return created;
  }

  const { data, error } = await supabase.rpc('rotate_advertiser_postback_secret');
  if (error) throw error;
  return data as AdvertiserTrackingKey;
}

export async function updateAdvertiserCookieWindow(
  advertiserId: string,
  cookieWindowDays: number
): Promise<void> {
  const safeDays = Math.min(365, Math.max(1, Math.round(cookieWindowDays)));
  if (!isSupabaseConfigured) {
    const existing = await getAdvertiserTrackingKey(advertiserId);
    if (existing) {
      localStorage.setItem(
        `rm_mock_tracking_key_${advertiserId}`,
        JSON.stringify({ ...existing, cookie_window_days: safeDays, updated_at: new Date().toISOString() })
      );
    }
    return;
  }

  const { error } = await supabase
    .from('advertiser_tracking_keys')
    .update({ cookie_window_days: safeDays, updated_at: new Date().toISOString() })
    .eq('advertiser_id', advertiserId);
  if (error) throw error;
}

export async function updateAdvertiserDefaultCurrency(
  advertiserId: string,
  currency: string
): Promise<void> {
  const safeCurrency = (currency || 'AUD').trim().toUpperCase().slice(0, 6);
  if (!isSupabaseConfigured) {
    const existing = await getAdvertiserTrackingKey(advertiserId);
    if (existing) {
      localStorage.setItem(
        `rm_mock_tracking_key_${advertiserId}`,
        JSON.stringify({ ...existing, default_currency: safeCurrency, updated_at: new Date().toISOString() })
      );
    }
    return;
  }

  const { error } = await supabase
    .from('advertiser_tracking_keys')
    .update({ default_currency: safeCurrency, updated_at: new Date().toISOString() })
    .eq('advertiser_id', advertiserId);
  if (error) throw error;
}

export async function getAllBrandTrackingKeys(): Promise<Record<string, AdvertiserTrackingKey>> {
  if (!isSupabaseConfigured) return {};
  const { data, error } = await supabase
    .from('advertiser_tracking_keys')
    .select('*');
  if (error) {
    console.warn('Could not load brand tracking keys:', error.message);
    return {};
  }
  const map: Record<string, AdvertiserTrackingKey> = {};
  for (const row of (data || []) as AdvertiserTrackingKey[]) {
    map[row.advertiser_id] = row;
  }
  return map;
}

export async function checkBrandTrackingHealth(params: {
  advertiser_id: string;
  website_url?: string | null;
  campaign_urls?: string[];
}): Promise<AdvertiserTrackingKey> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
  const { data: sessData, error: sessErr } = await supabase.auth.getSession();
  if (sessErr || !sessData.session?.access_token) {
    throw new Error('Your admin session expired. Please sign in again.');
  }
  const token = sessData.session.access_token;

  const tryFetch = async (url: string) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return { isHtmlFallback: true as const, res, json: null };
    }
    const json = await res.json().catch(() => ({}));
    return { isHtmlFallback: false as const, res, json };
  };

  let attempt = await tryFetch('/api/tracking/check-brand');
  if (
    attempt.isHtmlFallback &&
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    attempt = await tryFetch('https://app.rewardmate.com.au/api/tracking/check-brand');
  }

  if (attempt.isHtmlFallback) {
    throw new Error('Tracking verification endpoint is unavailable on this host.');
  }
  if (!attempt.res.ok || !attempt.json?.ok || !attempt.json?.tracking) {
    throw new Error(attempt.json?.error || `Tracking check failed (${attempt.res.status})`);
  }
  return attempt.json.tracking as AdvertiserTrackingKey;
}

// ============================================================
// TRAFFIC SOURCES (DB-BACKED)
// ============================================================

export async function getTrafficSources(
  publisherId: string,
  fallbackDefault?: { name: string; url: string }
): Promise<TrafficSource[]> {
  if (!isSupabaseConfigured) {
    const key = `rewardmate_traffic_sources_${publisherId}`;
    const stored = JSON.parse(localStorage.getItem(key) || '[]');
    if (stored.length > 0) return stored;
    if (fallbackDefault?.url) {
      const seeded: TrafficSource[] = [
        {
          id: `src-${Date.now()}`,
          publisher_id: publisherId,
          name: fallbackDefault.name || 'Primary Website',
          url: fallbackDefault.url,
          source_type: 'Website',
          is_default: true,
          status: 'active',
          created_at: new Date().toISOString(),
        },
      ];
      localStorage.setItem(key, JSON.stringify(seeded));
      return seeded;
    }
    return [];
  }

  const { data, error } = await supabase
    .from('traffic_sources')
    .select('*')
    .eq('publisher_id', publisherId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw error;
  if (data && data.length > 0) return data as TrafficSource[];

  // Seed default source from profile website if none exist yet
  if (fallbackDefault?.url && !fallbackDefault.url.includes('mybrand.com.au')) {
    const { data: inserted } = await supabase
      .from('traffic_sources')
      .insert({
        publisher_id: publisherId,
        name: fallbackDefault.name || 'Primary Website',
        url: fallbackDefault.url,
        source_type: 'Website',
        is_default: true,
        status: 'active',
      })
      .select('*')
      .single();
    if (inserted) return [inserted as TrafficSource];
  }
  return [];
}

export async function createTrafficSource(
  publisherId: string,
  source: { name: string; url: string; source_type: string; is_default?: boolean }
): Promise<TrafficSource> {
  if (!isSupabaseConfigured) {
    const key = `rewardmate_traffic_sources_${publisherId}`;
    const list: TrafficSource[] = JSON.parse(localStorage.getItem(key) || '[]');
    const created: TrafficSource = {
      id: `src-${Date.now()}`,
      publisher_id: publisherId,
      name: source.name,
      url: source.url,
      source_type: source.source_type,
      is_default: source.is_default ?? list.length === 0,
      status: 'active',
      created_at: new Date().toISOString(),
    };
    localStorage.setItem(key, JSON.stringify([...list, created]));
    return created;
  }

  const { data, error } = await supabase
    .from('traffic_sources')
    .insert({
      publisher_id: publisherId,
      name: source.name.trim(),
      url: source.url.trim(),
      source_type: source.source_type,
      is_default: source.is_default ?? false,
      status: 'active',
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as TrafficSource;
}

export async function removeTrafficSource(publisherId: string, sourceId: string): Promise<void> {
  if (!isSupabaseConfigured) {
    const key = `rewardmate_traffic_sources_${publisherId}`;
    const list: TrafficSource[] = JSON.parse(localStorage.getItem(key) || '[]');
    localStorage.setItem(key, JSON.stringify(list.filter((s) => s.id !== sourceId)));
    return;
  }

  const { error } = await supabase
    .from('traffic_sources')
    .delete()
    .eq('id', sourceId)
    .eq('publisher_id', publisherId);
  if (error) throw error;
}

export async function makeDefaultTrafficSource(publisherId: string, sourceId: string): Promise<void> {
  if (!isSupabaseConfigured) {
    const key = `rewardmate_traffic_sources_${publisherId}`;
    const list: TrafficSource[] = JSON.parse(localStorage.getItem(key) || '[]');
    localStorage.setItem(
      key,
      JSON.stringify(list.map((s) => ({ ...s, is_default: s.id === sourceId })))
    );
    return;
  }

  await supabase.from('traffic_sources').update({ is_default: false }).eq('publisher_id', publisherId);
  const { error } = await supabase
    .from('traffic_sources')
    .update({ is_default: true })
    .eq('id', sourceId)
    .eq('publisher_id', publisherId);
  if (error) throw error;
}

// ============================================================
// COUPON / PROMO CODES
// ============================================================

export async function getCouponCodes(
  role: 'advertiser' | 'publisher' | 'admin',
  userId: string
): Promise<CouponCode[]> {
  if (!isSupabaseConfigured) {
    const list: CouponCode[] = JSON.parse(localStorage.getItem('rewardmate_mock_coupons') || '[]');
    if (role === 'advertiser') return list.filter((c) => c.advertiser_id === userId);
    if (role === 'publisher') {
      return list.filter((c) => c.status === 'active' && (!c.publisher_id || c.publisher_id === userId));
    }
    return list;
  }

  let query = supabase
    .from('coupon_codes')
    .select(
      '*, campaign:campaigns(id, name, payout_type, payout_amount), publisher:profiles!coupon_codes_publisher_id_fkey(id, full_name, business_name, email), advertiser:profiles!coupon_codes_advertiser_id_fkey(id, full_name, business_name)'
    )
    .order('created_at', { ascending: false });

  if (role === 'advertiser') {
    query = query.eq('advertiser_id', userId);
  } else if (role === 'publisher') {
    query = query.eq('status', 'active');
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as CouponCode[];
}

export async function createCouponCode(payload: {
  advertiser_id: string;
  campaign_id: string;
  publisher_id?: string | null;
  code: string;
  discount_description: string;
  expires_at?: string | null;
}): Promise<CouponCode> {
  const cleanCode = payload.code.trim().toUpperCase().replace(/\s+/g, '');
  if (!cleanCode) throw new Error('Coupon code cannot be empty');

  if (!isSupabaseConfigured) {
    const list: CouponCode[] = JSON.parse(localStorage.getItem('rewardmate_mock_coupons') || '[]');
    if (list.some((c) => c.code.toUpperCase() === cleanCode)) {
      throw new Error('This coupon code already exists');
    }
    const created: CouponCode = {
      id: `coupon-${Date.now()}`,
      advertiser_id: payload.advertiser_id,
      campaign_id: payload.campaign_id,
      publisher_id: payload.publisher_id || null,
      code: cleanCode,
      discount_description: payload.discount_description.trim(),
      status: 'active',
      uses_count: 0,
      expires_at: payload.expires_at || null,
      created_at: new Date().toISOString(),
    };
    localStorage.setItem('rewardmate_mock_coupons', JSON.stringify([created, ...list]));
    return created;
  }

  const { data, error } = await supabase
    .from('coupon_codes')
    .insert({
      advertiser_id: payload.advertiser_id,
      campaign_id: payload.campaign_id,
      publisher_id: payload.publisher_id || null,
      code: cleanCode,
      discount_description: payload.discount_description.trim(),
      expires_at: payload.expires_at || null,
      status: 'active',
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as CouponCode;
}

export async function updateCouponCodeStatus(
  id: string,
  status: 'active' | 'paused' | 'expired'
): Promise<void> {
  if (!isSupabaseConfigured) {
    const list: CouponCode[] = JSON.parse(localStorage.getItem('rewardmate_mock_coupons') || '[]');
    localStorage.setItem(
      'rewardmate_mock_coupons',
      JSON.stringify(list.map((c) => (c.id === id ? { ...c, status } : c)))
    );
    return;
  }
  const { error } = await supabase.from('coupon_codes').update({ status }).eq('id', id);
  if (error) throw error;
}

export async function deleteCouponCode(id: string): Promise<void> {
  if (!isSupabaseConfigured) {
    const list: CouponCode[] = JSON.parse(localStorage.getItem('rewardmate_mock_coupons') || '[]');
    localStorage.setItem('rewardmate_mock_coupons', JSON.stringify(list.filter((c) => c.id !== id)));
    return;
  }
  const { error } = await supabase.from('coupon_codes').delete().eq('id', id);
  if (error) throw error;
}

// ============================================================
// PAYOUT REQUESTS QUEUE (PUBLISHER + ADMIN)
// ============================================================

export async function requestPublisherPayout(amount: number): Promise<PayoutRequest> {
  if (!isSupabaseConfigured) {
    const activeId = localStorage.getItem('rewardmate_mock_active_user_id') || '';
    const profiles = JSON.parse(localStorage.getItem('rewardmate_mock_profiles') || '[]');
    const pub = profiles.find((p: any) => p.id === activeId);
    if (!pub) throw new Error('Publisher profile not found');
    if (Number(pub.wallet_balance) < amount) throw new Error('Insufficient balance');

    const updatedProfiles = profiles.map((p: any) =>
      p.id === activeId ? { ...p, wallet_balance: Number(p.wallet_balance) - amount } : p
    );
    localStorage.setItem('rewardmate_mock_profiles', JSON.stringify(updatedProfiles));

    const req: PayoutRequest = {
      id: `payout-${Date.now()}`,
      publisher_id: activeId,
      amount,
      payout_method: pub.payout_method || 'bank',
      payout_details:
        pub.payout_method === 'paypal'
          ? { paypal_email: pub.paypal_email }
          : {
              bank_name: pub.bank_name,
              bank_bsb: pub.bank_bsb,
              bank_account_number: pub.bank_account_number,
              bank_account_name: pub.bank_account_name,
            },
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    const list: PayoutRequest[] = JSON.parse(localStorage.getItem('rewardmate_mock_payouts') || '[]');
    localStorage.setItem('rewardmate_mock_payouts', JSON.stringify([req, ...list]));
    return req;
  }

  const { data, error } = await supabase.rpc('request_publisher_payout', { p_amount: amount });
  if (error) throw error;
  return data as PayoutRequest;
}

export async function getPayoutRequests(
  role: 'publisher' | 'admin',
  publisherId?: string
): Promise<PayoutRequest[]> {
  if (!isSupabaseConfigured) {
    const list: PayoutRequest[] = JSON.parse(localStorage.getItem('rewardmate_mock_payouts') || '[]');
    const profiles = JSON.parse(localStorage.getItem('rewardmate_mock_profiles') || '[]');
    const filtered = role === 'publisher' && publisherId ? list.filter((p) => p.publisher_id === publisherId) : list;
    return filtered.map((req) => ({
      ...req,
      publisher: profiles.find((p: any) => p.id === req.publisher_id),
    }));
  }

  let query = supabase
    .from('payout_requests')
    .select(
      '*, publisher:profiles!payout_requests_publisher_id_fkey(id, full_name, business_name, email, wallet_balance)'
    )
    .order('created_at', { ascending: false });

  if (role === 'publisher' && publisherId) {
    query = query.eq('publisher_id', publisherId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as PayoutRequest[];
}

export async function processPayoutRequest(
  requestId: string,
  action: 'paid' | 'rejected' | 'processing',
  reference?: string,
  notes?: string
): Promise<PayoutRequest> {
  if (!isSupabaseConfigured) {
    const list: PayoutRequest[] = JSON.parse(localStorage.getItem('rewardmate_mock_payouts') || '[]');
    let target: PayoutRequest | null = null;
    const updated = list.map((r) => {
      if (r.id === requestId) {
        target = {
          ...r,
          status: action,
          payment_reference: reference || r.payment_reference,
          admin_notes: notes || r.admin_notes,
          processed_at: new Date().toISOString(),
        };
        return target;
      }
      return r;
    });
    localStorage.setItem('rewardmate_mock_payouts', JSON.stringify(updated));
    if (action === 'rejected' && target) {
      const profiles = JSON.parse(localStorage.getItem('rewardmate_mock_profiles') || '[]');
      const refunded = profiles.map((p: any) =>
        p.id === target!.publisher_id
          ? { ...p, wallet_balance: Number(p.wallet_balance) + Number(target!.amount) }
          : p
      );
      localStorage.setItem('rewardmate_mock_profiles', JSON.stringify(refunded));
    }
    return target!;
  }

  const { data, error } = await supabase.rpc('process_payout_request', {
    p_request_id: requestId,
    p_action: action,
    p_reference: reference || null,
    p_notes: notes || null,
  });
  if (error) throw error;
  return data as PayoutRequest;
}

// ============================================================
// PLATFORM EFT BANK DETAILS
// ============================================================

export async function getPlatformBankDetails(): Promise<PlatformBankDetails> {
  if (!isSupabaseConfigured) {
    const raw = localStorage.getItem('rewardmate_system_setting_platform_bank_details');
    return raw ? { ...DEFAULT_BANK_DETAILS, ...JSON.parse(raw) } : DEFAULT_BANK_DETAILS;
  }

  try {
    const { data, error } = await supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'platform_bank_details')
      .maybeSingle();
    if (error || !data?.value) return DEFAULT_BANK_DETAILS;
    return { ...DEFAULT_BANK_DETAILS, ...(data.value as Partial<PlatformBankDetails>) };
  } catch {
    return DEFAULT_BANK_DETAILS;
  }
}

export async function savePlatformBankDetails(details: PlatformBankDetails): Promise<void> {
  if (!isSupabaseConfigured) {
    localStorage.setItem('rewardmate_system_setting_platform_bank_details', JSON.stringify(details));
    return;
  }
  const { error } = await supabase
    .from('system_settings')
    .upsert({ key: 'platform_bank_details', value: details });
  if (error) throw error;
}
