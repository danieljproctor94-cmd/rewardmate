import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, Mail, Send, ShieldCheck } from 'lucide-react';
import type { Message } from '../lib/mockDatabase';

interface MessagesChatPanelProps {
  currentUser: {
    id: string;
    full_name?: string;
    business_name?: string;
    email?: string;
    avatar_url?: string;
    user_type?: string;
  };
  contacts: any[];
  messages: Message[];
  selectedContact: any | null;
  onSelectContact: (contact: any) => void;
  newMessageText: string;
  onNewMessageTextChange: (val: string) => void;
  onSendMessage: (e: React.FormEvent) => Promise<void> | void;
  sending?: boolean;
  onMarkRead?: (contactId: string) => void;
  emptyContactsText?: string;
  emptySelectionText?: string;
  showRoleFilters?: boolean;
  roleFilter?: 'all' | 'brands' | 'affiliates';
  onRoleFilterChange?: (filter: 'all' | 'brands' | 'affiliates') => void;
}

function formatDayLabel(isoDate: string): string {
  const date = new Date(isoDate);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfDate) / 86400000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

function getDisplayName(person: any): string {
  return person?.business_name || person?.full_name || person?.email || 'Partner';
}

export function MessagesChatPanel({
  currentUser,
  contacts,
  messages,
  selectedContact,
  onSelectContact,
  newMessageText,
  onNewMessageTextChange,
  onSendMessage,
  sending = false,
  onMarkRead,
  emptyContactsText = 'No contacts available yet.',
  emptySelectionText = 'Select a conversation to view full message history.',
  showRoleFilters = false,
  roleFilter = 'all',
  onRoleFilterChange,
}: MessagesChatPanelProps) {
  const [searchText, setSearchText] = useState('');
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const prevContactIdRef = useRef<string | null>(null);
  const prevMsgCountRef = useRef<number>(0);

  const threadMessages = useMemo(() => {
    if (!selectedContact) return [];
    return messages
      .filter(
        (m) =>
          (m.sender_id === currentUser.id && m.receiver_id === selectedContact.id) ||
          (m.sender_id === selectedContact.id && m.receiver_id === currentUser.id)
      )
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }, [messages, currentUser.id, selectedContact]);

  const sortedContacts = useMemo(() => {
    const filtered = contacts.filter((c) => {
      if (showRoleFilters && roleFilter !== 'all') {
        if (roleFilter === 'brands' && c.user_type !== 'advertiser') return false;
        if (roleFilter === 'affiliates' && c.user_type !== 'publisher') return false;
      }
      if (!searchText.trim()) return true;
      const q = searchText.toLowerCase();
      return (
        (c.business_name || '').toLowerCase().includes(q) ||
        (c.full_name || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      const aLast = messages
        .filter((m) => m.sender_id === a.id || m.receiver_id === a.id)
        .reduce((max, m) => Math.max(max, new Date(m.created_at).getTime()), 0);
      const bLast = messages
        .filter((m) => m.sender_id === b.id || m.receiver_id === b.id)
        .reduce((max, m) => Math.max(max, new Date(m.created_at).getTime()), 0);
      if (bLast !== aLast) return bLast - aLast;
      return getDisplayName(a).localeCompare(getDisplayName(b));
    });
  }, [contacts, messages, searchText, showRoleFilters, roleFilter]);

  const scrollToBottom = (smooth = true) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    setShowScrollBottom(false);
  };

  // Mark incoming messages as read when a conversation is opened or receives new messages
  useEffect(() => {
    if (!selectedContact || !onMarkRead) return;
    const hasUnread = threadMessages.some(
      (m) => m.sender_id === selectedContact.id && m.receiver_id === currentUser.id && !m.read
    );
    if (hasUnread) {
      onMarkRead(selectedContact.id);
    }
  }, [selectedContact, threadMessages, currentUser.id, onMarkRead]);

  // Auto-scroll on contact switch or new message (only if user is near bottom so scrolling back is never interrupted)
  useEffect(() => {
    const el = scrollContainerRef.current;
    const switchedContact = prevContactIdRef.current !== (selectedContact?.id || null);
    const addedMessage = threadMessages.length > prevMsgCountRef.current;

    if (switchedContact) {
      setTimeout(() => scrollToBottom(false), 20);
    } else if (addedMessage && el) {
      const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
      const lastMsg = threadMessages[threadMessages.length - 1];
      if (distanceFromBottom < 160 || lastMsg?.sender_id === currentUser.id) {
        setTimeout(() => scrollToBottom(true), 20);
      } else {
        setShowScrollBottom(true);
      }
    }

    prevContactIdRef.current = selectedContact?.id || null;
    prevMsgCountRef.current = threadMessages.length;
  }, [selectedContact?.id, threadMessages.length, currentUser.id]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 180);
  };

  return (
    <div className="bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-150px)] min-h-[540px] max-h-[820px] font-sans">
      {/* Left Sidebar: Contacts List */}
      <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-100 flex flex-col min-h-0 bg-slate-50/30">
        <div className="p-4 border-b border-slate-100 space-y-2.5 bg-white shrink-0">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Conversations
            </h3>
            <span className="text-[10px] font-bold text-slate-400">
              {sortedContacts.length} {sortedContacts.length === 1 ? 'contact' : 'contacts'}
            </span>
          </div>

          <input
            type="text"
            placeholder="Search conversations..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl h-9 px-3 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
          />

          {showRoleFilters && onRoleFilterChange && (
            <div className="flex items-center gap-1.5 pt-0.5">
              {(['all', 'brands', 'affiliates'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => onRoleFilterChange(f)}
                  className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold capitalize transition-colors cursor-pointer ${
                    roleFilter === f
                      ? 'bg-[#0052FF] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
          {sortedContacts.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400 font-medium">
              {emptyContactsText}
            </div>
          ) : (
            sortedContacts.map((contact) => {
              const isSelected = selectedContact?.id === contact.id;
              const contactMsgs = messages.filter(
                (m) =>
                  (m.sender_id === currentUser.id && m.receiver_id === contact.id) ||
                  (m.sender_id === contact.id && m.receiver_id === currentUser.id)
              );
              const lastMsg = contactMsgs[contactMsgs.length - 1];
              const unreadCount = contactMsgs.filter(
                (m) => m.sender_id === contact.id && m.receiver_id === currentUser.id && !m.read
              ).length;
              const displayName = getDisplayName(contact);

              return (
                <button
                  key={contact.id}
                  type="button"
                  onClick={() => onSelectContact(contact)}
                  className={`w-full p-3.5 text-left flex items-start gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#0052FF]/[0.07] border-l-4 border-[#0052FF]'
                      : 'hover:bg-white'
                  }`}
                >
                  {contact.avatar_url ? (
                    <img
                      src={contact.avatar_url}
                      alt={displayName}
                      className="h-9 w-9 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="h-9 w-9 rounded-full bg-[#0052FF]/10 text-[#0052FF] flex items-center justify-center font-extrabold text-xs shrink-0">
                      {displayName.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {displayName}
                      </span>
                      {lastMsg && (
                        <span className="text-[9px] font-semibold text-slate-400 shrink-0">
                          {formatDayLabel(lastMsg.created_at) === 'Today'
                            ? new Date(lastMsg.created_at).toLocaleTimeString('en-AU', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : formatDayLabel(lastMsg.created_at)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p className="text-[11px] text-slate-500 truncate">
                        {lastMsg
                          ? `${lastMsg.sender_id === currentUser.id ? 'You: ' : ''}${lastMsg.body}`
                          : `${contact.user_type || 'partner'} · Start a conversation`}
                      </p>
                      {unreadCount > 0 && (
                        <span className="bg-[#0052FF] text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-full min-w-[18px] text-center shrink-0">
                          {unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Pane: Permanent Scrollable Chat History */}
      <div className="md:col-span-8 flex flex-col min-h-0 relative bg-white">
        {selectedContact ? (
          <>
            {/* Conversation Header */}
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                {selectedContact.avatar_url ? (
                  <img
                    src={selectedContact.avatar_url}
                    alt={getDisplayName(selectedContact)}
                    className="h-9 w-9 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="h-9 w-9 rounded-full bg-[#0052FF]/10 text-[#0052FF] flex items-center justify-center font-extrabold text-xs shrink-0">
                    {getDisplayName(selectedContact).charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 text-left">
                  <h3 className="text-xs font-extrabold text-slate-900 truncate">
                    {getDisplayName(selectedContact)}
                  </h3>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400 font-semibold">
                    <span className="uppercase tracking-wider">{selectedContact.user_type}</span>
                    {selectedContact.full_name && selectedContact.business_name && (
                      <span>· {selectedContact.full_name}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-semibold text-emerald-600 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-full shrink-0">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Saved permanently ({threadMessages.length})</span>
              </div>
            </div>

            {/* Scrollable Message History */}
            <div
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-4 bg-[#FAFAFA]/70"
            >
              {threadMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-2 py-12">
                  <Mail className="h-9 w-9 text-slate-300" />
                  <p className="text-xs font-bold text-slate-500">
                    No messages yet with {getDisplayName(selectedContact)}.
                  </p>
                  <p className="text-[11px] text-slate-400">
                    All messages are saved permanently in your account history.
                  </p>
                </div>
              ) : (
                threadMessages.map((m, idx) => {
                  const isMe = m.sender_id === currentUser.id;
                  const currentDay = formatDayLabel(m.created_at);
                  const prevDay = idx > 0 ? formatDayLabel(threadMessages[idx - 1].created_at) : null;
                  const showDayDivider = idx === 0 || currentDay !== prevDay;

                  return (
                    <div key={m.id} className="space-y-3">
                      {showDayDivider && (
                        <div className="flex items-center justify-center my-2">
                          <span className="px-3 py-1 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-500 shadow-2xs">
                            {currentDay}
                          </span>
                        </div>
                      )}

                      <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} w-full space-y-1`}>
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 select-none">
                          <span>{isMe ? getDisplayName(currentUser) : getDisplayName(selectedContact)}</span>
                        </div>
                        <div
                          className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-xs shadow-xs leading-relaxed text-left ${
                            isMe
                              ? 'bg-[#0052FF] text-white rounded-tr-sm'
                              : 'bg-white text-slate-800 rounded-tl-sm border border-slate-200/80'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words font-medium">{m.body}</p>
                          <div
                            className={`text-[9px] mt-1 font-semibold ${
                              isMe ? 'text-blue-100 text-right' : 'text-slate-400'
                            }`}
                          >
                            {new Date(m.created_at).toLocaleTimeString('en-AU', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {showScrollBottom && (
              <button
                type="button"
                onClick={() => scrollToBottom(true)}
                className="absolute bottom-20 right-6 bg-white hover:bg-slate-50 border border-slate-200 text-[#0052FF] text-[11px] font-bold px-3 py-1.5 rounded-full shadow-md flex items-center gap-1 cursor-pointer transition-all"
              >
                <ArrowDown className="h-3.5 w-3.5" />
                <span>Jump to latest</span>
              </button>
            )}

            {/* Composer */}
            <form
              onSubmit={onSendMessage}
              className="p-4 border-t border-slate-100 flex items-center gap-3 bg-white shrink-0"
            >
              <input
                type="text"
                placeholder={`Message ${getDisplayName(selectedContact)}...`}
                value={newMessageText}
                onChange={(e) => onNewMessageTextChange(e.target.value)}
                disabled={sending}
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl h-11 px-4 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
              />
              <button
                type="submit"
                disabled={sending || !newMessageText.trim()}
                className="bg-[#0052FF] hover:bg-[#003ECC] text-white font-bold h-11 px-5 rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50 shrink-0"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{sending ? 'Sending...' : 'Send'}</span>
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400 space-y-2 p-6">
            <Mail className="h-10 w-10 text-slate-300" />
            <p className="text-xs font-bold">{emptySelectionText}</p>
          </div>
        )}
      </div>
    </div>
  );
}
