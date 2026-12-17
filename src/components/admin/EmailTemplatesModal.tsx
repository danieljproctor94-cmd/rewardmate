import { useState } from 'react';
import { FileText, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  deleteAdminEmailTemplate,
  saveAdminEmailTemplate,
} from '../../lib/gmailApi';
import type { AdminEmailTemplate } from '../../lib/gmailApi';

interface EmailTemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  templates: AdminEmailTemplate[];
  onRefreshTemplates: () => Promise<void>;
  defaultCategory?: 'all' | 'lead' | 'brand';
}

export function EmailTemplatesModal({
  isOpen,
  onClose,
  templates,
  onRefreshTemplates,
  defaultCategory = 'all',
}: EmailTemplatesModalProps) {
  const [filterCat, setFilterCat] = useState<'all' | 'lead' | 'brand'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<'all' | 'lead' | 'brand'>(defaultCategory);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const filtered = templates.filter((t) =>
    filterCat === 'all' ? true : t.category === filterCat || t.category === 'all'
  );

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCategory(defaultCategory);
    setSubject('');
    setBody('');
  };

  const handleEdit = (tpl: AdminEmailTemplate) => {
    setEditingId(tpl.id);
    setName(tpl.name);
    setCategory(tpl.category);
    setSubject(tpl.subject);
    setBody(tpl.body);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !subject.trim() || !body.trim()) {
      toast.error('Template name, subject, and message body are required.');
      return;
    }
    setSaving(true);
    try {
      await saveAdminEmailTemplate({
        id: editingId || undefined,
        name,
        category,
        subject,
        body,
      });
      await onRefreshTemplates();
      toast.success(editingId ? 'Email template updated!' : 'Email template created!');
      resetForm();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save template.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAdminEmailTemplate(id);
      if (editingId === id) resetForm();
      await onRefreshTemplates();
      toast.success('Template deleted.');
    } catch (err: any) {
      toast.error(err?.message || 'Could not delete template.');
    }
  };

  const insertToken = (token: string) => {
    setBody((cur) => (cur ? `${cur}${cur.endsWith(' ') || cur.endsWith('\n') ? '' : ' '}${token}` : token));
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#0052FF]/10 text-[#0052FF] flex items-center justify-center">
              <FileText className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#020202]">Email Templates</h3>
              <p className="text-[11px] text-slate-500">
                Create and manage reusable outreach &amp; follow-up templates for Leads and Brands.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
          {/* Left: Template List */}
          <div className="lg:col-span-5 p-4 space-y-3 bg-slate-50/40 flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {(['all', 'lead', 'brand'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCat(cat)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold capitalize cursor-pointer transition-all ${
                      filterCat === cat
                        ? 'bg-[#0052FF] text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {cat === 'all' ? 'All' : `${cat}s`}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={resetForm}
                className="h-7 px-2.5 rounded-full bg-[#0052FF]/10 hover:bg-[#0052FF] text-[#0052FF] hover:text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Plus className="h-3 w-3" /> New
              </button>
            </div>

            <div className="space-y-2 overflow-y-auto max-h-[440px] pr-1">
              {filtered.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">No templates yet.</p>
              ) : (
                filtered.map((tpl) => (
                  <div
                    key={tpl.id}
                    className={`rounded-xl border p-3 transition-all ${
                      editingId === tpl.id
                        ? 'bg-[#0052FF]/[0.06] border-[#0052FF]/40'
                        : 'bg-white border-slate-200/80 hover:border-[#0052FF]/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-extrabold text-[#020202] truncate">
                            {tpl.name}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                              tpl.category === 'lead'
                                ? 'bg-sky-50 text-sky-700'
                                : tpl.category === 'brand'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {tpl.category}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-slate-600 truncate mt-0.5">
                          {tpl.subject}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEdit(tpl)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#0052FF] hover:bg-blue-50 cursor-pointer"
                          title="Edit template"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(tpl.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Delete template"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right: Create / Edit Form */}
          <form onSubmit={handleSave} className="lg:col-span-7 p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-[#020202]">
                {editingId ? 'Edit Template' : 'Create New Template'}
              </h4>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Template Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Brand Follow-Up — Tracking Setup"
                  className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Use For
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as 'all' | 'lead' | 'brand')}
                  className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-800 focus:outline-none focus:border-[#0052FF]"
                >
                  <option value="all">Leads &amp; Brands</option>
                  <option value="lead">Leads Only</option>
                  <option value="brand">Brands Only</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Email Subject *
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Partnering with Reward Mate — {{company_name}}"
                className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Email Body *
                </label>
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-[10px] text-slate-400 font-semibold">Insert:</span>
                  {['{{contact_name}}', '{{company_name}}', '{{email}}'].map((tok) => (
                    <button
                      key={tok}
                      type="button"
                      onClick={() => insertToken(tok)}
                      className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-[#0052FF]/10 hover:text-[#0052FF] text-slate-600 font-mono text-[10px] font-bold cursor-pointer transition-colors"
                    >
                      {tok}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={9}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Hi {{contact_name}},&#10;&#10;Write your reusable email template here..."
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white leading-relaxed"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-5 rounded-full bg-[#0052FF] hover:bg-[#003ECC] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving...' : editingId ? 'Update Template' : 'Save Template'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
