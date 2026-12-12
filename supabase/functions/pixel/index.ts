import "jsr:@supabase/functions-js/edge-runtime.d.ts";

Deno.serve((req: Request) => {
  const url = new URL(req.url);
  const origin = `${url.protocol}//${url.host}`;
  const postbackEndpoint = `${origin}/functions/v1/postback`;

  const script = `/*! Reward Mate First-Party Attribution Tag v1.0 */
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

  return new Response(script, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
    },
  });
});
