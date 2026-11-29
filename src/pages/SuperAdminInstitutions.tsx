import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  saApi,
  MAIN_SITE_URL,
  type SAInstitution,
  type SACohort,
  type SAAccessCode,
  type SAInstitutionStats,
} from '../lib/saApi';
import { generateAgreementText, buildPrintableAgreementHtml } from '../lib/agreementGenerator';
import {
  GraduationCap, Plus, ChevronRight, RefreshCw, Users, Key,
  CheckCircle, XCircle,
  TrendingUp, Building2, ArrowLeft, Copy, Trash2, Upload, Eye, EyeOff,
  ToggleLeft, ToggleRight, Share2, ExternalLink, FileSpreadsheet, RotateCcw, Ban,
  FileText, Download, Printer, Pencil
} from 'lucide-react';

// ── Helpers ──────────────────────────────────────────────────────────────────

function Toast({ msg, type, onClose }: { msg: string; type: 'ok' | 'err'; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 3500); return () => clearTimeout(t); }, [onClose]);
  return (
    <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl text-sm font-semibold border animate-in fade-in slide-in-from-bottom-2 ${type === 'ok' ? 'bg-white border-emerald-200 text-emerald-800 shadow-emerald-500/5' : 'bg-white border-rose-200 text-rose-800 shadow-rose-500/5'}`}>
      {type === 'ok' ? <CheckCircle className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-rose-600" />}
      {msg}
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    issued: 'bg-blue-50 text-blue-700 border-blue-200',
    redeemed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    expired: 'bg-amber-50 text-amber-700 border-amber-200',
    revoked: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${map[status] || 'bg-slate-100 text-slate-600 border-slate-200'}`}>
      {status}
    </span>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

type View = 'list' | 'institution' | 'cohort';

