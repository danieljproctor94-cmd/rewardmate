import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  DollarSign,
  ExternalLink,
  Eye,
  Globe,
  Kanban,
  List,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  PIPELINE_STAGES,
  addAdminLeadNote,
  approveBusinessLeadAccount,
  createManualAdminLead,
  getAdminLeads,
  updateAdminLead,
} from '../../lib/leadsApi';
import type { AdminLead, LeadPriority, LeadSource, LeadStage } from '../../lib/leadsApi';
import { sendGmailMessage } from '../../lib/gmailApi';
import type { AdminEmailMessage, GmailAlias } from '../../lib/gmailApi';
import { getWebsiteFaviconUrl } from '../../lib/favicon';

interface AdminLeadPipelineTabProps {
  adminName: string;
  profiles: any[];
  onRefreshParent: () => Promise<void>;
  onOpenDirectChat?: (profileId: string) => void;
  gmailConnected?: boolean;
  gmailSendFrom?: string;
  gmailAliases?: GmailAlias[];
  gmailMessages?: AdminEmailMessage[];
  onGmailSent?: () => Promise<void>;
  onOpenGmailTab?: () => void;
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
}

function getSourceMeta(source: LeadSource) {
  switch (source) {
    case 'business_application':
      return {
        label: 'Business App',
        fullLabel: 'Business Account Application',
        badgeClass: 'bg-[#0052FF]/10 text-[#0052FF] border-[#0052FF]/20',
      };
    case 'contact_form':
      return {
        label: 'Contact Form',
        fullLabel: 'Website Contact Form',
        badgeClass: 'bg-sky-50 text-sky-700 border-sky-200/80',
      };
    default:
      return {
        label: 'Manual',
        fullLabel: 'Manual Pipeline Lead',
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
      };
  }
}

function getPriorityMeta(priority: LeadPriority) {
  switch (priority) {
    case 'high':
      return { label: 'High', dot: 'bg-rose-500', pill: 'bg-rose-50 text-rose-700 border-rose-200' };
    case 'low':
      return { label: 'Low', dot: 'bg-slate-400', pill: 'bg-slate-100 text-slate-600 border-slate-200' };
    default:
      return { label: 'Medium', dot: 'bg-amber-500', pill: 'bg-amber-50 text-amber-700 border-amber-200' };
  }
}

