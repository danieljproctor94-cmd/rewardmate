import { Plus } from 'lucide-react';
import { getAppUrl } from '../lib/domain';

export function HeroIntegrationsStrip() {
  return (
    <section
      id="integrations"
      aria-label="Platform Integrations"
      className="w-full bg-white border-b border-slate-200/80 py-9 sm:py-10"
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-8 text-center">
        <p className="text-[11px] sm:text-xs font-bold text-slate-400 tracking-[0.2em] uppercase mb-7 sm:mb-8">
          Integration with your favorite platforms
        </p>

        <div className="flex flex-wrap justify-center items-center gap-x-9 gap-y-6 sm:gap-x-12 md:gap-x-14">
          {/* 1. WordPress */}
          <div
            className="flex flex-col items-center justify-center text-[#020202] opacity-85 hover:opacity-100 transition-opacity select-none"
            title="WordPress"
          >
            <svg
              viewBox="0 0 120 42"
              className="h-9 sm:h-10 w-auto fill-current"
              role="img"
              aria-label="WordPress"
            >
              {/* Emblem */}
              <g transform="translate(49, 1) scale(0.92)">
                <path d="M12 1C5.93 1 1 5.93 1 12s4.93 11 11 11 11-4.93 11-11S18.07 1 12 1zm-9.4 11c0-1.43.32-2.78.89-4l4.89 13.4A9.42 9.42 0 012.6 12zm9.4 9.4c-.92 0-1.81-.14-2.65-.39l2.82-8.19 2.89 7.91c.02.05.04.09.07.13-.96.35-2.01.54-3.13.54zm1.3-13.8c.56-.03 1.07-.09 1.07-.09.5-.06.44-.8-.06-.77 0 0-1.52.12-2.5.12-.92 0-2.46-.12-2.46-.12-.5-.03-.56.74-.06.77 0 0 .48.06.98.09l1.46 4-2.05 6.14-3.41-10.14c.56-.03 1.07-.09 1.07-.09.5-.06.44-.8-.06-.77 0 0-1.52.12-2.5.12-.18 0-.38-.01-.6-.01A9.38 9.38 0 0112 2.6c2.45 0 4.68.94 6.35 2.48-.04 0-.08-.01-.12-.01-.92 0-1.57.8-1.57 1.66 0 .77.44 1.42.92 2.19.36.62.77 1.42.77 2.58 0 .8-.31 1.73-.71 3.02l-.94 3.13-3.4-10.05zm5.23 11.46l2.89-8.35c.54-1.35.72-2.43.72-3.39 0-.35-.02-.67-.07-.97a9.36 9.36 0 011.33 4.85c0 3.47-1.88 6.5-4.68 8.13l-.19-.27z" />
              </g>
              {/* Wordmark */}
              <text
                x="60"
                y="37"
                textAnchor="middle"
                fontFamily="Georgia, 'Times New Roman', serif"
                fontSize="11.5"
                fontWeight="700"
                letterSpacing="1.2"
              >
                WORDPRESS
              </text>
            </svg>
          </div>

          {/* 2. Shopify */}
          <div
            className="flex items-center text-[#020202] opacity-85 hover:opacity-100 transition-opacity select-none"
            title="Shopify"
          >
            <svg
              viewBox="0 0 132 36"
              className="h-8 sm:h-9 w-auto fill-current"
              role="img"
              aria-label="Shopify"
            >
              {/* Clean Bag Silhouette + S */}
              <g transform="translate(2, 3)">
                <path d="M24.2 7.2c-.05-.27-.27-.42-.5-.44l-3.05-.05-2.45-2.4c-.24-.24-.7-.17-.9-.1l-1.22.38C15.35 2.48 14.08.5 11.82.5c-.06 0-.13 0-.2.01C10.97-.08 10.18.02 9.6.02 7.12.02 5.9 3.12 5.52 4.68l-2.72.84c-.84.26-.87.29-.97 1.08L0 27.2 19.6 30.8 27.6 28.8 24.2 7.2zM14.78 5.02l-3.28 1.02c.32-1.24.94-2.47 2.1-2.93.42.54.85 1.2 1.18 1.91zm-3.56-3.16c.36 0 .68.1.95.26-1.29.62-2.04 2.14-2.42 3.9l-2.66.82c.53-1.8 1.77-4.98 4.13-4.98z" />
                <text
                  x="11.4"
                  y="23.2"
                  fill="#ffffff"
                  fontFamily="Poppins, Inter, sans-serif"
                  fontSize="14.5"
                  fontWeight="800"
                  fontStyle="italic"
                  textAnchor="middle"
                >
                  S
                </text>
              </g>
              {/* Wordmark */}
              <text
                x="36"
                y="26"
                fontFamily="Poppins, Inter, sans-serif"
                fontSize="22"
                fontWeight="800"
                fontStyle="italic"
                letterSpacing="-0.7"
              >
                shopify
              </text>
            </svg>
          </div>

          {/* 3. WooCommerce */}
          <div
            className="flex items-center text-[#020202] opacity-85 hover:opacity-100 transition-opacity select-none"
            title="WooCommerce"
          >
            <svg
              viewBox="0 0 164 34"
              className="h-7 sm:h-8 w-auto fill-current"
              role="img"
              aria-label="WooCommerce"
            >
              {/* WOO bubble */}
              <rect x="0" y="3" width="52" height="24" rx="6" />
              <polygon points="34,27 42,27 40,33" />
              <text
                x="26"
                y="20.2"
                fill="#ffffff"
                fontFamily="Poppins, Inter, sans-serif"
                fontSize="13.5"
                fontWeight="800"
                textAnchor="middle"
                letterSpacing="-0.5"
              >
                WOO
              </text>
              {/* Commerce text */}
              <text
                x="58"
                y="22.5"
                fontFamily="Poppins, Inter, sans-serif"
                fontSize="17.5"
                fontWeight="700"
                letterSpacing="-0.4"
              >
                Commerce
              </text>
            </svg>
          </div>

          {/* 4. Webflow */}
          <div
            className="flex items-center text-[#020202] opacity-85 hover:opacity-100 transition-opacity select-none"
            title="Webflow"
          >
            <svg
              viewBox="0 0 140 34"
              className="h-7 sm:h-8 w-auto fill-current"
              role="img"
              aria-label="Webflow"
            >
              {/* Webflow W emblem */}
              <path d="M35.5 6L28.7 28h-6.4l-3.6-12.1L14.9 28H8.5L2 6h6.4l3.3 13.7L15.6 6h5.5l3.7 13.7L28.4 6h7.1z" />
              {/* Wordmark */}
              <text
                x="43"
                y="24"
                fontFamily="Poppins, Inter, sans-serif"
                fontSize="20.5"
                fontWeight="700"
                letterSpacing="-0.6"
              >
                Webflow
              </text>
            </svg>
          </div>

          {/* 5. Wix */}
          <div
            className="flex items-center text-[#020202] opacity-85 hover:opacity-100 transition-opacity select-none"
            title="Wix"
          >
            <svg
              viewBox="0 0 74 32"
              className="h-6 sm:h-7 w-auto fill-current"
              role="img"
              aria-label="Wix"
            >
              <text
                x="37"
                y="25"
                textAnchor="middle"
                fontFamily="Poppins, Inter, sans-serif"
                fontSize="27"
                fontWeight="800"
                letterSpacing="1.5"
              >
                WIX
              </text>
            </svg>
          </div>

          {/* 6. Custom Integrations (+ S2S / Pixel API) */}
          <a
            href={getAppUrl('/register/advertiser')}
            className="flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-[#020202] hover:text-[#0052FF] transition-colors group"
          >
            <span className="h-9 w-9 rounded-full bg-[#0052FF]/12 text-[#0052FF] flex items-center justify-center shrink-0 group-hover:bg-[#0052FF] group-hover:text-white transition-colors">
              <Plus className="h-4.5 w-4.5 stroke-[2.5]" />
            </span>
            <span>Custom Integrations</span>
          </a>
        </div>
      </div>
    </section>
  );
}
