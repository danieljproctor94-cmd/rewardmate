import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function detectDevice(ua: string): string {
  const lower = ua.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(lower)) return "tablet";
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/.test(lower)) return "mobile";
  return "desktop";
}

function getRootDomain(hostname: string): string {
  const parts = hostname.toLowerCase().replace(/^www\./, "").split(".");
  if (parts.length <= 2) return parts.join(".");
  // Handle .com.au / .co.uk / .co.nz
  const lastTwo = parts.slice(-2).join(".");
  if (["com.au", "net.au", "org.au", "co.uk", "co.nz"].includes(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join(".");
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
        (parsedDeep.protocol === "https:" || parsedDeep.protocol === "http:") &&
        getRootDomain(parsedDeep.hostname) === getRootDomain(parsedLanding.hostname)
      ) {
        targetUrl = parsedDeep.toString();
      }
    } catch {
      // Fall back to default campaign landing page if invalid URL
    }
  }

  try {
    const finalUrl = new URL(targetUrl);
    finalUrl.searchParams.set("rm_click_id", clickId);
    finalUrl.searchParams.set("rm_code", code);
    finalUrl.searchParams.set("utm_source", "rewardmate");
    finalUrl.searchParams.set("utm_medium", "affiliate");
    if (sub1) finalUrl.searchParams.set("rm_sub1", sub1);
    return finalUrl.toString();
  } catch {
    return targetUrl;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const code = (url.searchParams.get("code") || "").trim();
    const sub1 = url.searchParams.get("sub1")?.trim() || null;
    const sub2 = url.searchParams.get("sub2")?.trim() || null;
    const deepUrl = url.searchParams.get("url")?.trim() || null;
    const mode = url.searchParams.get("mode") || "redirect";

    if (!code) {
      return new Response(JSON.stringify({ ok: false, error: "Missing tracking code" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // 1. Look up affiliate link + campaign (case-insensitive)
    const { data: link, error: linkErr } = await supabase
      .from("affiliate_links")
      .select("id, publisher_id, campaign_id, code, campaign:campaigns(*)")
      .ilike("code", code)
      .maybeSingle();

    if (linkErr || !link || !link.campaign) {
      return new Response(JSON.stringify({ ok: false, error: "Tracking link not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const campaign: any = Array.isArray(link.campaign) ? link.campaign[0] : link.campaign;

    if (campaign.status !== "active") {
      return new Response(
        JSON.stringify({ ok: false, error: "This campaign is currently paused or inactive" }),
        { status: 410, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Verify publisher is not suspended/rejected for this campaign
    const { data: app } = await supabase
      .from("program_applications")
      .select("status")
      .eq("publisher_id", link.publisher_id)
      .eq("campaign_id", link.campaign_id)
      .maybeSingle();

    if (app && (app.status === "suspended" || app.status === "rejected")) {
      return new Response(
        JSON.stringify({ ok: false, error: "Affiliate link is no longer active" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 3. Extract client metadata
    const ip =
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    const ua = req.headers.get("user-agent") || "unknown";
    const referrer = url.searchParams.get("ref") || req.headers.get("referer") || "Direct";
    const country = req.headers.get("cf-ipcountry") || "AU";
    const deviceType = detectDevice(ua);
    const cookieId = crypto.randomUUID();

    const previewDest = deepUrl || campaign.landing_page_url;

    // 4. Insert click row
    const { data: clickRow, error: clickErr } = await supabase
      .from("clicks")
      .insert({
        link_id: link.id,
        publisher_id: link.publisher_id,
        campaign_id: link.campaign_id,
        ip_address: ip,
        user_agent: ua.slice(0, 500),
        referrer: referrer.slice(0, 500),
        sub_id: sub1,
        sub_id_2: sub2,
        destination_url: previewDest,
        country,
        device_type: deviceType,
        cookie_id: cookieId,
      })
      .select("id")
      .single();

    if (clickErr || !clickRow) {
      throw clickErr || new Error("Failed to insert click");
    }

    const clickId = clickRow.id;
    const redirectUrl = buildDestinationUrl(
      campaign.landing_page_url,
      deepUrl,
      campaign.allow_deeplinks !== false,
      clickId,
      link.code,
      sub1
    );

    // 5. If CPC campaign, log approved CPC conversion automatically
    if (campaign.payout_type === "cpc" && Number(campaign.payout_amount) > 0) {
      await supabase.from("conversions").insert({
        click_id: clickId,
        publisher_id: link.publisher_id,
        campaign_id: link.campaign_id,
        payout: Number(campaign.payout_amount),
        sale_amount: 0,
        status: "approved",
        transaction_id: `CPC-${clickId}`,
        sub_id: sub1,
        attribution_method: "click",
        ip_address: ip,
      });
    }

    const cookieMaxAge = (campaign.cookie_window_days || 30) * 86400;
    const setCookie = `rm_click_id=${clickId}; Max-Age=${cookieMaxAge}; Path=/; SameSite=Lax; Secure`;

    if (mode === "json") {
      return new Response(
        JSON.stringify({
          ok: true,
          click_id: clickId,
          redirect_url: redirectUrl,
          campaign_name: campaign.name,
          cookie_window_days: campaign.cookie_window_days || 30,
        }),
        {
          status: 200,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
            "Set-Cookie": setCookie,
          },
        }
      );
    }

    return new Response(null, {
      status: 302,
      headers: {
        ...corsHeaders,
        Location: redirectUrl,
        "Set-Cookie": setCookie,
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err: any) {
    console.error("track-click error:", err);
    return new Response(JSON.stringify({ ok: false, error: err?.message || "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
