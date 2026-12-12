import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-rewardmate-secret",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    let body: Record<string, any> = {};
    if (req.method === "POST") {
      try {
        body = await req.json();
      } catch {
        body = {};
      }
    }

    const pick = (keys: string[]): string | null => {
      for (const k of keys) {
        const fromQuery = url.searchParams.get(k);
        if (fromQuery !== null && fromQuery !== "") return fromQuery.trim();
        if (body[k] !== undefined && body[k] !== null && body[k] !== "") {
          return String(body[k]).trim();
        }
      }
      return null;
    };

    const secret =
      req.headers.get("x-rewardmate-secret")?.trim() ||
      pick(["secret", "api_key", "key"]);
    const clickId = pick(["click_id", "rm_click_id", "cid"]);
    const couponCode = pick(["coupon", "coupon_code", "promo_code"]);
    const transactionId =
      pick(["order_id", "transaction_id", "tx_id", "txn_id"]) ||
      `ORD-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const saleAmountRaw = pick(["amount", "sale_amount", "order_total", "revenue"]);
    const payoutOverrideRaw = pick(["payout", "commission"]);
    const requestedStatus = (pick(["status"]) || "pending").toLowerCase();
    const currency = (pick(["currency"]) || "AUD").toUpperCase();
    const attributionOverride = pick(["attribution_method"]);

    if (!secret) {
      return new Response(
        JSON.stringify({ ok: false, error: "Missing advertiser postback secret" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!clickId && !couponCode) {
      return new Response(
        JSON.stringify({ ok: false, error: "Provide either click_id or coupon code for attribution" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const saleAmount = saleAmountRaw ? Math.max(0, Number(saleAmountRaw)) : 0;
    if (Number.isNaN(saleAmount)) {
      return new Response(JSON.stringify({ ok: false, error: "Invalid sale amount" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const status = requestedStatus === "approved" ? "approved" : "pending";

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // 1. Authenticate advertiser via postback secret
    const { data: keyRow, error: keyErr } = await supabase
      .from("advertiser_tracking_keys")
      .select("advertiser_id, cookie_window_days")
      .eq("postback_secret", secret)
      .maybeSingle();

    if (keyErr || !keyRow) {
      return new Response(JSON.stringify({ ok: false, error: "Invalid postback secret" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let publisherId: string | null = null;
    let campaign: any = null;
    let resolvedClickId: string | null = null;
    let resolvedSubId: string | null = null;
    let resolvedCoupon: string | null = null;
    let attributionMethod: "click" | "coupon" | "pixel" = "click";

    // 2. Attribution Path A: Click ID
    if (clickId) {
      const { data: clickRow } = await supabase
        .from("clicks")
        .select("id, publisher_id, campaign_id, sub_id, created_at, campaign:campaigns(*)")
        .eq("id", clickId)
        .maybeSingle();

      if (clickRow && clickRow.campaign) {
        const camp: any = Array.isArray(clickRow.campaign) ? clickRow.campaign[0] : clickRow.campaign;
        if (camp.advertiser_id !== keyRow.advertiser_id) {
          return new Response(
            JSON.stringify({ ok: false, error: "Click does not belong to this advertiser" }),
            { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const windowDays = Number(camp.cookie_window_days || keyRow.cookie_window_days || 30);
        const clickAgeDays =
          (Date.now() - new Date(clickRow.created_at).getTime()) / (1000 * 60 * 60 * 24);
        if (clickAgeDays > windowDays) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: `Click expired outside ${windowDays}-day attribution window`,
            }),
            { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        publisherId = clickRow.publisher_id;
        campaign = camp;
        resolvedClickId = clickRow.id;
        resolvedSubId = clickRow.sub_id || null;
        attributionMethod = attributionOverride === "pixel" ? "pixel" : "click";
      }
    }

    // 3. Attribution Path B: Coupon Code fallback or direct coupon attribution
    if (!campaign && couponCode) {
      const { data: couponRow } = await supabase
        .from("coupon_codes")
        .select("id, advertiser_id, campaign_id, publisher_id, code, status, uses_count, expires_at, campaign:campaigns(*)")
        .eq("advertiser_id", keyRow.advertiser_id)
        .ilike("code", couponCode)
        .maybeSingle();

      if (!couponRow || couponRow.status !== "active") {
        return new Response(
          JSON.stringify({ ok: false, error: "Active coupon code not found for this advertiser" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (couponRow.expires_at && new Date(couponRow.expires_at).getTime() < Date.now()) {
        return new Response(JSON.stringify({ ok: false, error: "Coupon code has expired" }), {
          status: 422,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (!couponRow.publisher_id) {
        return new Response(
          JSON.stringify({
            ok: false,
            error: "Coupon code is not assigned to a specific publisher and no valid click_id was provided",
          }),
          { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      campaign = Array.isArray(couponRow.campaign) ? couponRow.campaign[0] : couponRow.campaign;
      publisherId = couponRow.publisher_id;
      resolvedCoupon = couponRow.code;
      attributionMethod = "coupon";

      // Increment coupon usage count
      await supabase
        .from("coupon_codes")
        .update({ uses_count: Number(couponRow.uses_count || 0) + 1 })
        .eq("id", couponRow.id);
    } else if (campaign && couponCode) {
      resolvedCoupon = couponCode.toUpperCase();
    }

    if (!campaign || !publisherId) {
      return new Response(
        JSON.stringify({ ok: false, error: "Could not attribute conversion to a valid click or coupon" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 4. Idempotent deduplication on (campaign_id, transaction_id)
    const { data: existingConv } = await supabase
      .from("conversions")
      .select("id, status, payout")
      .eq("campaign_id", campaign.id)
      .eq("transaction_id", transactionId)
      .maybeSingle();

    if (existingConv) {
      return new Response(
        JSON.stringify({
          ok: true,
          duplicate: true,
          conversion_id: existingConv.id,
          status: existingConv.status,
          payout: existingConv.payout,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 5. Calculate commission payout
    let payout = 0;
    if (payoutOverrideRaw && !Number.isNaN(Number(payoutOverrideRaw))) {
      payout = Math.max(0, Number(payoutOverrideRaw));
    } else if (campaign.payout_type === "revshare") {
      payout = Number(((saleAmount * Number(campaign.payout_amount)) / 100).toFixed(2));
    } else {
      payout = Number(Number(campaign.payout_amount).toFixed(2));
    }

    const ip =
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "server";

    // 6. Insert conversion (Postgres trigger handles wallet credits/debits & platform fee on approval)
    const { data: created, error: insertErr } = await supabase
      .from("conversions")
      .insert({
        click_id: resolvedClickId,
        publisher_id: publisherId,
        campaign_id: campaign.id,
        payout,
        sale_amount: saleAmount,
        status,
        transaction_id: transactionId,
        sub_id: resolvedSubId,
        coupon_code: resolvedCoupon,
        currency,
        attribution_method: attributionMethod,
        ip_address: ip,
      })
      .select("id, status, payout, sale_amount, rewardmate_fee, transaction_id, attribution_method")
      .single();

    if (insertErr) throw insertErr;

    return new Response(
      JSON.stringify({
        ok: true,
        duplicate: false,
        conversion_id: created.id,
        campaign_id: campaign.id,
        publisher_id: publisherId,
        transaction_id: created.transaction_id,
        sale_amount: created.sale_amount,
        payout: created.payout,
        rewardmate_fee: created.rewardmate_fee,
        status: created.status,
        attribution_method: created.attribution_method,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("postback error:", err);
    return new Response(JSON.stringify({ ok: false, error: err?.message || "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
