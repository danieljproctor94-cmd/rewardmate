import { useEffect, useRef, useState } from 'react';
import { Sparkles, X, Send, Copy, Check, RotateCcw, ArrowUpRight } from 'lucide-react';
import { toast } from 'sonner';

export interface AskAiContext {
  role: 'publisher' | 'advertiser' | 'admin';
  userName?: string;
  businessName?: string;
  stats: Record<string, string | number | boolean | null | undefined>;
  campaigns: Array<{
    name: string;
    payout_type: string;
    payout_amount: number;
    status: string;
    landing_page_url?: string;
  }>;
  links?: Array<{
    code: string;
    campaign_name?: string;
  }>;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface AskAiDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  context: AskAiContext;
}

const PUBLISHER_PROMPTS = [
  'Analyse my current performance, clicks, and EPC — what should I focus on next?',
  'Write a high-converting TikTok / Reels script for my top active offer with my tracking link.',
  'Draft a short promotional email for my audience using my active offer.',
  'How do I track SubIDs and deep links on click.rewardmate.com.au?',
];

const ADVERTISER_PROMPTS = [
  'Walk me through setting up Shopify or WooCommerce conversion tracking step-by-step.',
  'Write a compelling campaign description and affiliate pitch for my offers.',
  'Review my current clicks, conversions, and affiliate setup — how can I recruit more partners?',
  'Explain how clickless promo codes and S2S postbacks work on Reward Mate.',
];

function buildLocalFallbackReply(prompt: string, context: AskAiContext): string {
  const lower = prompt.toLowerCase();
  const topCamp = context.campaigns[0];
  const topLink = context.links?.[0];
  const trackingUrl = topLink
    ? `https://click.rewardmate.com.au/r/${topLink.code}`
    : 'https://click.rewardmate.com.au/r/YOUR_CODE';

  if (lower.includes('subid') || lower.includes('deep link') || lower.includes('click.rewardmate')) {
    return [
      `Your Reward Mate tracking links run on **https://click.rewardmate.com.au**:`,
      '',
      `• **Standard link**: \`${trackingUrl}\``,
      `• **With SubIDs**: \`${trackingUrl}?sub1=tiktok&sub2=bio_link\``,
      `• **With Deep Link**: \`${trackingUrl}?sub1=review&url=https%3A%2F%2Fmerchant.com.au%2Fproduct\``,
      '',
      'Open **Opportunities → Deep Link & SubID Builder** to generate encoded URLs in one click and view per-SubID performance inside **Reporting**.',
    ].join('\n');
  }

  if (lower.includes('shopify') || lower.includes('woocommerce') || lower.includes('postback') || lower.includes('pixel')) {
    return [
      'Here is the fastest way to enable conversion tracking on **Reward Mate**:',
      '',
      '1. Open **Tracking & API** in your Advertiser sidebar and copy your **First-Party Attribution Pixel**:',
      '   `<script src="https://click.rewardmate.com.au/rm-pixel.js" async></script>`',
      '2. Paste that script in your store `<head>` so every visitor arriving with `?rm_click_id=...` gets a 30-day first-party cookie.',
      '3. On your Order Confirmation / Thank You page (or server webhook), call `window.RewardMate.trackConversion(...)` or fire a GET/POST to `https://click.rewardmate.com.au/api/postback` with your secret, `click_id` (or `coupon`), `order_id`, and `amount`.',
      '4. Use the built-in **End-to-End Test** button inside **Tracking & API** to verify a click and test conversion before launching.',
    ].join('\n');
  }

  if (lower.includes('email') || lower.includes('tiktok') || lower.includes('script') || lower.includes('copy') || lower.includes('pitch')) {
    const offerName = topCamp?.name || 'your Reward Mate partner offer';
    const payoutText = topCamp
      ? topCamp.payout_type === 'revshare'
        ? `${topCamp.payout_amount}% commission`
        : `$${Number(topCamp.payout_amount).toFixed(2)} AUD CPA`
      : 'performance commission';

    return [
      `Here is a ready-to-use promo draft tailored to **${offerName}** (${payoutText}):`,
      '',
      `**Hook / Subject**: Quick Aussie win — don't miss ${offerName}`,
      '',
      `**Body**:`,
      `I've been testing ${offerName} lately and it's easily one of the strongest offers available right now in Australia. If you've been thinking about checking it out, use my direct partner link below so you get straight to the current promo page:`,
      '',
      `👉 ${trackingUrl}?sub1=promo_post`,
      '',
      `Tip: Swap \`sub1=promo_post\` for \`sub1=email_1\` or \`sub1=reels\` so you can compare exact conversions inside **Reporting**.`,
    ].join('\n');
  }

  const statSummary = Object.entries(context.stats)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `• **${k}**: ${v}`)
    .join('\n');

  return [
    `Here is a live snapshot of your **Reward Mate** ${context.role} account:`,
    '',
    statSummary || '• Account connected and ready.',
    '',
    topCamp
      ? `Your top active offer is **${topCamp.name}** (${topCamp.payout_type === 'revshare' ? `${topCamp.payout_amount}%` : `$${Number(topCamp.payout_amount).toFixed(2)} AUD ${topCamp.payout_type.toUpperCase()}`}).`
      : 'You have no active campaigns linked yet — head to **Advertisers** or **My Campaigns** to get started.',
    '',
    'Ask me to write ad copy, TikTok scripts, promo emails, SubID link structures, or Shopify/WooCommerce tracking setup steps anytime!',
  ].join('\n');
}

