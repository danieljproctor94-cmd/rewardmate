/**
 * Website favicon utilities for Reward Mate brand profiles.
 * - Manually uploaded brand logos always take priority.
 * - When no manual logo is uploaded, we automatically resolve the brand's website favicon.
 */

export function extractWebsiteHostname(website?: string | null): string | null {
  if (!website || !website.trim()) return null;
  try {
    const normalized = /^https?:\/\//i.test(website.trim())
      ? website.trim()
      : `https://${website.trim()}`;
    const parsed = new URL(normalized);
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Synchronous, zero-latency fallback favicon URL for any brand website.
 */
export function getWebsiteFaviconUrl(website?: string | null): string {
  const host = extractWebsiteHostname(website);
  if (!host) return '';
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
}

/**
 * Resolves a brand's displayed logo:
 * - Uses manually uploaded/custom avatar_url whenever set
 * - Otherwise falls back to the brand website's favicon automatically
 */
export function resolveBrandLogo(
  avatarUrl?: string | null,
  website?: string | null
): string {
  const manual = (avatarUrl || '').trim();
  if (manual && (manual.startsWith('http://') || manual.startsWith('https://') || manual.startsWith('data:') || manual.startsWith('/'))) {
    return manual;
  }
  return getWebsiteFaviconUrl(website);
}

/**
 * Fetches the highest-resolution favicon declared by the brand's website via the
 * Cloudflare edge `/api/favicon` endpoint, falling back cleanly to Google's 128px favicon URL.
 */
export async function fetchWebsiteFaviconUrl(website?: string | null): Promise<string> {
  const fallback = getWebsiteFaviconUrl(website);
  const host = extractWebsiteHostname(website);
  if (!host) return '';

  const isLocal =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  const endpoints = isLocal
    ? [`/api/favicon?url=${encodeURIComponent(`https://${host}`)}`, `https://app.rewardmate.com.au/api/favicon?url=${encodeURIComponent(`https://${host}`)}`]
    : [`/api/favicon?url=${encodeURIComponent(`https://${host}`)}`];

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, { method: 'GET' });
      if (!res.ok) continue;
      const data = await res.json().catch(() => null);
      if (data?.ok && typeof data.favicon_url === 'string' && data.favicon_url.startsWith('http')) {
        return data.favicon_url;
      }
    } catch {
      // fall through to next endpoint or fallback
    }
  }

  return fallback;
}