export function SuperAdminInstitutions() {
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' } | null>(null);
  const showToast = (msg: string, type: 'ok' | 'err' = 'ok') => setToast({ msg, type });

  // ── View state ──
  const [view, setView] = useState<View>('list');
  const [selectedInstitution, setSelectedInstitution] = useState<SAInstitution | null>(null);
  const [selectedCohort, setSelectedCohort] = useState<SACohort | null>(null);

  // ── Data ──
  const [institutions, setInstitutions] = useState<SAInstitution[]>([]);
  const [cohorts, setCohorts] = useState<SACohort[]>([]);
  const [accessCodes, setAccessCodes] = useState<SAAccessCode[]>([]);
  const [stats, setStats] = useState<SAInstitutionStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // ── Modals ──
  const [showNewInstitution, setShowNewInstitution] = useState(false);
  const [institutionStep, setInstitutionStep] = useState<1 | 2>(1);
  const [editingInst, setEditingInst] = useState<SAInstitution | null>(null);
  const [editInstForm, setEditInstForm] = useState({
    name: '', contact_email: '', logo_url: '',
    institution_pct: 45, cartsy_pct: 55, agreed_amount: '', contract_notes: '',
    school_address: '', head_name: '', head_title: '', programme_name: '',
    fee_collector: 'Institution', payment_days: '7', payment_event: 'each graduation',
  });
  const [showNewCohort, setShowNewCohort] = useState(false);
  const [showGenerateCodes, setShowGenerateCodes] = useState(false);
  const [showImportCSV, setShowImportCSV] = useState(false);
  const [showShareForm, setShowShareForm] = useState(false);
  const [showCodes, setShowCodes] = useState(false);
  const [showAgreement, setShowAgreement] = useState(false);
  const [editingAgreement, setEditingAgreement] = useState(false);
  const [agreementDraft, setAgreementDraft] = useState('');
  const [signedByName, setSignedByName] = useState('');
  const [signedFileData, setSignedFileData] = useState<string | null>(null);
  const [signedFileName, setSignedFileName] = useState<string | null>(null);
  const [selectedCodeIds, setSelectedCodeIds] = useState<Set<string>>(new Set());

  // ── Forms ──
  const [institutionForm, setInstitutionForm] = useState({
    name: '', slug: '', contact_email: '', logo_url: '',
    institution_pct: 45,  // institution's share
    cartsy_pct: 55,       // Cartsy's share (locked to 100 - institution_pct)
    agreed_amount: '',    // fee per graduate (GHS per person)
    contract_notes: '',   // deal memo
    school_address: '',
    head_name: '',
    head_title: '',
    programme_name: '',
    fee_collector: 'Institution',
    payment_days: '7',
    payment_event: 'each graduation',
  });
  const [cohortForm, setCohortForm] = useState({
    name: '', year: new Date().getFullYear(), graduation_date: '', access_code_prefix: '',
  });
  const [generateCount, setGenerateCount] = useState(50);
  const [importMode, setImportMode] = useState<'gsheet' | 'csv'>('gsheet');
  const [sheetUrl, setSheetUrl] = useState('');
  const [csvText, setCsvText] = useState('');
  const [generatedSample, setGeneratedSample] = useState<string[]>([]);

  // ── Load institutions ─────────────────────────────────────────────────────
  const loadInstitutions = async () => {
    setLoading(true);
    try {
      setInstitutions(await saApi.getInstitutions());
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadInstitutions(); }, []);

  // ── Load institution detail ───────────────────────────────────────────────
  const openInstitution = async (inst: SAInstitution) => {
    setSelectedInstitution(inst);
    setView('institution');
    setLoading(true);
    try {
      const [cohortData, statsData] = await Promise.all([
        saApi.getCohorts(inst.id),
        saApi.getInstitutionStats(inst.id).catch(() => null),
      ]);
      setCohorts(cohortData);
      setStats(statsData);
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setLoading(false);
    }
  };

  // ── Load cohort detail ────────────────────────────────────────────────────
  const openCohort = async (cohort: SACohort) => {
    setSelectedCohort(cohort);
    setView('cohort');
    setShowCodes(false);
    setAccessCodes([]);
  };

  const loadAccessCodes = async () => {
    if (!selectedCohort) return;
    setActionLoading('codes');
    try {
      setAccessCodes(await saApi.getAccessCodes(selectedCohort.id));
      setShowCodes(true);
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setActionLoading(null);
    }
  };

  // ── Create Institution ────────────────────────────────────────────────────
  const handleCreateInstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (institutionStep !== 2) return;
    if (!institutionForm.name || !institutionForm.slug) {
      showToast('Name and slug are required', 'err'); return;
    }
    setActionLoading('create-inst');
    try {
      const agreedAmountNum = institutionForm.agreed_amount ? Number(institutionForm.agreed_amount) : null;
      const paymentDaysNum = institutionForm.payment_days !== '' ? Number(institutionForm.payment_days) : null;
      const agreementText = generateAgreementText({
        name: institutionForm.name,
        contact_email: institutionForm.contact_email || null,
        agreed_amount: agreedAmountNum,
        cartsy_pct: institutionForm.cartsy_pct,
        revenue_split_pct: institutionForm.institution_pct,
        contract_notes: institutionForm.contract_notes || null,
        school_address: institutionForm.school_address || null,
        head_name: institutionForm.head_name || null,
        head_title: institutionForm.head_title || null,
        programme_name: institutionForm.programme_name || null,
        fee_collector: institutionForm.fee_collector || null,
        payment_days: paymentDaysNum,
        payment_event: institutionForm.payment_event || null,
        created_at: new Date().toISOString(),
      });
      const created = await saApi.createInstitution({
        name: institutionForm.name,
        slug: institutionForm.slug.toLowerCase().replace(/\s+/g, '-'),
        logo_url: institutionForm.logo_url || undefined,
        contact_email: institutionForm.contact_email || undefined,
        revenue_split_pct: institutionForm.institution_pct,
        cartsy_pct: institutionForm.cartsy_pct,
        agreed_amount: agreedAmountNum,
        contract_notes: institutionForm.contract_notes || null,
        agreement_letter: agreementText,
        school_address: institutionForm.school_address || null,
        head_name: institutionForm.head_name || null,
        head_title: institutionForm.head_title || null,
        programme_name: institutionForm.programme_name || null,
        fee_collector: institutionForm.fee_collector || null,
        payment_days: paymentDaysNum,
        payment_event: institutionForm.payment_event || null,
      });
      setInstitutions(prev => [created, ...prev]);
      setShowNewInstitution(false);
      setInstitutionStep(1);
      setInstitutionForm({
        name: '', slug: '', contact_email: '', logo_url: '',
        institution_pct: 45, cartsy_pct: 55, agreed_amount: '', contract_notes: '',
        school_address: '', head_name: '', head_title: '', programme_name: '',
        fee_collector: 'Institution', payment_days: '7', payment_event: 'each graduation',
      });
      showToast(`Institution "${created.name}" created`);
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setActionLoading(null);
    }
  };

  const openEditInstitution = (inst: SAInstitution) => {
    const instPct = Number(inst.revenue_split_pct ?? 55);
    const cartsyPct = inst.cartsy_pct != null ? Number(inst.cartsy_pct) : 100 - instPct;
    setEditInstForm({
      name: inst.name || '',
      contact_email: inst.contact_email || '',
      logo_url: inst.logo_url || '',
      institution_pct: instPct,
      cartsy_pct: cartsyPct,
      agreed_amount: inst.agreed_amount != null ? String(inst.agreed_amount) : '',
      contract_notes: inst.contract_notes || '',
      school_address: inst.school_address || '',
      head_name: inst.head_name || '',
      head_title: inst.head_title || '',
      programme_name: inst.programme_name || '',
      fee_collector: inst.fee_collector || 'Institution',
      payment_days: inst.payment_days != null ? String(inst.payment_days) : '7',
      payment_event: inst.payment_event || 'each graduation',
    });
    setEditingInst(inst);
  };

  const handleUpdateInstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInst || !editInstForm.name.trim()) {
      showToast('Institution name is required', 'err');
      return;
    }
    setActionLoading('edit-inst');
    try {
      const agreedAmountNum = editInstForm.agreed_amount ? Number(editInstForm.agreed_amount) : null;
      const paymentDaysNum = editInstForm.payment_days !== '' ? Number(editInstForm.payment_days) : null;
      const isAlreadySigned = Boolean(editingInst.signed_agreement_data && editingInst.agreement_signed_at);
      const updatedLetter = !isAlreadySigned
        ? generateAgreementText({
            name: editInstForm.name.trim(),
            contact_email: editInstForm.contact_email.trim() || null,
            agreed_amount: agreedAmountNum,
            cartsy_pct: editInstForm.cartsy_pct,
            revenue_split_pct: editInstForm.institution_pct,
            contract_notes: editInstForm.contract_notes.trim() || null,
            school_address: editInstForm.school_address.trim() || null,
            head_name: editInstForm.head_name.trim() || null,
            head_title: editInstForm.head_title.trim() || null,
            programme_name: editInstForm.programme_name.trim() || null,
            fee_collector: editInstForm.fee_collector || null,
            payment_days: paymentDaysNum,
            payment_event: editInstForm.payment_event.trim() || null,
            created_at: editingInst.created_at,
          })
        : undefined;

      const updated = await saApi.updateInstitution(editingInst.id, {
        name: editInstForm.name.trim(),
        contact_email: editInstForm.contact_email.trim() || null,
        logo_url: editInstForm.logo_url.trim() || null,
        revenue_split_pct: editInstForm.institution_pct,
        cartsy_pct: editInstForm.cartsy_pct,
        agreed_amount: agreedAmountNum,
        contract_notes: editInstForm.contract_notes.trim() || null,
        school_address: editInstForm.school_address.trim() || null,
        head_name: editInstForm.head_name.trim() || null,
        head_title: editInstForm.head_title.trim() || null,
        programme_name: editInstForm.programme_name.trim() || null,
        fee_collector: editInstForm.fee_collector || null,
        payment_days: paymentDaysNum,
        payment_event: editInstForm.payment_event.trim() || null,
        ...(updatedLetter !== undefined ? { agreement_letter: updatedLetter } : {}),
      });

      setInstitutions(prev => prev.map(i => (i.id === updated.id ? { ...i, ...updated } : i)));
      if (selectedInstitution?.id === updated.id) {
        setSelectedInstitution(prev => (prev ? { ...prev, ...updated } : updated));
      }
      setEditingInst(null);
      showToast(`"${updated.name}" updated`);
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteInstitution = async (inst: SAInstitution) => {
    if (!confirm(`Delete "${inst.name}"? This will permanently remove the institution, its cohorts, and all access codes.`)) return;
    setActionLoading(`delete-inst-${inst.id}`);
    try {
      await saApi.deleteInstitution(inst.id);
      setInstitutions(prev => prev.filter(i => i.id !== inst.id));
      if (selectedInstitution?.id === inst.id) {
        setSelectedInstitution(null);
        setView('list');
      }
      showToast(`Institution "${inst.name}" deleted`);
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setActionLoading(null);
    }
  };

  // ── Create Cohort ─────────────────────────────────────────────────────────
  const handleCreateCohort = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInstitution || !cohortForm.name) {
      showToast('Cohort name is required', 'err'); return;
    }
    setActionLoading('create-cohort');
    try {
      const created = await saApi.createCohort(selectedInstitution.id, cohortForm);
      setCohorts(prev => [created, ...prev]);
      setShowNewCohort(false);
      setCohortForm({ name: '', year: new Date().getFullYear(), graduation_date: '', access_code_prefix: '' });
      showToast(`Cohort "${created.name}" created`);
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setActionLoading(null);
    }
  };

  // ── Generate Codes ────────────────────────────────────────────────────────
  const handleGenerateCodes = async () => {
    if (!selectedCohort) return;
    setActionLoading('generate');
    try {
      const result = await saApi.generateAccessCodes(selectedCohort.id, generateCount);
      setGeneratedSample(result.sample);
      setShowGenerateCodes(false);
      showToast(`Generated ${result.generated} access codes — expires ${new Date(result.expires_at).toLocaleDateString()}`);
      await loadAccessCodes();
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setActionLoading(null);
    }
  };

  // ── Import CSV ────────────────────────────────────────────────────
  const handleImportCSV = async () => {
    if (!selectedCohort || !csvText.trim()) {
      showToast('CSV text is required', 'err'); return;
    }
    setActionLoading('import');
    try {
      const result = await saApi.importGraduates(selectedCohort.id, { csv_text: csvText });
      showToast(`Imported ${result.created}/${result.total_submitted} graduates${result.errors.length ? ` (${result.errors.length} errors)` : ''}`);
      setShowImportCSV(false);
      setCsvText('');
      await loadAccessCodes();
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setActionLoading(null);
    }
  };

  // ── Import Google Sheet ───────────────────────────────────────────────────
  const handleImportGSheet = async () => {
    if (!selectedCohort || !sheetUrl.trim()) {
      showToast('Google Sheet URL is required', 'err'); return;
    }
    setActionLoading('import-gsheet');
    try {
      const result = await saApi.importGraduatesFromGSheet(selectedCohort.id, sheetUrl.trim());
      const skippedMsg = result.skipped_duplicates ? `, ${result.skipped_duplicates} duplicates skipped` : '';
      showToast(`Imported ${result.created} graduates${skippedMsg}`);
      setShowImportCSV(false);
      setSheetUrl('');
      await loadAccessCodes();
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setActionLoading(null);
    }
  };

  // ── Selection & Bulk Actions ──────────────────────────────────────────────
  const toggleSelectCode = (id: string) => {
    setSelectedCodeIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedCodeIds.size === accessCodes.length) {
      setSelectedCodeIds(new Set());
    } else {
      setSelectedCodeIds(new Set(accessCodes.map(c => c.id)));
    }
  };

  const handleBulkAction = async (action: 'delete' | 'revoke' | 'restore') => {
    const ids = Array.from(selectedCodeIds);
    if (ids.length === 0) return;

    const label = action === 'delete' ? 'DELETE' : action === 'revoke' ? 'REVOKE' : 'RESTORE';
    if (!confirm(`${label} ${ids.length} selected access code(s)?${action === 'delete' ? ' This permanently removes them.' : ''}`)) return;

    setActionLoading(`bulk-${action}`);
    try {
      const res = await saApi.bulkAccessCodeAction(ids, action);
      setSelectedCodeIds(new Set());
      showToast(`${res.affected} code(s) ${action === 'delete' ? 'deleted' : action === 'revoke' ? 'revoked' : 'restored'}`);
      await loadAccessCodes();
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteSingle = async (code: SAAccessCode) => {
    if (!confirm(`Delete access code ${code.code} permanently?`)) return;
    setActionLoading(`delete-${code.id}`);
    try {
      await saApi.bulkAccessCodeAction([code.id], 'delete');
      setAccessCodes(prev => prev.filter(c => c.id !== code.id));
      setSelectedCodeIds(prev => {
        const next = new Set(prev);
        next.delete(code.id);
        return next;
      });
      showToast(`Code ${code.code} deleted`);
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCopySelectedCodes = () => {
    const selected = accessCodes.filter(c => selectedCodeIds.has(c.id)).map(c => c.code);
    if (selected.length === 0) return;
    navigator.clipboard.writeText(selected.join('\n'));
    showToast(`Copied ${selected.length} code(s)`);
  };

  // ── Revoke Code ───────────────────────────────────────────────────────────
  const handleRevoke = async (code: SAAccessCode) => {
    if (!confirm(`Revoke code ${code.code}? This will unpublish their store if already claimed.`)) return;
    setActionLoading(`revoke-${code.id}`);
    try {
      const result = await saApi.revokeAccessCode(code.id);
      setAccessCodes(prev => prev.map(c => c.id === code.id ? result.access_code : c));
      showToast(`Code ${code.code} revoked`);
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setActionLoading(null);
    }
  };

  // ── Toggle Institution Active ─────────────────────────────────────────────
  const handleToggleActive = async (inst: SAInstitution) => {
    setActionLoading(`toggle-${inst.id}`);
    try {
      const updated = await saApi.updateInstitution(inst.id, { active: !inst.active });
      setInstitutions(prev => prev.map(i => i.id === inst.id ? updated : i));
      if (selectedInstitution?.id === inst.id) setSelectedInstitution(updated);
      showToast(`Institution ${updated.active ? 'activated' : 'deactivated'}`);
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setActionLoading(null);
    }
  };

  // ── Shared Edit Institution Modal ─────────────────────────────────────────
  const editInstitutionModal = editingInst ? (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={() => setEditingInst(null)}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto space-y-4 shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-black text-slate-900">Edit Institution</h3>
            <p className="text-xs text-slate-500 font-mono">{editingInst.slug}</p>
          </div>
          <button
            type="button"
            onClick={() => setEditingInst(null)}
            className="text-slate-400 hover:text-slate-700 text-xs font-bold cursor-pointer"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleUpdateInstitution} className="space-y-4">
          <div className="space-y-3">
            {[
              { label: 'Institution Name *', key: 'name', placeholder: 'e.g. Accra Technical University' },
              { label: 'Contact Email', key: 'contact_email', placeholder: 'admin@university.edu.gh' },
              { label: 'Logo URL', key: 'logo_url', placeholder: 'https://…' },
            ].map(({ label, key, placeholder }) => (
              <div key={key}>
                <label className="block text-xs font-bold text-slate-700 mb-1">{label}</label>
                <input
                  value={(editInstForm as any)[key]}
                  onChange={e => setEditInstForm(p => ({ ...p, [key]: e.target.value }))}
                  placeholder={placeholder}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
              </div>
            ))}
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <p className="text-xs font-black text-slate-800 uppercase tracking-wide">Revenue Split &amp; Fee</p>

            <div className="rounded-xl overflow-hidden h-6 flex text-[11px] font-black">
              <div
                className="bg-slate-900 text-white flex items-center justify-center transition-all truncate px-1"
                style={{ width: `${editInstForm.cartsy_pct}%` }}
              >
                {editInstForm.cartsy_pct >= 15 ? `Cartsy ${editInstForm.cartsy_pct}%` : ''}
              </div>
              <div
                className="bg-emerald-500 text-white flex items-center justify-center transition-all truncate px-1"
                style={{ width: `${editInstForm.institution_pct}%` }}
              >
                {editInstForm.institution_pct >= 15 ? `School ${editInstForm.institution_pct}%` : ''}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Cartsy %</label>
                <input
                  type="number" min={0} max={100} step={0.5}
                  value={editInstForm.cartsy_pct}
                  onChange={e => {
                    const v = Math.min(100, Math.max(0, Number(e.target.value)));
                    setEditInstForm(p => ({ ...p, cartsy_pct: v, institution_pct: 100 - v }));
                  }}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Institution %</label>
                <input
                  type="number" min={0} max={100} step={0.5}
                  value={editInstForm.institution_pct}
                  onChange={e => {
                    const v = Math.min(100, Math.max(0, Number(e.target.value)));
                    setEditInstForm(p => ({ ...p, institution_pct: v, cartsy_pct: 100 - v }));
                  }}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm font-bold text-emerald-700"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Fee per Graduate (GHS)</label>
              <input
                type="number" min={0} step={0.01}
                value={editInstForm.agreed_amount}
                onChange={e => setEditInstForm(p => ({ ...p, agreed_amount: e.target.value }))}
                placeholder="e.g. 150.00"
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-semibold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Deal Notes / Memo</label>
              <textarea
                rows={2}
                value={editInstForm.contract_notes}
                onChange={e => setEditInstForm(p => ({ ...p, contract_notes: e.target.value }))}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-700 resize-none"
              />
            </div>

            {/* Agreement Details */}
            <div className="border-t border-slate-200 pt-3 space-y-2.5">
              <p className="text-[11px] font-black text-slate-700 uppercase tracking-wide">Agreement Details (Auto-fills Letter)</p>
              <input
                value={editInstForm.school_address}
                onChange={e => setEditInstForm(p => ({ ...p, school_address: e.target.value }))}
                placeholder="School Address (e.g. East Legon, Accra)"
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={editInstForm.head_name}
                  onChange={e => setEditInstForm(p => ({ ...p, head_name: e.target.value }))}
                  placeholder="Head's Full Name"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900"
                />
                <input
                  value={editInstForm.head_title}
                  onChange={e => setEditInstForm(p => ({ ...p, head_title: e.target.value }))}
                  placeholder="Title (e.g. Principal)"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <input
                value={editInstForm.programme_name}
                onChange={e => setEditInstForm(p => ({ ...p, programme_name: e.target.value }))}
                placeholder="Programme (e.g. Cake Making / Catering / Cooking)"
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={editInstForm.fee_collector}
                  onChange={e => setEditInstForm(p => ({ ...p, fee_collector: e.target.value }))}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs text-slate-900"
                >
                  <option value="Institution">Institution collects</option>
                  <option value="Provider">Provider collects</option>
                </select>
                <input
                  type="number" min={0}
                  value={editInstForm.payment_days}
                  onChange={e => setEditInstForm(p => ({ ...p, payment_days: e.target.value }))}
                  placeholder="Days before"
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs text-slate-900"
                />
                <input
                  value={editInstForm.payment_event}
                  onChange={e => setEditInstForm(p => ({ ...p, payment_event: e.target.value }))}
                  placeholder="Event (e.g. graduation)"
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs text-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditingInst(null)}
              className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold hover:bg-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading === 'edit-inst'}
              className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              {actionLoading === 'edit-inst' ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  ) : null;

  // ── Render: Institution List ──────────────────────────────────────────────
  if (view === 'list') {
    return (
      <div className="p-8 max-w-7xl mx-auto space-y-6">
        {toast && <Toast {...toast} onClose={() => setToast(null)} />}

        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Institutions</h1>
            <p className="text-sm text-slate-500 mt-1">Manage partner institutions, cohorts, and graduate access codes</p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/graduates"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-bold transition-all shadow-xs"
            >
              <GraduationCap className="w-4 h-4 text-emerald-600" /> View All Graduates & Stores
            </Link>
            <button
              onClick={() => setShowNewInstitution(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-all cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" /> New Institution
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: 'Total Institutions', value: institutions.length, icon: Building2, color: 'text-indigo-600', bg: 'bg-indigo-50 border-indigo-100' },
            { label: 'Active', value: institutions.filter(i => i.active).length, icon: CheckCircle, color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-100' },
            { label: 'Total Codes Issued', value: institutions.reduce((a, i) => a + (i.codes_total || 0), 0), icon: Key, color: 'text-blue-600', bg: 'bg-blue-50 border-blue-100' },
          ].map(stat => (
            <div key={stat.label} className="bg-white border border-slate-200/80 rounded-2xl p-5 flex items-center gap-4 shadow-xs">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center border ${stat.bg}`}>
                <stat.icon className={`w-5 h-5 ${stat.color}`} />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-semibold">{stat.label}</p>
                <p className="text-2xl font-black text-slate-900">{stat.value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Table Card */}
        <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">All Institutions</h2>
            <button onClick={loadInstitutions} className="text-slate-400 hover:text-slate-700 transition-colors cursor-pointer p-1 rounded-lg hover:bg-slate-50">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
          {loading ? (
            <div className="p-12 text-center text-slate-400 font-medium">Loading…</div>
          ) : institutions.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <GraduationCap className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-slate-500 text-sm font-medium">No institutions yet. Create your first one to get started.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/80">
                    {['Institution', 'Cohorts', 'Codes', 'Claimed', 'Rev Split', 'Status', ''].map(h => (
                      <th key={h} className="px-5 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {institutions.map(inst => (
                    <tr key={inst.id} className="hover:bg-slate-50/60 transition-colors group">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {inst.logo_url ? (
                            <img src={inst.logo_url} alt={inst.name} className="w-8 h-8 rounded-lg object-cover border border-slate-200" />
                          ) : (
                            <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 font-bold">
                              <Building2 className="w-4 h-4 text-slate-500" />
                            </div>
                          )}
                          <div>
                            <p className="font-bold text-slate-900">{inst.name}</p>
                            <p className="text-[11px] text-slate-400 font-mono">{inst.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-slate-600 font-semibold">{inst.cohorts_count ?? '—'}</td>
                      <td className="px-5 py-4 text-slate-600 font-semibold">{inst.codes_total ?? '—'}</td>
                      <td className="px-5 py-4 text-slate-600 font-semibold">{inst.codes_claimed ?? '—'}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 text-sm">{inst.revenue_split_pct}%</span>
                          <span className="text-slate-300 text-xs">school</span>
                          <span className="text-slate-400 text-xs">/</span>
                          <span className="font-bold text-slate-600 text-sm">{inst.cartsy_pct ?? (100 - inst.revenue_split_pct)}%</span>
                          <span className="text-slate-300 text-xs">us</span>
                        </div>
                        {inst.agreed_amount && (
                          <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">GH₵{Number(inst.agreed_amount).toFixed(2)}/person</p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${inst.active ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${inst.active ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                          {inst.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-2 justify-end">
                          <button
                            onClick={() => openInstitution(inst)}
                            className="inline-flex items-center gap-1 text-xs text-slate-900 hover:text-emerald-600 font-bold cursor-pointer transition-colors"
                          >
                            Open <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => openEditInstitution(inst)}
                            title="Edit Institution"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteInstitution(inst)}
                            disabled={actionLoading === `delete-inst-${inst.id}`}
                            title="Delete Institution"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* New Institution Modal (2-Step Responsive Wizard) */}
        {showNewInstitution && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
            onClick={() => { setShowNewInstitution(false); setInstitutionStep(1); }}
          >
            <div
              className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto space-y-4 shadow-2xl"
              onClick={e => e.stopPropagation()}
            >
              {/* Header + Step Indicator */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-black text-slate-900">New Institution</h3>
                    <p className="text-xs text-slate-500 font-medium">
                      {institutionStep === 1 ? 'Step 1 of 2 — Institution Details' : 'Step 2 of 2 — Revenue Split & Agreement'}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                    {institutionStep}/2
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setInstitutionStep(1)}
                    className={`h-1.5 rounded-full transition-colors cursor-pointer ${institutionStep >= 1 ? 'bg-slate-900' : 'bg-slate-200'}`}
                    aria-label="Step 1"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!institutionForm.name.trim() || !institutionForm.slug.trim()) {
                        showToast('Name and slug are required first', 'err');
                        return;
                      }
                      setInstitutionStep(2);
                    }}
                    className={`h-1.5 rounded-full transition-colors cursor-pointer ${institutionStep === 2 ? 'bg-slate-900' : 'bg-slate-200'}`}
                    aria-label="Step 2"
                  />
                </div>
              </div>

              <form onSubmit={handleCreateInstitution} className="space-y-4">
                {institutionStep === 1 ? (
                  <>
                    {/* Page 1: Basic info */}
                    <div className="space-y-3">
                      {[
                        { label: 'Institution Name *', key: 'name', placeholder: 'e.g. Accra Technical University' },
                        { label: 'Slug *', key: 'slug', placeholder: 'e.g. accra-tech-university' },
                        { label: 'Contact Email', key: 'contact_email', placeholder: 'admin@university.edu.gh' },
                        { label: 'Logo URL', key: 'logo_url', placeholder: 'https://…' },
                      ].map(({ label, key, placeholder }) => (
                        <div key={key}>
                          <label className="block text-xs font-bold text-slate-700 mb-1">{label}</label>
                          <input
                            value={(institutionForm as any)[key]}
                            onChange={e => setInstitutionForm(p => ({ ...p, [key]: e.target.value }))}
                            placeholder={placeholder}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition-all"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => { setShowNewInstitution(false); setInstitutionStep(1); }}
                        className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold hover:bg-slate-200 cursor-pointer transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        key="step1-next"
                        type="button"
                        onClick={() => {
                          if (!institutionForm.name.trim() || !institutionForm.slug.trim()) {
                            showToast('Name and slug are required', 'err');
                            return;
                          }
                          setInstitutionStep(2);
                        }}
                        className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer transition-colors shadow-xs flex items-center justify-center gap-1.5"
                      >
                        Next: Revenue Split <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Page 2: Revenue split & agreed fee */}
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 sm:p-4 space-y-3">
                      <p className="text-xs font-black text-slate-800 uppercase tracking-wide">Revenue Split Agreement</p>

                      {/* Visual split bar */}
                      <div className="rounded-xl overflow-hidden h-6 flex text-[11px] font-black">
                        <div
                          className="bg-slate-900 text-white flex items-center justify-center transition-all truncate px-1"
                          style={{ width: `${institutionForm.cartsy_pct}%` }}
                        >
                          {institutionForm.cartsy_pct >= 15 ? `Cartsy ${institutionForm.cartsy_pct}%` : ''}
                        </div>
                        <div
                          className="bg-emerald-500 text-white flex items-center justify-center transition-all truncate px-1"
                          style={{ width: `${institutionForm.institution_pct}%` }}
                        >
                          {institutionForm.institution_pct >= 15 ? `School ${institutionForm.institution_pct}%` : ''}
                        </div>
                      </div>

                      {/* Cartsy % */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Cartsy keeps <span className="text-slate-900">{institutionForm.cartsy_pct}%</span>
                        </label>
                        <input
                          type="range" min={0} max={100} step={1}
                          value={institutionForm.cartsy_pct}
                          onChange={e => {
                            const v = Number(e.target.value);
                            setInstitutionForm(p => ({ ...p, cartsy_pct: v, institution_pct: 100 - v }));
                          }}
                          className="w-full accent-slate-900"
                        />
                      </div>

                      {/* Institution % */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Institution gets <span className="text-emerald-700">{institutionForm.institution_pct}%</span>
                        </label>
                        <input
                          type="range" min={0} max={100} step={1}
                          value={institutionForm.institution_pct}
                          onChange={e => {
                            const v = Number(e.target.value);
                            setInstitutionForm(p => ({ ...p, institution_pct: v, cartsy_pct: 100 - v }));
                          }}
                          className="w-full accent-emerald-600"
                        />
                      </div>

                      {/* Exact number inputs */}
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">Cartsy % (exact)</label>
                          <input
                            type="number" min={0} max={100} step={0.5}
                            value={institutionForm.cartsy_pct}
                            onChange={e => {
                              const v = Math.min(100, Math.max(0, Number(e.target.value)));
                              setInstitutionForm(p => ({ ...p, cartsy_pct: v, institution_pct: 100 - v }));
                            }}
                            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">Institution % (exact)</label>
                          <input
                            type="number" min={0} max={100} step={0.5}
                            value={institutionForm.institution_pct}
                            onChange={e => {
                              const v = Math.min(100, Math.max(0, Number(e.target.value)));
                              setInstitutionForm(p => ({ ...p, institution_pct: v, cartsy_pct: 100 - v }));
                            }}
                            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm font-bold text-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                          />
                        </div>
                      </div>

                      {/* Fee per graduate + live deal calculator */}
                      <div className="border-t border-slate-200 pt-3 space-y-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Fee per Graduate (GHS) <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="number" min={0} step={0.01}
                            value={institutionForm.agreed_amount}
                            onChange={e => setInstitutionForm(p => ({ ...p, agreed_amount: e.target.value }))}
                            placeholder="e.g. 150.00"
                            className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                          />
                          <p className="text-[11px] text-slate-400 mt-1">The GHS amount charged per individual graduate</p>
                        </div>

                        {institutionForm.agreed_amount && Number(institutionForm.agreed_amount) > 0 && (
                          <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                            <p className="text-[11px] font-black text-slate-600 uppercase tracking-wide">Per Graduate Breakdown</p>
                            <div className="grid grid-cols-2 gap-2">
                              <div className="bg-slate-900 rounded-lg p-2.5 text-center">
                                <p className="text-[10px] text-slate-400 font-semibold uppercase">Cartsy gets</p>
                                <p className="text-base font-black text-white">
                                  GH₵{((Number(institutionForm.agreed_amount) * institutionForm.cartsy_pct) / 100).toFixed(2)}
                                </p>
                                <p className="text-[10px] text-slate-400">{institutionForm.cartsy_pct}%</p>
                              </div>
                              <div className="bg-emerald-600 rounded-lg p-2.5 text-center">
                                <p className="text-[10px] text-emerald-100 font-semibold uppercase">School gets</p>
                                <p className="text-base font-black text-white">
                                  GH₵{((Number(institutionForm.agreed_amount) * institutionForm.institution_pct) / 100).toFixed(2)}
                                </p>
                                <p className="text-[10px] text-emerald-100">{institutionForm.institution_pct}%</p>
                              </div>
                            </div>
                            <p className="text-[11px] text-slate-500 text-center">
                              per graduate · total scales with headcount
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Notes */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Deal Notes / Memo</label>
                        <textarea
                          rows={2}
                          value={institutionForm.contract_notes}
                          onChange={e => setInstitutionForm(p => ({ ...p, contract_notes: e.target.value }))}
                          placeholder="e.g. Signed 2026-01, includes 100 codes per cohort, 2-year term…"
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900/10 resize-none"
                        />
                      </div>

                      {/* Agreement Details (Auto-fills Agreement Letter) */}
                      <div className="border-t border-slate-200 pt-3 space-y-2.5">
                        <p className="text-[11px] font-black text-slate-700 uppercase tracking-wide">Agreement Details (Auto-fills Letter)</p>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">School Address</label>
                          <input
                            value={institutionForm.school_address}
                            onChange={e => setInstitutionForm(p => ({ ...p, school_address: e.target.value }))}
                            placeholder="e.g. P.O. Box 123, East Legon, Accra"
                            className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">Head&apos;s Name</label>
                            <input
                              value={institutionForm.head_name}
                              onChange={e => setInstitutionForm(p => ({ ...p, head_name: e.target.value }))}
                              placeholder="e.g. Madam Abena Mensah"
                              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">Title</label>
                            <input
                              value={institutionForm.head_title}
                              onChange={e => setInstitutionForm(p => ({ ...p, head_title: e.target.value }))}
                              placeholder="e.g. Principal / Director"
                              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">Programme</label>
                          <input
                            value={institutionForm.programme_name}
                            onChange={e => setInstitutionForm(p => ({ ...p, programme_name: e.target.value }))}
                            placeholder="e.g. Cake Making / Catering / Cooking"
                            className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">Who Collects Fee</label>
                            <select
                              value={institutionForm.fee_collector}
                              onChange={e => setInstitutionForm(p => ({ ...p, fee_collector: e.target.value }))}
                              className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                            >
                              <option value="Institution">Institution</option>
                              <option value="Provider">Provider (Cartsy)</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">Days Paid Before Event</label>
                            <input
                              type="number" min={0}
                              value={institutionForm.payment_days}
                              onChange={e => setInstitutionForm(p => ({ ...p, payment_days: e.target.value }))}
                              placeholder="e.g. 7"
                              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">Event</label>
                            <input
                              value={institutionForm.payment_event}
                              onChange={e => setInstitutionForm(p => ({ ...p, payment_event: e.target.value }))}
                              placeholder="e.g. each graduation"
                              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setInstitutionStep(1)}
                        className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold hover:bg-slate-200 cursor-pointer transition-colors flex items-center justify-center gap-1.5"
                      >
                        <ArrowLeft className="w-4 h-4" /> Back
                      </button>
                      <button
                        key="step2-submit"
                        type="submit"
                        disabled={actionLoading === 'create-inst'}
                        className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer transition-colors shadow-xs disabled:opacity-50"
                      >
                        {actionLoading === 'create-inst' ? 'Creating…' : 'Create Institution'}
                      </button>
                    </div>
                  </>
                )}
              </form>
            </div>
          </div>
        )}
        {editInstitutionModal}
      </div>
    );
  }

  // ── Render: Institution Detail ────────────────────────────────────────────
  if (view === 'institution' && selectedInstitution) {
    return (
      <div className="p-8 max-w-7xl mx-auto space-y-6">
        {toast && <Toast {...toast} onClose={() => setToast(null)} />}

        {/* Breadcrumb */}
        <div className="flex items-center gap-2">
          <button onClick={() => setView('list')} className="flex items-center gap-1.5 text-slate-500 hover:text-slate-900 text-sm font-semibold transition-colors cursor-pointer">
            <ArrowLeft className="w-4 h-4" /> Institutions
          </button>
          <ChevronRight className="w-4 h-4 text-slate-300" />
          <span className="text-slate-900 text-sm font-bold">{selectedInstitution.name}</span>
        </div>

        {/* Header */}
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            {selectedInstitution.logo_url ? (
              <img src={selectedInstitution.logo_url} alt={selectedInstitution.name} className="w-14 h-14 rounded-2xl object-cover border border-slate-200" />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-center">
                <Building2 className="w-7 h-7 text-slate-500" />
              </div>
            )}
            <div>
              <h1 className="text-2xl font-black text-slate-900">{selectedInstitution.name}</h1>
              <p className="text-sm text-slate-500 font-medium">{selectedInstitution.contact_email || 'No contact email'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => openEditInstitution(selectedInstitution)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-all cursor-pointer"
            >
              <Pencil className="w-4 h-4" /> Edit
            </button>
            <button
              onClick={() => handleToggleActive(selectedInstitution)}
              disabled={actionLoading === `toggle-${selectedInstitution.id}`}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border transition-all cursor-pointer ${selectedInstitution.active ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100' : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'}`}
            >
              {selectedInstitution.active ? <ToggleRight className="w-4 h-4 text-rose-600" /> : <ToggleLeft className="w-4 h-4 text-emerald-600" />}
              {selectedInstitution.active ? 'Deactivate' : 'Activate'}
            </button>
            <button
              onClick={() => handleDeleteInstitution(selectedInstitution)}
              disabled={actionLoading === `delete-inst-${selectedInstitution.id}`}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-bold border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 transition-all cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" /> Delete
            </button>
          </div>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Graduates', value: stats.graduates, icon: Users, color: 'text-blue-600', bg: 'bg-blue-50 border-blue-100' },
              { label: 'Codes Redeemed', value: stats.codes_redeemed, icon: Key, color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-100' },
              { label: 'Stores Live', value: stats.stores_live, icon: TrendingUp, color: 'text-indigo-600', bg: 'bg-indigo-50 border-indigo-100' },
              { label: 'Revenue Owed', value: `GH₵${stats.money_owed_to_school.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, icon: TrendingUp, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-100' },
            ].map(s => (
              <div key={s.label} className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center gap-3 shadow-xs">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${s.bg}`}>
                  <s.icon className={`w-5 h-5 ${s.color}`} />
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 font-semibold">{s.label}</p>
                  <p className="text-xl font-black text-slate-900">{s.value}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Deal Financial Summary */}
        {selectedInstitution.agreed_amount && Number(selectedInstitution.agreed_amount) > 0 && (() => {
          const feePerPerson = Number(selectedInstitution.agreed_amount);
          const cartsyPct = selectedInstitution.cartsy_pct ?? (100 - selectedInstitution.revenue_split_pct);
          const schoolPct = selectedInstitution.revenue_split_pct;
          const totalGraduates = selectedInstitution.codes_total ?? 0;
          const claimedGraduates = selectedInstitution.codes_claimed ?? 0;
          const cartsyPerPerson = (feePerPerson * cartsyPct) / 100;
          const schoolPerPerson = (feePerPerson * schoolPct) / 100;
          const totalDeal = feePerPerson * totalGraduates;
          const totalCartsy = cartsyPerPerson * totalGraduates;
          const totalSchool = schoolPerPerson * totalGraduates;
          const earnedSoFar = feePerPerson * claimedGraduates;
          const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
          return (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">💰 Deal Financial Summary</h2>
                <span className="text-xs text-slate-400 font-medium">GH₵{fmt(feePerPerson)} per graduate</span>
              </div>

              {/* Per-person split */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-900 rounded-xl p-3.5 text-center">
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">Cartsy per person</p>
                  <p className="text-2xl font-black text-white mt-1">GH₵{fmt(cartsyPerPerson)}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{cartsyPct}% of GH₵{fmt(feePerPerson)}</p>
                </div>
                <div className="bg-emerald-600 rounded-xl p-3.5 text-center">
                  <p className="text-[10px] text-emerald-100 font-bold uppercase tracking-wide">School per person</p>
                  <p className="text-2xl font-black text-white mt-1">GH₵{fmt(schoolPerPerson)}</p>
                  <p className="text-[11px] text-emerald-100 mt-0.5">{schoolPct}% of GH₵{fmt(feePerPerson)}</p>
                </div>
              </div>

              {/* Total deal projection */}
              {totalGraduates > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                  <p className="text-[11px] font-black text-slate-600 uppercase tracking-wide">
                    Total deal · {totalGraduates} graduates
                  </p>
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-[11px] text-slate-500">Total deal value</p>
                      <p className="text-xl font-black text-slate-900">GH₵{fmt(totalDeal)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-slate-500">Cartsy revenue</p>
                      <p className="text-lg font-black text-slate-800">GH₵{fmt(totalCartsy)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-slate-500">School owes</p>
                      <p className="text-lg font-black text-emerald-700">GH₵{fmt(totalSchool)}</p>
                    </div>
                  </div>
                  {claimedGraduates > 0 && (
                    <div className="border-t border-slate-200 pt-2 flex items-center justify-between">
                      <p className="text-[11px] text-slate-500">{claimedGraduates} codes claimed so far</p>
                      <p className="text-sm font-black text-slate-700">GH₵{fmt(earnedSoFar)} earned</p>
                    </div>
                  )}
                </div>
              )}

              {selectedInstitution.contract_notes && (
                <p className="text-xs text-slate-500 italic border-t border-slate-100 pt-3">
                  📝 {selectedInstitution.contract_notes}
                </p>
              )}
            </div>
          );
        })()}

        {/* Partnership Agreement Letter */}
        {(() => {
          const hasSavedLetter = Boolean(selectedInstitution.agreement_letter);
          const letterText = selectedInstitution.agreement_letter || generateAgreementText(selectedInstitution);
          const isVerified = Boolean(selectedInstitution.agreement_verified);
          const isSigned = Boolean(selectedInstitution.signed_agreement_data && selectedInstitution.agreement_signed_at);

          const handleDownload = () => {
            const html = buildPrintableAgreementHtml(selectedInstitution, letterText);
            const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${selectedInstitution.slug || 'institution'}-partnership-agreement.html`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            showToast('Agreement letter downloaded');
          };

          const handlePrint = () => {
            const html = buildPrintableAgreementHtml(selectedInstitution, letterText);
            const win = window.open('', '_blank');
            if (!win) {
              showToast('Please allow pop-ups to print or save as PDF', 'err');
              return;
            }
            win.document.write(html);
            win.document.close();
            win.focus();
            setTimeout(() => win.print(), 250);
          };

          const handleVerifyLetter = async () => {
            setActionLoading('verify-agreement');
            try {
              const textToSave = editingAgreement ? agreementDraft : letterText;
              const updated = await saApi.updateInstitution(selectedInstitution.id, {
                agreement_letter: textToSave,
                agreement_verified: true,
              });
              setSelectedInstitution(updated);
              setInstitutions(prev => prev.map(i => (i.id === updated.id ? { ...i, ...updated } : i)));
              setEditingAgreement(false);
              showToast('Agreement letter verified & saved');
            } catch (e: any) {
              showToast(e.message, 'err');
            } finally {
              setActionLoading(null);
            }
          };

          const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > 4 * 1024 * 1024) {
              showToast('File must be under 4 MB', 'err');
              return;
            }
            const reader = new FileReader();
            reader.onload = () => {
              setSignedFileData(String(reader.result || ''));
              setSignedFileName(file.name);
            };
            reader.readAsDataURL(file);
          };

          const handleConfirmSigned = async () => {
            if (!signedFileData || !signedFileName) {
              showToast('Please upload the signed agreement file first', 'err');
              return;
            }
            if (!signedByName.trim()) {
              showToast('Please enter the signer name to confirm', 'err');
              return;
            }
            setActionLoading('sign-agreement');
            try {
              const updated = await saApi.updateInstitution(selectedInstitution.id, {
                agreement_letter: editingAgreement ? agreementDraft : letterText,
                agreement_verified: true,
                signed_agreement_data: signedFileData,
                signed_agreement_name: signedFileName,
                agreement_signed_by: signedByName.trim(),
                agreement_signed_at: new Date().toISOString(),
              });
              setSelectedInstitution(updated);
              setInstitutions(prev => prev.map(i => (i.id === updated.id ? { ...i, ...updated } : i)));
              setSignedFileData(null);
              setSignedFileName(null);
              setSignedByName('');
              showToast('Signed agreement confirmed & saved!');
            } catch (e: any) {
              showToast(e.message, 'err');
            } finally {
              setActionLoading(null);
            }
          };

          const handleDownloadSigned = () => {
            if (!selectedInstitution.signed_agreement_data) return;
            const a = document.createElement('a');
            a.href = selectedInstitution.signed_agreement_data;
            a.download = selectedInstitution.signed_agreement_name || `${selectedInstitution.slug}-signed-agreement`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          };

          const handleRegenerateLetter = async () => {
            const msg = isSigned
              ? 'This agreement is already signed. Regenerating will clear the old signed copy and reset verification so you can confirm the updated letter. Continue?'
              : hasSavedLetter
                ? 'Regenerate the agreement letter from the latest institution details and template? This will replace the current draft and reset verification so you can review and confirm it.'
                : 'Generate and save a fresh agreement letter from the current institution details?';
            if (!confirm(msg)) return;
            setActionLoading('regenerate-agreement');
            try {
              if (isSigned) {
                await saApi.deleteInstitutionAgreement(selectedInstitution.id);
              }
              const freshText = generateAgreementText(selectedInstitution);
              const updated = await saApi.updateInstitution(selectedInstitution.id, {
                agreement_letter: freshText,
                agreement_verified: false,
              });
              setSelectedInstitution(updated);
              setInstitutions(prev => prev.map(i => (i.id === updated.id ? { ...i, ...updated } : i)));
              setAgreementDraft(freshText);
              setEditingAgreement(false);
              setShowAgreement(true);
              if (isSigned) {
                setSignedFileData(null);
                setSignedFileName(null);
                setSignedByName('');
              }
              showToast('Agreement letter regenerated — review & verify to confirm');
            } catch (e: any) {
              showToast(e.message, 'err');
            } finally {
              setActionLoading(null);
            }
          };

          const handleDeleteLetter = async () => {
            if (!confirm('Delete the saved agreement letter (and any verification or signed copy) for this institution? You can regenerate a fresh letter anytime.')) return;
            setActionLoading('delete-agreement');
            try {
              const updated = await saApi.deleteInstitutionAgreement(selectedInstitution.id);
              setSelectedInstitution(updated);
              setInstitutions(prev => prev.map(i => (i.id === updated.id ? { ...i, ...updated } : i)));
              setEditingAgreement(false);
              setAgreementDraft('');
              setShowAgreement(false);
              setSignedFileData(null);
              setSignedFileName(null);
              setSignedByName('');
              showToast('Agreement letter deleted');
            } catch (e: any) {
              showToast(e.message, 'err');
            } finally {
              setActionLoading(null);
            }
          };

          return (
            <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
              <div className="p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-2">
                      Partnership Agreement Letter
                      {isSigned ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Signed &amp; Confirmed
                        </span>
                      ) : isVerified ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          Verified · Awaiting Signed Copy
                        </span>
                      ) : hasSavedLetter ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          Unverified Draft
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          No Saved Letter
                        </span>
                      )}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Ghana Partnership Agreement · {selectedInstitution.agreed_amount ? `GH₵${Number(selectedInstitution.agreed_amount).toFixed(2)}/graduate` : 'Fee pending'} · {selectedInstitution.cartsy_pct ?? (100 - selectedInstitution.revenue_split_pct)}% Cartsy / {selectedInstitution.revenue_split_pct}% School
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAgreement(p => !p)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
                  >
                    {showAgreement ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showAgreement ? 'Hide Letter' : 'Preview & Verify'}
                  </button>
                  <button
                    type="button"
                    onClick={handleRegenerateLetter}
                    disabled={actionLoading === 'regenerate-agreement' || actionLoading === 'delete-agreement'}
                    title="Regenerate letter from latest institution details & template"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${actionLoading === 'regenerate-agreement' ? 'animate-spin' : ''}`} />
                    {actionLoading === 'regenerate-agreement' ? 'Regenerating…' : hasSavedLetter ? 'Regenerate' : 'Generate Letter'}
                  </button>
                  {(hasSavedLetter || isVerified || isSigned) && (
                    <button
                      type="button"
                      onClick={handleDeleteLetter}
                      disabled={actionLoading === 'delete-agreement' || actionLoading === 'regenerate-agreement'}
                      title="Delete saved agreement letter"
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {actionLoading === 'delete-agreement' ? 'Deleting…' : 'Delete Letter'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print / PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer transition-colors shadow-xs"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Draft
                  </button>
                </div>
              </div>

              {/* Verify + Upload Signed Copy Workflow */}
              <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-600">
                    <span className="font-bold text-slate-800">Step 1:</span> Review &amp; verify the draft letter before sending for signature.
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!editingAgreement) {
                          setAgreementDraft(letterText);
                          setShowAgreement(true);
                        }
                        setEditingAgreement(p => !p);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      {editingAgreement ? 'Cancel Edit' : 'Edit Draft'}
                    </button>
                    <button
                      type="button"
                      onClick={handleVerifyLetter}
                      disabled={actionLoading === 'verify-agreement'}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors disabled:opacity-50 ${isVerified && !editingAgreement ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'bg-blue-600 hover:bg-blue-700 text-white'}`}
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      {actionLoading === 'verify-agreement' ? 'Verifying…' : isVerified && !editingAgreement ? 'Verified ✓' : 'Verify & Save Draft'}
                    </button>
                  </div>
                </div>

                {/* Step 2: Upload Signed Copy & Confirm */}
                <div className="border-t border-slate-200/80 pt-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-slate-600">
                      <span className="font-bold text-slate-800">Step 2:</span> Upload the signed agreement copy (PDF or image) and confirm to save.
                    </div>
                    {isSigned && (
                      <button
                        type="button"
                        onClick={handleDownloadSigned}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> Download Signed Copy ({selectedInstitution.signed_agreement_name})
                      </button>
                    )}
                  </div>

                  {isSigned && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs text-emerald-800 flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Signed by <strong>{selectedInstitution.agreement_signed_by}</strong> on{' '}
                        {new Date(selectedInstitution.agreement_signed_at!).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </span>
                      <span className="font-mono text-[11px]">{selectedInstitution.signed_agreement_name}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Upload Signed File (PDF / Image)</label>
                      <label className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white border border-dashed border-slate-300 hover:border-slate-400 text-xs font-semibold text-slate-700 cursor-pointer truncate">
                        <Upload className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="truncate">{signedFileName || (isSigned ? 'Replace signed file…' : 'Choose signed file…')}</span>
                        <input type="file" accept=".pdf,image/*" onChange={handleFilePick} className="hidden" />
                      </label>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Confirmed / Signed By</label>
                      <input
                        type="text"
                        value={signedByName}
                        onChange={e => setSignedByName(e.target.value)}
                        placeholder="e.g. Dr. Kwame Mensah (Principal)"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleConfirmSigned}
                      disabled={actionLoading === 'sign-agreement' || !signedFileData || !signedByName.trim()}
                      className="py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors disabled:opacity-40 flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      {actionLoading === 'sign-agreement' ? 'Saving…' : 'Confirm & Save Signed'}
                    </button>
                  </div>
                </div>
              </div>

              {showAgreement && (
                <div className="border-t border-slate-100 bg-slate-50 p-4 sm:p-6">
                  {editingAgreement ? (
                    <textarea
                      rows={18}
                      value={agreementDraft}
                      onChange={e => setAgreementDraft(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-xl p-4 font-serif text-xs sm:text-sm text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                    />
                  ) : (
                    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-8 max-h-[540px] overflow-y-auto shadow-inner">
                      <pre className="whitespace-pre-wrap font-serif text-xs sm:text-sm text-slate-800 leading-relaxed">
                        {letterText}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* Cohorts */}
        <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-slate-500" /> Cohorts ({cohorts.length})
            </h2>
            <button
              onClick={() => setShowNewCohort(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" /> Add Cohort
            </button>
          </div>
          {loading ? (
            <div className="p-8 text-center text-slate-400 font-medium">Loading cohorts…</div>
          ) : cohorts.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-sm font-medium">No cohorts yet. Add the first one.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {cohorts.map(cohort => (
                <div key={cohort.id} className="px-5 py-4 flex items-center justify-between hover:bg-slate-50/60 transition-colors group">
                  <div>
                    <p className="font-bold text-slate-900 text-sm">{cohort.name} <span className="text-slate-400 font-normal">({cohort.year})</span></p>
                    {cohort.access_code_prefix && <p className="text-[11px] text-slate-500 font-mono">Prefix: {cohort.access_code_prefix}</p>}
                    {cohort.graduation_date && <p className="text-[11px] text-slate-400">Graduation: {new Date(cohort.graduation_date).toLocaleDateString()}</p>}
                  </div>
                  <button
                    onClick={() => openCohort(cohort)}
                    className="flex items-center gap-1 text-xs text-slate-900 hover:text-emerald-600 font-bold cursor-pointer transition-colors"
                  >
                    Manage <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* New Cohort Modal */}
        {showNewCohort && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setShowNewCohort(false)}>
            <div className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-md space-y-4 shadow-2xl" onClick={e => e.stopPropagation()}>
              <h3 className="text-lg font-black text-slate-900">New Cohort</h3>
              <form onSubmit={handleCreateCohort} className="space-y-3">
                {[
                  { label: 'Cohort Name *', key: 'name', placeholder: 'e.g. BSc Computer Science 2024' },
                  { label: 'Code Prefix', key: 'access_code_prefix', placeholder: 'e.g. ATU-CS24-' },
                ].map(({ label, key, placeholder }) => (
                  <div key={key}>
                    <label className="block text-xs font-bold text-slate-700 mb-1">{label}</label>
                    <input
                      value={(cohortForm as any)[key]}
                      onChange={e => setCohortForm(p => ({ ...p, [key]: e.target.value }))}
                      placeholder={placeholder}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition-all"
                    />
                  </div>
                ))}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Year</label>
                    <input
                      type="number" min={2000} max={2099}
                      value={cohortForm.year}
                      onChange={e => setCohortForm(p => ({ ...p, year: Number(e.target.value) }))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Graduation Date</label>
                    <input
                      type="date"
                      value={cohortForm.graduation_date}
                      onChange={e => setCohortForm(p => ({ ...p, graduation_date: e.target.value }))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                    />
                  </div>
                </div>
                <div className="flex gap-2 pt-2">
                  <button type="button" onClick={() => setShowNewCohort(false)} className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold hover:bg-slate-200 cursor-pointer transition-colors">Cancel</button>
                  <button type="submit" disabled={actionLoading === 'create-cohort'} className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer transition-colors shadow-xs disabled:opacity-50">
                    {actionLoading === 'create-cohort' ? 'Creating…' : 'Create Cohort'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {editInstitutionModal}
      </div>
    );
  }

  // ── Render: Cohort Detail ────────────────────────────────────────────────
  if (view === 'cohort' && selectedCohort && selectedInstitution) {
    const issuedCount = accessCodes.filter(c => c.status === 'issued').length;
    const redeemedCount = accessCodes.filter(c => c.status === 'redeemed').length;
    const revokedCount = accessCodes.filter(c => c.status === 'revoked').length;

    return (
      <div className="p-8 max-w-7xl mx-auto space-y-6">
        {toast && <Toast {...toast} onClose={() => setToast(null)} />}

        {/* Breadcrumb */}
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => setView('list')} className="text-slate-500 hover:text-slate-900 text-sm font-semibold transition-colors cursor-pointer">Institutions</button>
          <ChevronRight className="w-4 h-4 text-slate-300" />
          <button onClick={() => { setView('institution'); openInstitution(selectedInstitution); }} className="text-slate-500 hover:text-slate-900 text-sm font-semibold transition-colors cursor-pointer">
            {selectedInstitution.name}
          </button>
          <ChevronRight className="w-4 h-4 text-slate-300" />
          <span className="text-slate-900 text-sm font-bold">{selectedCohort.name}</span>
        </div>

        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900">{selectedCohort.name}</h1>
            <p className="text-sm text-slate-500 font-medium">Year {selectedCohort.year}{selectedCohort.graduation_date ? ` · Graduated ${new Date(selectedCohort.graduation_date).toLocaleDateString()}` : ''}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setShowShareForm(v => !v)} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 text-xs font-bold cursor-pointer transition-colors shadow-xs">
              <Share2 className="w-3.5 h-3.5 text-emerald-600" /> Share Intake Form
            </button>
            <button onClick={() => setShowImportCSV(true)} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold cursor-pointer transition-colors shadow-xs">
              <Upload className="w-3.5 h-3.5 text-slate-500" /> Import / Google Sheet
            </button>
            <button onClick={() => setShowGenerateCodes(true)} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer transition-colors shadow-xs">
              <Key className="w-3.5 h-3.5 text-emerald-400" /> Generate Codes
            </button>
          </div>
        </div>

        {/* Shareable Graduate Intake Form Banner */}
        {showShareForm && (
          <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-5 space-y-3 shadow-xs">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h3 className="text-sm font-black text-emerald-950 flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-emerald-600" /> Shareable Graduate Intake Form
                </h3>
                <p className="text-xs text-emerald-800/80 mt-0.5">
                  Send this link to graduates in <strong>{selectedCohort.name}</strong>. When they fill it out, their access code is created automatically and appears below.
                </p>
              </div>
              <button onClick={() => setShowShareForm(false)} className="text-xs font-bold text-emerald-700 hover:text-emerald-900 cursor-pointer">
                Close
              </button>
            </div>
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <input
                type="text"
                readOnly
                value={`${MAIN_SITE_URL}/graduate-form/${selectedCohort.id}`}
                className="flex-1 bg-white border border-emerald-200 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-800 select-all focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(`${MAIN_SITE_URL}/graduate-form/${selectedCohort.id}`);
                  showToast('Intake form link copied!');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors shrink-0"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Link
              </button>
              <a
                href={`${MAIN_SITE_URL}/graduate-form/${selectedCohort.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-colors shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open
              </a>
            </div>
          </div>
        )}

        {/* Sample codes from last generation */}
        {generatedSample.length > 0 && (
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 shadow-xs">
            <p className="text-xs font-bold text-emerald-800 mb-3 flex items-center gap-2">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> Sample codes from last generation (click to copy):
            </p>
            <div className="flex flex-wrap gap-2">
              {generatedSample.slice(0, 10).map(code => (
                <button key={code} onClick={() => { navigator.clipboard.writeText(code); showToast(`Copied ${code}`); }}
                  className="font-mono text-xs bg-white border border-emerald-200 rounded-lg px-3 py-1.5 text-emerald-800 hover:border-emerald-400 cursor-pointer transition-colors flex items-center gap-1.5 shadow-xs">
                  {code} <Copy className="w-3 h-3 opacity-60" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Access Codes Section */}
        <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-4">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Key className="w-4 h-4 text-slate-500" /> Access Codes
                {accessCodes.length > 0 && <span className="text-slate-400 font-semibold">({accessCodes.length})</span>}
              </h2>
              {accessCodes.length > 0 && (
                <div className="flex gap-2 text-[11px] font-bold">
                  <span className="text-blue-600">{issuedCount} issued</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-emerald-600">{redeemedCount} redeemed</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-rose-600">{revokedCount} revoked</span>
                </div>
              )}
            </div>
            <button
              onClick={showCodes ? () => setShowCodes(false) : loadAccessCodes}
              disabled={actionLoading === 'codes'}
              className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 font-bold cursor-pointer transition-colors disabled:opacity-50 p-1.5 rounded-lg hover:bg-slate-50"
            >
              {actionLoading === 'codes' ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : showCodes ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showCodes ? 'Hide Codes' : 'Load & View Codes'}
            </button>
          </div>

          {showCodes && accessCodes.length === 0 && (
            <div className="p-8 text-center text-slate-400 text-sm font-medium">No access codes yet. Generate some above.</div>
          )}

          {showCodes && accessCodes.length > 0 && (
            <div>
              {selectedCodeIds.size > 0 && (
                <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between flex-wrap gap-3">
                  <span className="text-xs font-bold">
                    {selectedCodeIds.size} code{selectedCodeIds.size === 1 ? '' : 's'} selected
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={handleCopySelectedCodes}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </button>
                    <button
                      onClick={() => handleBulkAction('revoke')}
                      disabled={actionLoading === 'bulk-revoke'}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
                    >
                      <Ban className="w-3.5 h-3.5" /> Revoke
                    </button>
                    <button
                      onClick={() => handleBulkAction('restore')}
                      disabled={actionLoading === 'bulk-restore'}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Restore
                    </button>
                    <button
                      onClick={() => handleBulkAction('delete')}
                      disabled={actionLoading === 'bulk-delete'}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                    <button
                      onClick={() => setSelectedCodeIds(new Set())}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/80">
                      <th className="pl-4 pr-2 py-3 w-10 text-left">
                        <input
                          type="checkbox"
                          checked={accessCodes.length > 0 && selectedCodeIds.size === accessCodes.length}
                          onChange={toggleSelectAll}
                          className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                          title="Select all codes"
                        />
                      </th>
                      {['Code', 'Graduate', 'Course', 'Status', 'Expires', 'Claimed', ''].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {accessCodes.map(code => {
                      const isSelected = selectedCodeIds.has(code.id);
                      return (
                        <tr key={code.id} className={`transition-colors ${isSelected ? 'bg-emerald-50/50' : 'hover:bg-slate-50/60'}`}>
                          <td className="pl-4 pr-2 py-3">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectCode(code.id)}
                              className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <button onClick={() => { navigator.clipboard.writeText(code.code); showToast(`Copied ${code.code}`); }}
                              className="font-mono text-xs text-slate-900 font-bold hover:text-emerald-600 cursor-pointer flex items-center gap-1 group">
                              {code.code} <Copy className="w-3 h-3 opacity-0 group-hover:opacity-60 transition-opacity" />
                            </button>
                          </td>
                          <td className="px-4 py-3 text-slate-800 text-xs font-semibold">{code.graduate_name || <span className="text-slate-400">—</span>}</td>
                          <td className="px-4 py-3 text-slate-500 text-xs">{code.course || '—'}</td>
                          <td className="px-4 py-3"><StatusPill status={code.status} /></td>
                          <td className="px-4 py-3 text-slate-500 text-xs">{new Date(code.expires_at).toLocaleDateString()}</td>
                          <td className="px-4 py-3 text-slate-500 text-xs">{code.claimed_at ? new Date(code.claimed_at).toLocaleDateString() : '—'}</td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              {code.status !== 'revoked' && (
                                <button
                                  onClick={() => handleRevoke(code)}
                                  disabled={actionLoading === `revoke-${code.id}`}
                                  className="text-slate-400 hover:text-amber-600 cursor-pointer transition-colors disabled:opacity-30 p-1"
                                  title="Revoke code"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                onClick={() => handleDeleteSingle(code)}
                                disabled={actionLoading === `delete-${code.id}`}
                                className="text-slate-400 hover:text-rose-600 cursor-pointer transition-colors disabled:opacity-30 p-1"
                                title="Delete code"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Generate Codes Modal */}
        {showGenerateCodes && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setShowGenerateCodes(false)}>
            <div className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl" onClick={e => e.stopPropagation()}>
              <h3 className="text-lg font-black text-slate-900">Generate Access Codes</h3>
              <p className="text-xs text-slate-500 font-medium">These codes will expire in 2 years. Graduates use them to claim sponsored stores.</p>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Number of codes to generate</label>
                <input
                  type="number" min={1} max={500}
                  value={generateCount}
                  onChange={e => setGenerateCount(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 font-semibold"
                />
              </div>
              <div className="flex gap-2">
                <button onClick={() => setShowGenerateCodes(false)} className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold hover:bg-slate-200 cursor-pointer transition-colors">Cancel</button>
                <button onClick={handleGenerateCodes} disabled={actionLoading === 'generate'} className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer transition-colors shadow-xs disabled:opacity-50">
                  {actionLoading === 'generate' ? 'Generating…' : `Generate ${generateCount}`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Import Graduates Modal (Google Sheet or CSV) */}
        {showImportCSV && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setShowImportCSV(false)}>
            <div className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-lg space-y-4 shadow-2xl" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-black text-slate-900">Import Graduates</h3>
                <div className="flex bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setImportMode('gsheet')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${importMode === 'gsheet' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> Google Sheet
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode('csv')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${importMode === 'csv' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    <Upload className="w-3.5 h-3.5" /> Paste CSV
                  </button>
                </div>
              </div>

              {importMode === 'gsheet' ? (
                <>
                  <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 space-y-1.5">
                    <p className="text-xs font-bold text-emerald-900">Sync from a Google Form / Google Sheet</p>
                    <p className="text-[11px] text-emerald-800/80">
                      Paste your Google Sheet link (including a Google Form response sheet). Make sure Share is set to <strong>"Anyone with the link can view"</strong>. Columns supported: <code className="font-mono font-bold">name, phone, email, course</code>.
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Google Sheet URL</label>
                    <input
                      type="url"
                      value={sheetUrl}
                      onChange={e => setSheetUrl(e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/d/..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => setShowImportCSV(false)} className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold hover:bg-slate-200 cursor-pointer transition-colors">Cancel</button>
                    <button onClick={handleImportGSheet} disabled={actionLoading === 'import-gsheet' || !sheetUrl.trim()} className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer transition-colors shadow-xs disabled:opacity-50">
                      {actionLoading === 'import-gsheet' ? 'Syncing Sheet…' : 'Import from Sheet'}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <p className="text-[11px] text-slate-700 font-mono font-bold">name,phone,email,course</p>
                    <p className="text-[11px] text-slate-500 font-mono">Kofi Mensah,0244123456,kofi@email.com,Computer Science</p>
                    <p className="text-[11px] text-slate-500 font-mono">Ama Boateng,0208765432,,Business Admin</p>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Paste CSV (with header row)</label>
                    <textarea
                      value={csvText}
                      onChange={e => setCsvText(e.target.value)}
                      rows={8}
                      placeholder="name,phone,email,course&#10;Kofi Mensah,0244123456,..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-mono placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 resize-none transition-all"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => setShowImportCSV(false)} className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold hover:bg-slate-200 cursor-pointer transition-colors">Cancel</button>
                    <button onClick={handleImportCSV} disabled={actionLoading === 'import' || !csvText.trim()} className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer transition-colors shadow-xs disabled:opacity-50">
                      {actionLoading === 'import' ? 'Importing…' : 'Import Graduates'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}