export function AdminLeadPipelineTab({
  adminName,
  profiles,
  onRefreshParent,
  onOpenDirectChat,
  gmailConnected = false,
  gmailSendFrom = '',
  gmailAliases = [],
  gmailMessages = [],
  onGmailSent,
  onOpenGmailTab,
}: AdminLeadPipelineTabProps) {
  const [leads, setLeads] = useState<AdminLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [sourceFilter, setSourceFilter] = useState<'all' | LeadSource>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showLostColumn, setShowLostColumn] = useState(false);

  // Drag & drop state
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<LeadStage | null>(null);

  // Detail drawer state
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [savingAction, setSavingAction] = useState(false);
  const [editValueInput, setEditValueInput] = useState('');
  const [editFollowUpInput, setEditFollowUpInput] = useState('');

  // Inline Gmail composer state inside Lead Drawer
  const [showLeadGmailComposer, setShowLeadGmailComposer] = useState(false);
  const [leadEmailFrom, setLeadEmailFrom] = useState(gmailSendFrom);
  const [leadEmailSubject, setLeadEmailSubject] = useState('');
  const [leadEmailBody, setLeadEmailBody] = useState('');
  const [sendingLeadEmail, setSendingLeadEmail] = useState(false);

  // Add Lead modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newCompany, setNewCompany] = useState('');
  const [newContact, setNewContact] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newWebsite, setNewWebsite] = useState('');
  const [newCategory, setNewCategory] = useState('Retail & E-commerce');
  const [newValue, setNewValue] = useState('');
  const [newPriority, setNewPriority] = useState<LeadPriority>('high');
  const [newStage, setNewStage] = useState<LeadStage>('new');
  const [newMessage, setNewMessage] = useState('');
  const [creatingLead, setCreatingLead] = useState(false);

  const loadLeads = async () => {
    try {
      setLoading(true);
      const list = await getAdminLeads(profiles.length > 0 ? profiles : undefined);
      setLeads(list);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load lead pipeline.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeads();
  }, [profiles.length]);

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) || null,
    [leads, selectedLeadId]
  );

  useEffect(() => {
    if (selectedLead) {
      setEditValueInput(String(selectedLead.estimated_value || 0));
      setEditFollowUpInput(selectedLead.next_follow_up || '');
      setShowLeadGmailComposer(false);
      setLeadEmailFrom(gmailSendFrom || '');
      setLeadEmailSubject(`Reward Mate Australia — ${selectedLead.company_name}`);
      setLeadEmailBody('');
    }
  }, [selectedLead?.id, gmailSendFrom]);

  const selectedLeadEmails = useMemo(() => {
    if (!selectedLead) return [];
    const targetEmail = (selectedLead.email || '').trim().toLowerCase();
    return gmailMessages
      .filter(
        (m) =>
          (m.lead_id && m.lead_id === selectedLead.id) ||
          (targetEmail &&
            ((m.contact_email || '').toLowerCase() === targetEmail ||
              (m.from_email || '').toLowerCase() === targetEmail ||
              (m.to_email || '').toLowerCase() === targetEmail))
      )
      .sort((a, b) => new Date(b.sent_at).getTime() - new Date(a.sent_at).getTime());
  }, [selectedLead, gmailMessages]);

  const handleSendLeadGmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !leadEmailBody.trim() || sendingLeadEmail) return;
    setSendingLeadEmail(true);
    try {
      const latestThread = selectedLeadEmails[0];
      await sendGmailMessage({
        to: selectedLead.email,
        subject: leadEmailSubject.trim() || `Reward Mate Australia — ${selectedLead.company_name}`,
        body_text: leadEmailBody.trim(),
        send_from_email: leadEmailFrom.trim() || gmailSendFrom || undefined,
        lead_id: selectedLead.id,
        thread_id: latestThread?.gmail_thread_id || null,
        in_reply_to: latestThread?.rfc_message_id || null,
      });
      setLeadEmailBody('');
      setShowLeadGmailComposer(false);
      if (selectedLead.stage === 'new') {
        await handleMoveStage(selectedLead, 'contacted');
      }
      if (onGmailSent) await onGmailSent();
      toast.success(`Gmail sent to ${selectedLead.email}!`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send Gmail.');
    } finally {
      setSendingLeadEmail(false);
    }
  };

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      if (sourceFilter !== 'all' && lead.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        lead.company_name.toLowerCase().includes(q) ||
        lead.contact_name.toLowerCase().includes(q) ||
        lead.email.toLowerCase().includes(q) ||
        (lead.phone || '').toLowerCase().includes(q) ||
        (lead.category || '').toLowerCase().includes(q) ||
        (lead.message || '').toLowerCase().includes(q)
      );
    });
  }, [leads, sourceFilter, searchQuery]);

  const kpis = useMemo(() => {
    const total = leads.length;
    const newCount = leads.filter((l) => l.stage === 'new').length;
    const inProgress = leads.filter(
      (l) => l.stage === 'contacted' || l.stage === 'qualified' || l.stage === 'proposal'
    ).length;
    const wonCount = leads.filter((l) => l.stage === 'won').length;
    const businessAppCount = leads.filter((l) => l.source === 'business_application').length;
    const contactFormCount = leads.filter((l) => l.source === 'contact_form').length;
    const activeValue = leads
      .filter((l) => l.stage !== 'lost')
      .reduce((sum, l) => sum + Number(l.estimated_value || 0), 0);
    const convRate = total > 0 ? Math.round((wonCount / total) * 100) : 0;

    return {
      total,
      newCount,
      inProgress,
      wonCount,
      businessAppCount,
      contactFormCount,
      activeValue,
      convRate,
    };
  }, [leads]);

  const visibleStages = useMemo(
    () => (showLostColumn ? PIPELINE_STAGES : PIPELINE_STAGES.filter((s) => s.id !== 'lost')),
    [showLostColumn]
  );

  const handleMoveStage = async (lead: AdminLead, nextStage: LeadStage) => {
    if (lead.stage === nextStage) return;
    const prevLeads = leads;
    setLeads((cur) =>
      cur.map((l) =>
        l.id === lead.id
          ? {
              ...l,
              stage: nextStage,
              replied: nextStage !== 'new' && nextStage !== 'lost' ? true : l.replied,
              updated_at: new Date().toISOString(),
            }
          : l
      )
    );

    try {
      await updateAdminLead(lead.id, { stage: nextStage }, lead.linked_inquiry_id);
      const stageLabel = PIPELINE_STAGES.find((s) => s.id === nextStage)?.label || nextStage;
      toast.success(`Moved "${lead.company_name}" to ${stageLabel}`);
    } catch (err: any) {
      setLeads(prevLeads);
      toast.error(err?.message || 'Could not update lead stage.');
    }
  };

  const handleUpdatePriority = async (lead: AdminLead, priority: LeadPriority) => {
    setLeads((cur) => cur.map((l) => (l.id === lead.id ? { ...l, priority } : l)));
    try {
      await updateAdminLead(lead.id, { priority });
      toast.success(`Priority set to ${priority}.`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update priority.');
      loadLeads();
    }
  };

  const handleSaveValueAndFollowUp = async () => {
    if (!selectedLead) return;
    const numericVal = Math.max(0, Number(editValueInput) || 0);
    setSavingAction(true);
    try {
      await updateAdminLead(selectedLead.id, {
        estimated_value: numericVal,
        next_follow_up: editFollowUpInput || null,
      });
      setLeads((cur) =>
        cur.map((l) =>
          l.id === selectedLead.id
            ? { ...l, estimated_value: numericVal, next_follow_up: editFollowUpInput || null }
            : l
        )
      );
      toast.success('Lead forecast & follow-up saved.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save changes.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !noteText.trim() || savingNote) return;
    setSavingNote(true);
    try {
      const nextNotes = await addAdminLeadNote(
        selectedLead.id,
        adminName || 'Admin',
        noteText,
        selectedLead.notes
      );
      setLeads((cur) =>
        cur.map((l) => (l.id === selectedLead.id ? { ...l, notes: nextNotes } : l))
      );
      setNoteText('');
      toast.success('Note added to lead history.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save note.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleApproveBusiness = async (
    lead: AdminLead,
    decision: 'approved' | 'rejected'
  ) => {
    if (!lead.linked_profile_id) return;
    setSavingAction(true);
    try {
      await approveBusinessLeadAccount(lead.linked_profile_id, decision);
      setLeads((cur) =>
        cur.map((l) =>
          l.id === lead.id
            ? {
                ...l,
                approval_status: decision,
                stage: decision === 'approved' ? 'won' : 'lost',
              }
            : l
        )
      );
      toast.success(
        decision === 'approved'
          ? `Approved ${lead.company_name} and moved to Won / Active!`
          : `Declined ${lead.company_name} and archived lead.`
      );
      await onRefreshParent();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update business account status.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompany.trim() || !newEmail.trim()) {
      toast.error('Company Name and Email are required.');
      return;
    }
    setCreatingLead(true);
    try {
      const created = await createManualAdminLead({
        company_name: newCompany,
        contact_name: newContact || newCompany,
        email: newEmail,
        phone: newPhone,
        website: newWebsite,
        category: newCategory,
        estimated_value: Number(newValue) || 0,
        priority: newPriority,
        stage: newStage,
        message: newMessage,
      });
      setLeads((cur) => [created, ...cur]);
      setShowAddModal(false);
      setNewCompany('');
      setNewContact('');
      setNewEmail('');
      setNewPhone('');
      setNewWebsite('');
      setNewValue('');
      setNewMessage('');
      setSelectedLeadId(created.id);
      toast.success(`Added "${created.company_name}" to the lead pipeline!`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add lead.');
    } finally {
      setCreatingLead(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 font-sans text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-[#020202] tracking-tight">
              Lead Pipeline
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0052FF]/10 text-[#0052FF] px-2.5 py-0.5 text-[11px] font-bold">
              <Sparkles className="h-3 w-3" /> Admin Only
            </span>
          </div>
          <p className="text-xs text-[#3F3F3F] mt-1">
            Unified CRM pipeline for all Contact Form inquiries, Business Account applications, and outbound brand deals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={async () => {
              await onRefreshParent();
              await loadLeads();
              toast.success('Pipeline synced with latest inquiries & applications.');
            }}
            className="h-10 px-3.5 rounded-full bg-white border border-slate-200 hover:border-[#0052FF]/40 text-slate-700 hover:text-[#0052FF] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="h-10 px-5 rounded-full bg-[#0052FF] hover:bg-[#003ECC] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Add Lead</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-[12px] border border-slate-100 rm-card-shadow p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Total Leads
          </div>
          <div className="text-2xl font-extrabold text-[#020202] mt-1">{kpis.total}</div>
          <div className="text-[10px] text-slate-500 font-semibold mt-1">
            {kpis.businessAppCount} Business Apps · {kpis.contactFormCount} Contact
          </div>
        </div>

        <div className="bg-white rounded-[12px] border border-slate-100 rm-card-shadow p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#0052FF]">
            New / Unworked
          </div>
          <div className="text-2xl font-extrabold text-[#0052FF] mt-1">{kpis.newCount}</div>
          <div className="text-[10px] text-slate-500 font-semibold mt-1">
            Needs first response
          </div>
        </div>

        <div className="bg-white rounded-[12px] border border-slate-100 rm-card-shadow p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-violet-600">
            Active Pipeline
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{kpis.inProgress}</div>
          <div className="text-[10px] text-slate-500 font-semibold mt-1">
            Contacted, Qualified &amp; Onboarding
          </div>
        </div>

        <div className="bg-white rounded-[12px] border border-slate-100 rm-card-shadow p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
            Won / Active Brands
          </div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1">{kpis.wonCount}</div>
          <div className="text-[10px] text-slate-500 font-semibold mt-1">
            {kpis.convRate}% win rate
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 bg-white rounded-[12px] border border-slate-100 rm-card-shadow p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Est. Pipeline Value
          </div>
          <div className="text-2xl font-extrabold text-[#020202] mt-1">
            ${kpis.activeValue.toLocaleString('en-AU')}
          </div>
          <div className="text-[10px] text-slate-500 font-semibold mt-1">AUD / month est.</div>
        </div>
      </div>

      {/* Filter & View Toolbar */}
      <div className="bg-white rounded-[12px] border border-slate-100 rm-card-shadow p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Source Filter Pills */}
          {(
            [
              { id: 'all', label: `All (${leads.length})` },
              {
                id: 'business_application',
                label: `Business Apps (${leads.filter((l) => l.source === 'business_application').length})`,
              },
              {
                id: 'contact_form',
                label: `Contact Form (${leads.filter((l) => l.source === 'contact_form').length})`,
              },
              {
                id: 'manual',
                label: `Manual (${leads.filter((l) => l.source === 'manual').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSourceFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                sourceFilter === tab.id
                  ? 'bg-[#0052FF] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-none sm:w-64">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search brand, email, message..."
              className="w-full h-9 pl-9 pr-3 rounded-full bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white transition-all"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowLostColumn((v) => !v)}
            className={`h-9 px-3 rounded-full border text-[11px] font-bold transition-colors cursor-pointer ${
              showLostColumn
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {showLostColumn ? 'Hide Lost' : `Lost (${leads.filter((l) => l.stage === 'lost').length})`}
          </button>

          <div className="inline-flex bg-slate-100 p-1 rounded-full">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`px-3 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-all ${
                viewMode === 'kanban' ? 'bg-white text-[#0052FF] shadow-xs' : 'text-slate-500'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" /> Pipeline
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-all ${
                viewMode === 'list' ? 'bg-white text-[#0052FF] shadow-xs' : 'text-slate-500'
              }`}
            >
              <List className="h-3.5 w-3.5" /> List
            </button>
          </div>
        </div>
      </div>

      {/* PIPELINE KANBAN VIEW */}
      {viewMode === 'kanban' ? (
        <div className="overflow-x-auto pb-4">
          <div
            className="grid gap-4 min-w-[1050px]"
            style={{
              gridTemplateColumns: `repeat(${visibleStages.length}, minmax(240px, 1fr))`,
            }}
          >
            {visibleStages.map((stage) => {
              const stageLeads = filteredLeads.filter((l) => l.stage === stage.id);
              const stageTotal = stageLeads.reduce(
                (sum, l) => sum + Number(l.estimated_value || 0),
                0
              );
              const isDropTarget = dragOverStage === stage.id;

              return (
                <div
                  key={stage.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverStage !== stage.id) setDragOverStage(stage.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverStage === stage.id) setDragOverStage(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverStage(null);
                    const id = e.dataTransfer.getData('text/plain') || draggedLeadId;
                    setDraggedLeadId(null);
                    const found = leads.find((l) => l.id === id);
                    if (found) handleMoveStage(found, stage.id);
                  }}
                  className={`rounded-2xl border border-t-4 ${stage.accent} bg-slate-50/80 flex flex-col min-h-[520px] transition-all ${
                    isDropTarget
                      ? 'border-[#0052FF] bg-[#0052FF]/[0.04] ring-2 ring-[#0052FF]/20'
                      : 'border-slate-200/80'
                  }`}
                >
                  {/* Column Header */}
                  <div className="p-3.5 border-b border-slate-200/70 bg-white rounded-t-xl flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${stage.dotColor}`} />
                      <h3 className="text-xs font-extrabold text-[#020202] truncate">
                        {stage.label}
                      </h3>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${stage.badgeBg} ${stage.badgeText}`}
                      >
                        {stageLeads.length}
                      </span>
                    </div>
                    {stageTotal > 0 && (
                      <span className="text-[10px] font-bold text-slate-500 shrink-0">
                        ${stageTotal.toLocaleString('en-AU')}
                      </span>
                    )}
                  </div>

                  {/* Cards Stack */}
                  <div className="p-3 space-y-3 flex-1 overflow-y-auto max-h-[640px]">
                    {stageLeads.length === 0 ? (
                      <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center text-[11px] font-semibold text-slate-400">
                        Drop leads here
                      </div>
                    ) : (
                      stageLeads.map((lead) => {
                        const src = getSourceMeta(lead.source);
                        const pri = getPriorityMeta(lead.priority);
                        const favicon = lead.website ? getWebsiteFaviconUrl(lead.website) : '';

                        return (
                          <div
                            key={lead.id}
                            draggable
                            onDragStart={(e) => {
                              setDraggedLeadId(lead.id);
                              e.dataTransfer.setData('text/plain', lead.id);
                            }}
                            onDragEnd={() => {
                              setDraggedLeadId(null);
                              setDragOverStage(null);
                            }}
                            onClick={() => setSelectedLeadId(lead.id)}
                            className={`bg-white rounded-xl border border-slate-200/80 p-3.5 shadow-2xs hover:shadow-md hover:border-[#0052FF]/35 transition-all cursor-pointer space-y-2.5 ${
                              draggedLeadId === lead.id ? 'opacity-50 scale-[0.98]' : ''
                            }`}
                          >
                            {/* Top badges */}
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[9px] font-extrabold uppercase tracking-wider ${src.badgeClass}`}
                              >
                                {src.label}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`h-2 w-2 rounded-full ${pri.dot}`}
                                  title={`${pri.label} priority`}
                                />
                                <span className="text-[10px] font-semibold text-slate-400">
                                  {formatRelativeTime(lead.created_at)}
                                </span>
                              </div>
                            </div>

                            {/* Company & Contact */}
                            <div className="flex items-start gap-2.5">
                              {favicon ? (
                                <img
                                  src={favicon}
                                  alt=""
                                  className="h-7 w-7 rounded-lg object-contain border border-slate-200 bg-white p-0.5 shrink-0 mt-0.5"
                                />
                              ) : (
                                <div className="h-7 w-7 rounded-lg bg-[#0052FF]/10 text-[#0052FF] flex items-center justify-center font-extrabold text-[11px] shrink-0 mt-0.5">
                                  {(lead.company_name || 'L').charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-extrabold text-[#020202] truncate">
                                  {lead.company_name}
                                </div>
                                <div className="text-[11px] font-medium text-slate-500 truncate">
                                  {lead.contact_name || lead.email}
                                </div>
                              </div>
                            </div>

                            {/* Message / Application Preview */}
                            {lead.message && (
                              <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-100">
                                {lead.message}
                              </p>
                            )}

                            {/* Meta row */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {lead.source === 'business_application' &&
                                  lead.approval_status === 'pending' && (
                                    <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                                      Pending Approval
                                    </span>
                                  )}
                                {lead.estimated_value > 0 && (
                                  <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                                    ${lead.estimated_value.toLocaleString('en-AU')}/mo
                                  </span>
                                )}
                                {lead.notes.length > 0 && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-slate-400">
                                    <MessageSquare className="h-3 w-3" /> {lead.notes.length}
                                  </span>
                                )}
                              </div>

                              {lead.next_follow_up && (
                                <span className="inline-flex items-center gap-1 text-[9px] font-bold text-[#0052FF]">
                                  <Calendar className="h-3 w-3" /> {lead.next_follow_up}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* LIST / TABLE VIEW */
        <div className="bg-white rounded-[12px] border border-slate-100 rm-card-shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 px-5">Lead / Company</th>
                  <th className="py-3.5 px-4">Source</th>
                  <th className="py-3.5 px-4">Stage</th>
                  <th className="py-3.5 px-4">Priority</th>
                  <th className="py-3.5 px-4">Est. Value</th>
                  <th className="py-3.5 px-4">Received</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLeads.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 font-semibold">
                      No leads match your current filter.
                    </td>
                  </tr>
                ) : (
                  filteredLeads.map((lead) => {
                    const src = getSourceMeta(lead.source);
                    const pri = getPriorityMeta(lead.priority);
                    return (
                      <tr
                        key={lead.id}
                        onClick={() => setSelectedLeadId(lead.id)}
                        className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-5">
                          <div className="font-extrabold text-[#020202]">{lead.company_name}</div>
                          <div className="text-[11px] text-slate-500">
                            {lead.contact_name} · {lead.email}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${src.badgeClass}`}
                          >
                            {src.label}
                          </span>
                        </td>
                        <td
                          className="py-3.5 px-4"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            value={lead.stage}
                            onChange={(e) => handleMoveStage(lead, e.target.value as LeadStage)}
                            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-[11px] font-bold text-slate-800 focus:outline-none focus:border-[#0052FF] cursor-pointer"
                          >
                            {PIPELINE_STAGES.map((st) => (
                              <option key={st.id} value={st.id}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${pri.pill}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${pri.dot}`} />
                            {pri.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-800">
                          {lead.estimated_value > 0
                            ? `$${lead.estimated_value.toLocaleString('en-AU')}/mo`
                            : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 font-medium">
                          {formatRelativeTime(lead.created_at)}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedLeadId(lead.id);
                            }}
                            className="px-3 py-1.5 rounded-full bg-[#0052FF]/10 hover:bg-[#0052FF] text-[#0052FF] hover:text-white text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            Open
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SLIDE-OVER LEAD DETAIL DRAWER */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px] animate-in fade-in duration-150">
          <div className="flex-1" onClick={() => setSelectedLeadId(null)} />
          <aside className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4 shrink-0 bg-slate-50/50">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`inline-flex px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase ${
                      getSourceMeta(selectedLead.source).badgeClass
                    }`}
                  >
                    {getSourceMeta(selectedLead.source).fullLabel}
                  </span>
                  {selectedLead.source === 'business_application' && (
                    <span
                      className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full ${
                        selectedLead.approval_status === 'approved'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : selectedLead.approval_status === 'rejected'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      Account: {selectedLead.approval_status || 'pending'}
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-extrabold text-[#020202] truncate">
                  {selectedLead.company_name}
                </h2>
                <p className="text-xs text-slate-500 font-medium">
                  {selectedLead.contact_name}
                  {selectedLead.contact_role ? ` · ${selectedLead.contact_role}` : ''} · Received{' '}
                  {new Date(selectedLead.created_at).toLocaleString('en-AU', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLeadId(null)}
                className="p-2 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Quick Business Account Approval Bar */}
              {selectedLead.source === 'business_application' &&
                selectedLead.linked_profile_id &&
                selectedLead.approval_status === 'pending' && (
                  <div className="rounded-2xl bg-[#0052FF]/[0.06] border border-[#0052FF]/20 p-4 space-y-3">
                    <div className="text-xs font-extrabold text-[#020202]">
                      Business Account Pending Verification
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      Approving activates their Advertiser dashboard and automatically moves this lead to <strong>Won / Active</strong>.
                    </p>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={savingAction}
                        onClick={() => handleApproveBusiness(selectedLead, 'approved')}
                        className="flex-1 h-9 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" /> Approve Brand Account
                      </button>
                      <button
                        type="button"
                        disabled={savingAction}
                        onClick={() => handleApproveBusiness(selectedLead, 'rejected')}
                        className="h-9 px-4 rounded-full bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" /> Decline
                      </button>
                    </div>
                  </div>
                )}

              {/* Stage Selector */}
              <div className="space-y-2">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                  Pipeline Stage
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {PIPELINE_STAGES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => handleMoveStage(selectedLead, st.id)}
                      className={`py-2 px-2.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
                        selectedLead.stage === st.id
                          ? 'bg-[#0052FF] text-white border-[#0052FF] shadow-xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-[#0052FF]/40'
                      }`}
                    >
                      {st.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* Contact Details Card */}
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Contact &amp; Business Details
                  </span>
                  <div className="flex items-center gap-1.5">
                    {(['low', 'medium', 'high'] as LeadPriority[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => handleUpdatePriority(selectedLead, p)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize border cursor-pointer transition-all ${
                          selectedLead.priority === p
                            ? getPriorityMeta(p).pill
                            : 'bg-white text-slate-400 border-slate-200'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <a
                    href={`mailto:${selectedLead.email}`}
                    className="flex items-center gap-2 text-slate-700 hover:text-[#0052FF] font-semibold truncate"
                  >
                    <Mail className="h-3.5 w-3.5 text-[#0052FF] shrink-0" />
                    <span className="truncate">{selectedLead.email}</span>
                  </a>
                  {selectedLead.phone && (
                    <a
                      href={`tel:${selectedLead.phone}`}
                      className="flex items-center gap-2 text-slate-700 hover:text-[#0052FF] font-semibold"
                    >
                      <Phone className="h-3.5 w-3.5 text-[#0052FF] shrink-0" />
                      <span>{selectedLead.phone}</span>
                    </a>
                  )}
                  {selectedLead.website && (
                    <a
                      href={
                        selectedLead.website.startsWith('http')
                          ? selectedLead.website
                          : `https://${selectedLead.website}`
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 text-[#0052FF] hover:underline font-semibold truncate"
                    >
                      <Globe className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{selectedLead.website}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  )}
                  {selectedLead.category && (
                    <div className="flex items-center gap-2 text-slate-600 font-semibold">
                      <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span>{selectedLead.category}</span>
                    </div>
                  )}
                  {selectedLead.abn && (
                    <div className="flex items-center gap-2 text-slate-600 font-semibold">
                      <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span>ABN: {selectedLead.abn}</span>
                    </div>
                  )}
                  {selectedLead.budget_tier && (
                    <div className="flex items-center gap-2 text-slate-600 font-semibold">
                      <DollarSign className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      <span>Budget: {selectedLead.budget_tier}</span>
                    </div>
                  )}
                </div>

                {/* Quick Contact Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70">
                  {gmailConnected ? (
                    <button
                      type="button"
                      onClick={() => setShowLeadGmailComposer((v) => !v)}
                      className="h-8 px-3.5 rounded-full bg-[#0052FF] hover:bg-[#003ECC] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Mail className="h-3.5 w-3.5" />{' '}
                      {showLeadGmailComposer ? 'Close Gmail Composer' : 'Send via Gmail'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLeadId(null);
                        onOpenGmailTab?.();
                      }}
                      className="h-8 px-3.5 rounded-full bg-[#0052FF] hover:bg-[#003ECC] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Mail className="h-3.5 w-3.5" /> Connect Gmail to Email
                    </button>
                  )}
                  <a
                    href={`mailto:${selectedLead.email}?subject=${encodeURIComponent(
                      `Reward Mate Australia — ${selectedLead.company_name}`
                    )}`}
                    onClick={() => {
                      if (selectedLead.stage === 'new') {
                        handleMoveStage(selectedLead, 'contacted');
                      }
                    }}
                    className="h-8 px-3.5 rounded-full bg-white border border-slate-200 hover:border-[#0052FF]/40 text-slate-700 hover:text-[#0052FF] text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <ExternalLink className="h-3 w-3" /> Mail App
                  </a>
                  {selectedLead.linked_profile_id && onOpenDirectChat && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLeadId(null);
                        onOpenDirectChat(selectedLead.linked_profile_id!);
                      }}
                      className="h-8 px-3.5 rounded-full bg-white border border-slate-200 hover:border-[#0052FF]/40 text-slate-700 hover:text-[#0052FF] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Open Portal Chat
                    </button>
                  )}
                </div>

                {/* Inline Gmail Composer inside Lead Drawer */}
                {gmailConnected && showLeadGmailComposer && (
                  <form
                    onSubmit={handleSendLeadGmail}
                    className="mt-3 p-3.5 rounded-xl bg-white border border-[#0052FF]/25 space-y-2.5 shadow-2xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0052FF]">
                        Send Gmail Directly
                      </span>
                      <span className="text-[10px] text-slate-400">To: {selectedLead.email}</span>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase text-slate-400">
                        Send From
                      </label>
                      <input
                        list="rm-lead-gmail-aliases"
                        type="email"
                        value={leadEmailFrom}
                        onChange={(e) => setLeadEmailFrom(e.target.value)}
                        placeholder={gmailSendFrom || 'partnerships@rewardmate.com.au'}
                        className="w-full h-8 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF]"
                      />
                      <datalist id="rm-lead-gmail-aliases">
                        {gmailAliases.map((a) => (
                          <option key={a.email} value={a.email} />
                        ))}
                      </datalist>
                    </div>
                    <input
                      type="text"
                      value={leadEmailSubject}
                      onChange={(e) => setLeadEmailSubject(e.target.value)}
                      placeholder="Subject"
                      className="w-full h-8 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF]"
                    />
                    <textarea
                      rows={4}
                      required
                      value={leadEmailBody}
                      onChange={(e) => setLeadEmailBody(e.target.value)}
                      placeholder={`Hi ${selectedLead.contact_name || selectedLead.company_name}, ...`}
                      className="w-full p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0052FF]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowLeadGmailComposer(false)}
                        className="h-8 px-3 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={sendingLeadEmail || !leadEmailBody.trim()}
                        className="h-8 px-4 rounded-full bg-[#0052FF] hover:bg-[#003ECC] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Send className="h-3 w-3" />
                        {sendingLeadEmail ? 'Sending...' : 'Send Email'}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Synced Gmail Thread History for this Lead */}
              {selectedLeadEmails.length > 0 && (
                <div className="space-y-2">
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                    Synced Gmail Thread ({selectedLeadEmails.length})
                  </label>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {selectedLeadEmails.map((em) => (
                      <div
                        key={em.id}
                        className={`rounded-xl border p-3 space-y-1 text-xs ${
                          em.direction === 'outbound'
                            ? 'bg-[#0052FF]/[0.04] border-[#0052FF]/20'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="font-extrabold text-slate-700 truncate">
                            {em.direction === 'outbound' ? `Sent from ${em.from_email}` : `Reply from ${em.from_email}`}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {em.direction === 'outbound' && em.open_count > 0 && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                                <Eye className="h-2.5 w-2.5" /> {em.open_count}×
                              </span>
                            )}
                            <span className="text-slate-400 font-semibold">
                              {formatRelativeTime(em.sent_at)}
                            </span>
                          </div>
                        </div>
                        <div className="font-bold text-[#020202] text-[11px] truncate">
                          {em.subject}
                        </div>
                        <p className="text-[11px] text-slate-600 line-clamp-3 whitespace-pre-wrap">
                          {em.body_text || em.snippet}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Original Inquiry Message */}
              {selectedLead.message && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                    {selectedLead.source === 'contact_form'
                      ? 'Contact Form Message'
                      : 'Application / Lead Summary'}
                  </label>
                  <div className="rounded-2xl bg-white border border-slate-200 p-4 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {selectedLead.message}
                  </div>
                </div>
              )}

              {/* Deal Value & Next Follow-Up */}
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Est. Monthly Value (AUD)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={editValueInput}
                      onChange={(e) => setEditValueInput(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#0052FF]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Next Follow-Up Date
                    </label>
                    <input
                      type="date"
                      value={editFollowUpInput}
                      onChange={(e) => setEditFollowUpInput(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#0052FF]"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={savingAction}
                  onClick={handleSaveValueAndFollowUp}
                  className="h-8 px-4 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                >
                  Save Forecast &amp; Reminder
                </button>
              </div>

              {/* Internal Admin Notes Timeline */}
              <div className="space-y-3">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                  Admin Notes &amp; Activity ({selectedLead.notes.length})
                </label>

                <form onSubmit={handleAddNote} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Log a call, follow-up, or onboarding note..."
                    className="flex-1 h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
                  />
                  <button
                    type="submit"
                    disabled={savingNote || !noteText.trim()}
                    className="h-10 px-4 rounded-xl bg-[#0052FF] hover:bg-[#003ECC] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" /> Add
                  </button>
                </form>

                {selectedLead.notes.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">
                    No admin notes yet. Add notes above to track calls and next steps.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {selectedLead.notes.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-xl bg-slate-50 border border-slate-100 p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                          <span>{n.author}</span>
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <Clock className="h-3 w-3" /> {formatRelativeTime(n.created_at)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                          {n.text}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ADD MANUAL LEAD MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#020202]">Add New Lead</h3>
                <p className="text-[11px] text-slate-500">
                  Add a prospective Australian brand or partner directly to the pipeline.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <form onSubmit={handleCreateLead} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Company / Brand Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newCompany}
                    onChange={(e) => setNewCompany(e.target.value)}
                    placeholder="e.g. Aussie Outdoor Co"
                    className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold focus:outline-none focus:border-[#0052FF] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Contact Name
                  </label>
                  <input
                    type="text"
                    value={newContact}
                    onChange={(e) => setNewContact(e.target.value)}
                    placeholder="e.g. Alex Taylor"
                    className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold focus:outline-none focus:border-[#0052FF] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="alex@brand.com.au"
                    className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold focus:outline-none focus:border-[#0052FF] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+61 400 000 000"
                    className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold focus:outline-none focus:border-[#0052FF] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Website URL
                  </label>
                  <input
                    type="text"
                    value={newWebsite}
                    onChange={(e) => setNewWebsite(e.target.value)}
                    placeholder="https://brand.com.au"
                    className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold focus:outline-none focus:border-[#0052FF] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Category
                  </label>
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold focus:outline-none focus:border-[#0052FF] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Stage
                  </label>
                  <select
                    value={newStage}
                    onChange={(e) => setNewStage(e.target.value as LeadStage)}
                    className="w-full h-10 px-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold focus:outline-none focus:border-[#0052FF]"
                  >
                    {PIPELINE_STAGES.filter((s) => s.id !== 'lost').map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Priority
                  </label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as LeadPriority)}
                    className="w-full h-10 px-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold focus:outline-none focus:border-[#0052FF]"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Est. AUD/mo
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={newValue}
                    onChange={(e) => setNewValue(e.target.value)}
                    placeholder="2500"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 font-semibold focus:outline-none focus:border-[#0052FF]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Notes / Context
                </label>
                <textarea
                  rows={3}
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="How did this lead come in, target CPA/RevShare, integration platform..."
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 font-medium focus:outline-none focus:border-[#0052FF] focus:bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="h-10 px-4 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingLead}
                  className="h-10 px-5 rounded-full bg-[#0052FF] hover:bg-[#003ECC] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {creatingLead ? 'Adding...' : 'Add to Pipeline'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
