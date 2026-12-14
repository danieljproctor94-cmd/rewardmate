import { supabase, isSupabaseConfigured } from '../supabaseClient';
import { getContactInquiries, markContactInquiryReplied } from './mockDatabase';
import type { ContactInquiry } from './mockDatabase';

export type LeadStage = 'new' | 'contacted' | 'qualified' | 'proposal' | 'won' | 'lost';
export type LeadSource = 'business_application' | 'contact_form' | 'manual';
export type LeadPriority = 'low' | 'medium' | 'high';

export interface LeadNote {
  id: string;
  author: string;
  text: string;
  created_at: string;
}

export interface AdminLead {
  id: string;
  source: LeadSource;
  source_ref_id?: string | null;
  stage: LeadStage;
  priority: LeadPriority;
  company_name: string;
  contact_name: string;
  email: string;
  phone?: string;
  website?: string;
  category?: string;
  inquiry_type?: string;
  abn?: string;
  contact_role?: string;
  budget_tier?: string;
  estimated_value: number;
  message?: string;
  notes: LeadNote[];
  next_follow_up?: string | null;
  linked_profile_id?: string | null;
  linked_inquiry_id?: string | null;
  approval_status?: 'pending' | 'approved' | 'rejected';
  replied?: boolean;
  created_at: string;
  updated_at: string;
}

export const PIPELINE_STAGES: Array<{
  id: LeadStage;
  label: string;
  shortLabel: string;
  accent: string;
  badgeBg: string;
  badgeText: string;
  dotColor: string;
}> = [
  {
    id: 'new',
    label: 'New Lead',
    shortLabel: 'New',
    accent: 'border-t-[#0052FF]',
    badgeBg: 'bg-[#0052FF]/10',
    badgeText: 'text-[#0052FF]',
    dotColor: 'bg-[#0052FF]',
  },
  {
    id: 'contacted',
    label: 'Contacted',
    shortLabel: 'Contacted',
    accent: 'border-t-[#0284C7]',
    badgeBg: 'bg-sky-50',
    badgeText: 'text-sky-700',
    dotColor: 'bg-sky-500',
  },
  {
    id: 'qualified',
    label: 'Qualified',
    shortLabel: 'Qualified',
    accent: 'border-t-[#7C3AED]',
    badgeBg: 'bg-violet-50',
    badgeText: 'text-violet-700',
    dotColor: 'bg-violet-500',
  },
  {
    id: 'proposal',
    label: 'Onboarding / Proposal',
    shortLabel: 'Onboarding',
    accent: 'border-t-amber-500',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-700',
    dotColor: 'bg-amber-500',
  },
  {
    id: 'won',
    label: 'Won / Active',
    shortLabel: 'Won',
    accent: 'border-t-emerald-500',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-700',
    dotColor: 'bg-emerald-500',
  },
  {
    id: 'lost',
    label: 'Archived / Lost',
    shortLabel: 'Lost',
    accent: 'border-t-slate-400',
    badgeBg: 'bg-slate-100',
    badgeText: 'text-slate-600',
    dotColor: 'bg-slate-400',
  },
];

interface PipelineStateStore {
  manualLeads: AdminLead[];
  overrides: Record<
    string,
    Partial<Pick<AdminLead, 'stage' | 'priority' | 'estimated_value' | 'notes' | 'next_follow_up' | 'updated_at'>>
  >;
}

const PIPELINE_SETTINGS_KEY = 'admin_lead_pipeline_state';
const LOCAL_PIPELINE_KEY = 'rewardmate_admin_lead_pipeline_state';

function estimateMonthlyValueFromBudget(budget?: string): number {
  if (!budget) return 0;
  const lower = budget.toLowerCase();
  if (lower.includes('50,000') || lower.includes('50k')) return 50000;
  if (lower.includes('25,000') || lower.includes('25k')) return 25000;
  if (lower.includes('10,000') || lower.includes('10k')) return 10000;
  if (lower.includes('5,000') || lower.includes('5k')) return 5000;
  if (lower.includes('1,000') || lower.includes('1k')) return 1500;
  return 0;
}

async function readPipelineState(): Promise<PipelineStateStore> {
  const empty: PipelineStateStore = { manualLeads: [], overrides: {} };
  if (!isSupabaseConfigured) {
    try {
      const raw = localStorage.getItem(LOCAL_PIPELINE_KEY);
      return raw ? { ...empty, ...JSON.parse(raw) } : empty;
    } catch {
      return empty;
    }
  }

  try {
    const { data, error } = await supabase
      .from('system_settings')
      .select('value')
      .eq('key', PIPELINE_SETTINGS_KEY)
      .maybeSingle();

    if (error || !data?.value) return empty;
    const parsed = typeof data.value === 'string' ? JSON.parse(data.value) : data.value;
    return {
      manualLeads: Array.isArray(parsed?.manualLeads) ? parsed.manualLeads : [],
      overrides: parsed?.overrides && typeof parsed.overrides === 'object' ? parsed.overrides : {},
    };
  } catch {
    return empty;
  }
}