async function queryRewardMateAi(
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  context: AskAiContext
): Promise<{ reply: string; poweredBy: 'workers-ai' | 'local-fallback' }> {
  const isLocal =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  const endpoints = isLocal
    ? ['/api/ai/chat', 'https://app.rewardmate.com.au/api/ai/chat']
    : ['/api/ai/chat'];

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages, context }),
      });
      if (!res.ok) continue;
      const data = await res.json().catch(() => null);
      if (data?.ok && typeof data.reply === 'string' && data.reply.trim()) {
        return { reply: data.reply.trim(), poweredBy: 'workers-ai' };
      }
    } catch {
      // try next endpoint or graceful fallback
    }
  }

  const lastUserMsg = messages[messages.length - 1]?.content || '';
  return {
    reply: buildLocalFallbackReply(lastUserMsg, context),
    poweredBy: 'local-fallback',
  };
}

function renderFormattedLine(line: string) {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-[#020202]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-100 text-[#0052FF] font-mono text-[11px] break-all"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function AskAiDrawer({ isOpen, onClose, context }: AskAiDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  if (!isOpen) return null;

  const starterPrompts =
    context.role === 'advertiser' ? ADVERTISER_PROMPTS : PUBLISHER_PROMPTS;

  const sendMessageText = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const { reply } = await queryRewardMateAi(
        nextHistory.map((m) => ({ role: m.role, content: m.content })),
        context
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          content: reply,
        },
      ]);
    } catch {
      toast.error('Could not reach Reward Mate AI right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success('Copied response to clipboard!');
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px] animate-in fade-in duration-150 font-sans">
      {/* Backdrop */}
      <div className="flex-1" onClick={onClose} />

      {/* Drawer Panel */}
      <aside className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-[#7c3aed]/[0.06] via-[#0052FF]/[0.06] to-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#7c3aed] to-[#0052FF] text-white flex items-center justify-center shadow-sm shrink-0">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#020202] leading-tight">
                Reward Mate AI
              </h2>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span className="text-[10px] font-semibold text-slate-500">
                  Connected to your live {context.role} data
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                title="Clear conversation"
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              title="Close"
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {/* Live Context Strip */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center gap-2 text-[10px] font-semibold text-slate-600 shrink-0">
          <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[#0052FF] font-bold">
            {context.campaigns.length} {context.campaigns.length === 1 ? 'Offer' : 'Offers'}
          </span>
          {Object.entries(context.stats)
            .slice(0, 3)
            .map(([label, value]) => (
              <span
                key={label}
                className="px-2 py-0.5 rounded-full bg-white border border-slate-200"
              >
                {label}: <strong className="text-slate-900">{String(value ?? 0)}</strong>
              </span>
            ))}
        </div>

        {/* Chat Feed */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-5 pt-2">
              <div className="rounded-2xl bg-gradient-to-br from-[#0052FF]/[0.05] to-[#7c3aed]/[0.06] border border-[#0052FF]/15 p-4 space-y-1.5">
                <div className="text-xs font-extrabold text-[#020202]">
                  G&apos;day {context.userName?.split(' ')[0] || 'there'} 👋
                </div>
                <p className="text-xs text-[#3F3F3F] leading-relaxed">
                  I&apos;m your Reward Mate AI co-pilot. Ask me to analyse your performance, draft
                  high-converting ad/email copy using your live tracking links, or troubleshoot
                  Shopify, WooCommerce &amp; S2S postbacks.
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Suggested Prompts
                </div>
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessageText(prompt)}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 bg-white hover:border-[#0052FF]/40 hover:bg-[#0052FF]/[0.03] transition-all flex items-start justify-between gap-3 group cursor-pointer"
                  >
                    <span className="text-xs font-medium text-slate-700 group-hover:text-[#020202] leading-snug">
                      {prompt}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#0052FF] shrink-0 mt-0.5" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#0052FF] text-white rounded-br-sm font-medium'
                      : 'bg-slate-50 border border-slate-200/80 text-slate-700 rounded-bl-sm'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <div className="space-y-1.5">
                      {msg.content.split('\n').map((line, i) =>
                        line.trim() === '' ? (
                          <div key={i} className="h-1" />
                        ) : (
                          <p key={i} className="whitespace-pre-wrap break-words">
                            {renderFormattedLine(line)}
                          </p>
                        )
                      )}
                    </div>
                  )}
                </div>

                {msg.role === 'assistant' && (
                  <button
                    type="button"
                    onClick={() => handleCopy(msg.id, msg.content)}
                    className="mt-1.5 ml-1 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 hover:text-[#0052FF] transition-colors cursor-pointer"
                  >
                    {copiedId === msg.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600" />
                        <span className="text-emerald-600">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-start">
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-2 text-xs text-slate-500">
                <span className="h-2 w-2 rounded-full bg-[#0052FF] animate-bounce [animation-delay:-0.2s]" />
                <span className="h-2 w-2 rounded-full bg-[#7c3aed] animate-bounce [animation-delay:-0.1s]" />
                <span className="h-2 w-2 rounded-full bg-[#38BDF8] animate-bounce" />
                <span className="ml-1 font-medium">Thinking...</span>
              </div>
            </div>
          )}
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessageText(input);
          }}
          className="p-4 border-t border-slate-100 bg-white shrink-0"
        >
          <div className="flex items-end gap-2 bg-slate-50 border border-slate-200 rounded-2xl p-2 focus-within:border-[#0052FF] focus-within:bg-white transition-colors">
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessageText(input);
                }
              }}
              placeholder="Ask anything about offers, copy, SubIDs, or tracking..."
              className="flex-1 bg-transparent px-2 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none resize-none max-h-28"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="h-9 w-9 rounded-xl bg-gradient-to-r from-[#7c3aed] to-[#0052FF] hover:from-[#6d28d9] hover:to-[#003ECC] text-white flex items-center justify-center shrink-0 transition-all disabled:opacity-40 cursor-pointer shadow-sm"
              title="Send"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
          <p className="text-[10px] text-slate-400 mt-2 text-center">
            Powered by Cloudflare Workers AI · Press Enter to send
          </p>
        </form>
      </aside>
    </div>
  );
}