async function writePipelineState(state: PipelineStateStore): Promise<void> {
  if (!isSupabaseConfigured) {
    localStorage.setItem(LOCAL_PIPELINE_KEY, JSON.stringify(state));
    return;
  }

  const { error } = await supabase
    .from('system_settings')
    .upsert({
      key: PIPELINE_SETTINGS_KEY,
      value: state,
    });

  if (error) {
    console.error('Failed to persist admin lead pipeline state:', error);
    throw new Error(error.message || 'Failed to save lead pipeline update.');
  }
}

function buildInquiryLead(
  inq: ContactInquiry,
  override?: PipelineStateStore['overrides'][string]
): AdminLead {
  const refId = `inq:${inq.id}`;
  const defaultStage: LeadStage = inq.replied ? 'contacted' : 'new';
  const defaultPriority: LeadPriority =
    (inq.inquiry_type || '').toLowerCase() === 'advertiser' ? 'high' : 'medium';

  return {
    id: refId,
    source: 'contact_form',
    source_ref_id: refId,
    stage: override?.stage || defaultStage,
    priority: override?.priority || defaultPriority,
    company_name: inq.company?.trim() || inq.full_name || 'Contact Inquiry',
    contact_name: inq.full_name || '',
    email: inq.email || '',
    phone: inq.phone || '',
    inquiry_type: inq.inquiry_type || 'general',
    estimated_value: override?.estimated_value ?? 0,
    message: inq.message || '',
    notes: Array.isArray(override?.notes) ? override!.notes : [],
    next_follow_up: override?.next_follow_up ?? null,
    linked_inquiry_id: inq.id,
    replied: Boolean(inq.replied),
    created_at: inq.created_at,
    updated_at: override?.updated_at || inq.created_at,
  };
}

function buildBusinessApplicationLead(
  prof: any,
  override?: PipelineStateStore['overrides'][string]
): AdminLead {
  const refId = `adv:${prof.id}`;
  const defaultStage: LeadStage =
    prof.approval_status === 'approved'
      ? 'won'
      : prof.approval_status === 'rejected'
      ? 'lost'
      : 'new';

  return {
    id: refId,
    source: 'business_application',
    source_ref_id: refId,
    stage: override?.stage || defaultStage,
    priority: override?.priority || 'high',
    company_name: prof.business_name?.trim() || prof.full_name || prof.email || 'Brand Applicant',
    contact_name: prof.full_name || '',
    email: prof.contact_email || prof.email || '',
    phone: prof.contact_phone || '',
    website: prof.website || '',
    category: prof.channels || '',
    inquiry_type: 'Business Account Application',
    abn: prof.abn || '',
    contact_role: prof.contact_role || '',
    budget_tier: prof.traffic || '',
    estimated_value:
      override?.estimated_value !== undefined
        ? override.estimated_value
        : estimateMonthlyValueFromBudget(prof.traffic),
    message: prof.about_us
      ? prof.about_us
      : `Submitted Advertiser / Business account application${prof.traffic ? ` (Est. monthly budget: ${prof.traffic})` : ''}${prof.channels ? ` in ${prof.channels}` : ''}.`,
    notes: Array.isArray(override?.notes) ? override!.notes : [],
    next_follow_up: override?.next_follow_up ?? null,
    linked_profile_id: prof.id,
    approval_status: prof.approval_status || 'pending',
    created_at: prof.created_at || new Date().toISOString(),
    updated_at: override?.updated_at || prof.created_at || new Date().toISOString(),
  };
}

/**
 * Loads the complete unified Admin Lead Pipeline:
 * 1. All Contact Form inquiries (public.contact_inquiries)
 * 2. All Business Account applications (public.profiles where user_type = 'advertiser')
 * 3. All Manual Admin leads + saved stages, notes, values, and follow-ups (Supabase-persisted)
 */
export async function getAdminLeads(allProfiles?: any[]): Promise<AdminLead[]> {
  const [inquiries, state, profilesList] = await Promise.all([
    getContactInquiries(),
    readPipelineState(),
    allProfiles
      ? Promise.resolve(allProfiles)
      : isSupabaseConfigured
      ? supabase
          .from('profiles')
          .select('*')
          .eq('user_type', 'advertiser')
          .then(({ data }) => data || [])
      : Promise.resolve(
          JSON.parse(localStorage.getItem('rewardmate_mock_profiles') || '[]')
        ),
  ]);

  const advertiserProfiles = (profilesList || []).filter(
    (p: any) => p.user_type === 'advertiser'
  );

  const inquiryLeads = inquiries.map((inq) =>
    buildInquiryLead(inq, state.overrides[`inq:${inq.id}`])
  );

  const businessLeads = advertiserProfiles.map((prof: any) =>
    buildBusinessApplicationLead(prof, state.overrides[`adv:${prof.id}`])
  );

  const manualLeads = (state.manualLeads || []).map((m) => ({
    ...m,
    ...(state.overrides[m.id] || {}),
    notes: Array.isArray(state.overrides[m.id]?.notes)
      ? state.overrides[m.id]!.notes!
      : Array.isArray(m.notes)
      ? m.notes
      : [],
  }));

  return [...businessLeads, ...inquiryLeads, ...manualLeads].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export async function createManualAdminLead(input: {
  company_name: string;
  contact_name: string;
  email: string;
  phone?: string;
  website?: string;
  category?: string;
  estimated_value?: number;
  priority?: LeadPriority;
  stage?: LeadStage;
  message?: string;
  next_follow_up?: string | null;
}): Promise<AdminLead> {
  const now = new Date().toISOString();
  const id = `manual:${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now()}`;
  const lead: AdminLead = {
    id,
    source: 'manual',
    source_ref_id: id,
    stage: input.stage || 'new',
    priority: input.priority || 'medium',
    company_name: input.company_name.trim(),
    contact_name: input.contact_name.trim(),
    email: input.email.trim(),
    phone: input.phone?.trim() || '',
    website: input.website?.trim() || '',
    category: input.category?.trim() || '',
    inquiry_type: 'Manual Outreach',
    estimated_value: Number(input.estimated_value) || 0,
    message: input.message?.trim() || '',
    notes: [],
    next_follow_up: input.next_follow_up || null,
    created_at: now,
    updated_at: now,
  };

  const state = await readPipelineState();
  state.manualLeads = [lead, ...state.manualLeads];
  await writePipelineState(state);
  return lead;
}

export async function updateAdminLead(
  leadId: string,
  patch: Partial<Pick<AdminLead, 'stage' | 'priority' | 'estimated_value' | 'notes' | 'next_follow_up'>>,
  linkedInquiryId?: string | null
): Promise<void> {
  const state = await readPipelineState();
  const now = new Date().toISOString();

  if (leadId.startsWith('manual:')) {
    state.manualLeads = state.manualLeads.map((l) =>
      l.id === leadId ? { ...l, ...patch, updated_at: now } : l
    );
  }

  state.overrides[leadId] = {
    ...(state.overrides[leadId] || {}),
    ...patch,
    updated_at: now,
  };

  await writePipelineState(state);

  // If moving a contact form inquiry past "new", automatically mark it replied in contact_inquiries too
  if (
    linkedInquiryId &&
    patch.stage &&
    patch.stage !== 'new' &&
    patch.stage !== 'lost'
  ) {
    try {
      await markContactInquiryReplied(linkedInquiryId);
    } catch {
      // ignore non-fatal sync error
    }
  }
}

export async function addAdminLeadNote(
  leadId: string,
  author: string,
  text: string,
  existingNotes: LeadNote[]
): Promise<LeadNote[]> {
  const note: LeadNote = {
    id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    author,
    text: text.trim(),
    created_at: new Date().toISOString(),
  };
  const nextNotes = [note, ...existingNotes];
  await updateAdminLead(leadId, { notes: nextNotes });
  return nextNotes;
}

export async function approveBusinessLeadAccount(
  profileId: string,
  decision: 'approved' | 'rejected'
): Promise<void> {
  if (!isSupabaseConfigured) {
    const stored = JSON.parse(localStorage.getItem('rewardmate_mock_profiles') || '[]');
    const updated = stored.map((p: any) =>
      p.id === profileId ? { ...p, approval_status: decision } : p
    );
    localStorage.setItem('rewardmate_mock_profiles', JSON.stringify(updated));
  } else {
    const { error } = await supabase
      .from('profiles')
      .update({ approval_status: decision })
      .eq('id', profileId);
    if (error) throw error;
  }

  await updateAdminLead(`adv:${profileId}`, {
    stage: decision === 'approved' ? 'won' : 'lost',
  });
}
