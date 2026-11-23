import { useEffect, useState, useMemo } from 'react';
import {
  saApi,
  type SAGraduate,
  type SAInstitution,
} from '../lib/saApi';
import {
  GraduationCap, Store, Users, Search, RefreshCw, CheckCircle, 
  Clock, AlertTriangle, ExternalLink, Copy, Check, Filter, 
  Download, Building2, Phone, Mail
} from 'lucide-react';

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; class: string }> = {
    redeemed: { label: 'Store Active', class: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    issued: { label: 'Unclaimed', class: 'bg-blue-50 text-blue-700 border-blue-200' },
    expired: { label: 'Expired', class: 'bg-amber-50 text-amber-700 border-amber-200' },
    revoked: { label: 'Revoked', class: 'bg-rose-50 text-rose-700 border-rose-200' },
  };
  const config = map[status] || { label: status, class: 'bg-slate-100 text-slate-600 border-slate-200' };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${config.class}`}>
      {config.label}
    </span>
  );
}

export function SuperAdminGraduates() {
  const [graduates, setGraduates] = useState<SAGraduate[]>([]);
  const [institutions, setInstitutions] = useState<SAInstitution[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' } | null>(null);
  const [selectedGrad, setSelectedGrad] = useState<SAGraduate | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const showToast = (msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [gradsData, instData] = await Promise.all([
        saApi.getGraduates(),
        saApi.getInstitutions().catch(() => []),
      ]);
      setGraduates(gradsData);
      setInstitutions(instData);
    } catch (err: any) {
      console.error('[Graduates] Error loading data:', err);
      showToast(err.message || 'Failed to load graduates list.', 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleRevoke = async (id: string, code: string) => {
    if (!confirm(`Are you sure you want to revoke access code "${code}"?`)) return;
    setRevokingId(id);
    try {
      await saApi.revokeAccessCode(id);
      showToast(`Access code ${code} revoked.`, 'ok');
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to revoke code.', 'err');
    } finally {
      setRevokingId(null);
    }
  };

  // Filtered dataset
  const filtered = useMemo(() => {
    return graduates.filter(g => {
      // Institution filter
      if (selectedInstitutionId !== 'all' && g.institution_id !== selectedInstitutionId) {
        return false;
      }
      // Status filter
      if (statusFilter !== 'all' && g.status !== statusFilter) {
        return false;
      }
      // Search term
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesCode = g.code.toLowerCase().includes(q);
        const matchesName = (g.graduate_name || '').toLowerCase().includes(q);
        const matchesEmail = (g.graduate_email || '').toLowerCase().includes(q);
        const matchesPhone = (g.graduate_phone || '').toLowerCase().includes(q);
        const matchesStore = (g.store_name || '').toLowerCase().includes(q);
        const matchesSlug = (g.store_slug || '').toLowerCase().includes(q);
        const matchesOwner = (g.owner_email || '').toLowerCase().includes(q);
        const matchesInst = (g.institution_name || '').toLowerCase().includes(q);
        const matchesCourse = (g.course || '').toLowerCase().includes(q);
        return matchesCode || matchesName || matchesEmail || matchesPhone || matchesStore || matchesSlug || matchesOwner || matchesInst || matchesCourse;
      }
      return true;
    });
  }, [graduates, selectedInstitutionId, statusFilter, searchTerm]);

  // Summary Metrics
  const metrics = useMemo(() => {
    const total = graduates.length;
    const redeemed = graduates.filter(g => g.status === 'redeemed' || g.store_id).length;
    const unclaimed = graduates.filter(g => g.status === 'issued').length;
    const instCount = new Set(graduates.map(g => g.institution_id)).size;
    return { total, redeemed, unclaimed, instCount };
  }, [graduates]);

  // Export to CSV
  const handleExportCSV = () => {
    if (filtered.length === 0) {
      showToast('No records to export', 'err');
      return;
    }
    const headers = [
      'Access Code',
      'Status',
      'Graduate Name',
      'Graduate Email',
      'Graduate Phone',
      'Course',
      'Institution',
      'Cohort',
      'Store Name',
      'Store Slug',
      'Store WhatsApp',
      'Store Owner Email',
      'Claimed At',
      'Expires At',
    ];

    const rows = filtered.map(g => [
      `"${g.code}"`,
      `"${g.status}"`,
      `"${g.graduate_name || ''}"`,
      `"${g.graduate_email || ''}"`,
      `"${g.graduate_phone || ''}"`,
      `"${g.course || ''}"`,
      `"${g.institution_name || ''}"`,
      `"${g.cohort_name || ''} (${g.cohort_year || ''})"`,
      `"${g.store_name || ''}"`,
      `"${g.store_slug || ''}"`,
      `"${g.store_whatsapp || ''}"`,
      `"${g.owner_email || ''}"`,
      `"${g.claimed_at ? new Date(g.claimed_at).toLocaleDateString() : ''}"`,
      `"${g.expires_at ? new Date(g.expires_at).toLocaleDateString() : ''}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `graduates_and_stores_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Graduates CSV exported successfully!', 'ok');
  };

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 text-white text-xs font-bold px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 ${
            toast.type === 'ok' ? 'bg-slate-900' : 'bg-rose-600'
          }`}
        >
          {toast.type === 'ok' ? <CheckCircle className="w-4 h-4 text-emerald-400" /> : <AlertTriangle className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-emerald-700" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight font-display">
                Graduates & Stores Directory
              </h1>
              <p className="text-slate-500 text-xs mt-0.5">
                Monitor all institution graduates, sponsored access codes, and their aligned live WhatsApp storefronts
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-stretch sm:self-auto">
          <button
            onClick={handleExportCSV}
            disabled={loading || filtered.length === 0}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            Export CSV
          </button>
          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Graduates</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-black text-slate-900">{metrics.total}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Registered student access codes</p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Stores Launched</span>
            <Store className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-600">{metrics.redeemed}</p>
          <p className="text-[10px] text-emerald-700/80 mt-0.5">Active stores running on sponsorship</p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Unclaimed Codes</span>
            <Clock className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-2xl font-black text-blue-600">{metrics.unclaimed}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Pending onboarding completion</p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Partner Schools</span>
            <Building2 className="w-4 h-4 text-purple-500" />
          </div>
          <p className="text-2xl font-black text-slate-900">{metrics.instCount}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Institutions with graduates</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by student name, access code, store name, slug, or owner email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs outline-none focus:bg-white focus:border-emerald-500 transition-colors"
            />
          </div>

          {/* Institution Filter Dropdown */}
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={selectedInstitutionId}
              onChange={(e) => setSelectedInstitutionId(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 text-xs font-semibold outline-none focus:bg-white focus:border-emerald-500 cursor-pointer"
            >
              <option value="all">All Institutions ({institutions.length})</option>
              {institutions.map(inst => (
                <option key={inst.id} value={inst.id}>
                  {inst.name}
                </option>
              ))}
            </select>

            {/* Status Filter Dropdown */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 text-xs font-semibold outline-none focus:bg-white focus:border-emerald-500 cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="redeemed">Store Active (Claimed)</option>
              <option value="issued">Unclaimed (Issued)</option>
              <option value="expired">Expired</option>
              <option value="revoked">Revoked</option>
            </select>
          </div>
        </div>

        {/* Filter tags / active counter */}
        <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
          <span>Showing <strong>{filtered.length}</strong> of <strong>{graduates.length}</strong> graduate records</span>
          {(searchTerm || selectedInstitutionId !== 'all' || statusFilter !== 'all') && (
            <button
              onClick={() => { setSearchTerm(''); setSelectedInstitutionId('all'); setStatusFilter('all'); }}
              className="text-emerald-700 hover:underline font-bold text-[11px]"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Main Table / Directory List */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-8 h-8 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-slate-400">Loading directory from database...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <GraduationCap className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-sm font-bold text-slate-700">No graduates found</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {searchTerm || selectedInstitutionId !== 'all' || statusFilter !== 'all'
                ? 'No graduate or store records match your active search filters.'
                : 'No graduate access codes have been generated or imported yet. Create a cohort and generate codes in the Institutions section.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200/80 text-slate-500 uppercase tracking-wider text-[10px] font-bold">
                  <th className="py-3 px-4">Graduate Student</th>
                  <th className="py-3 px-4">Institution & Cohort</th>
                  <th className="py-3 px-4">Access Code</th>
                  <th className="py-3 px-4">Aligned Store</th>
                  <th className="py-3 px-4">Store Owner / User</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((g) => {
                  const hasStore = Boolean(g.store_id && g.store_slug);
                  return (
                    <tr 
                      key={g.id} 
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                      onClick={() => setSelectedGrad(g)}
                    >
                      {/* Graduate Profile */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">
                          {g.graduate_name || <span className="text-slate-400 italic font-normal">Unassigned Student</span>}
                        </div>
                        <div className="flex flex-col text-[11px] text-slate-500 mt-0.5 space-y-0.5">
                          {g.course && (
                            <span className="text-slate-600 font-medium">{g.course}</span>
                          )}
                          {g.graduate_phone && (
                            <span className="flex items-center gap-1 font-mono text-slate-500">
                              <Phone className="w-3 h-3 text-slate-400" /> {g.graduate_phone}
                            </span>
                          )}
                          {g.graduate_email && (
                            <span className="flex items-center gap-1 text-slate-500">
                              <Mail className="w-3 h-3 text-slate-400" /> {g.graduate_email}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Institution & Cohort */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          {g.institution_logo ? (
                            <img src={g.institution_logo} alt={g.institution_name} className="w-6 h-6 rounded-md object-cover border border-slate-200" />
                          ) : (
                            <div className="w-6 h-6 rounded-md bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center font-bold text-[10px]">
                              {g.institution_name?.charAt(0) || 'I'}
                            </div>
                          )}
                          <div>
                            <span className="font-bold text-slate-900 block leading-tight">{g.institution_name}</span>
                            <span className="text-[10px] text-slate-500">
                              {g.cohort_name} ({g.cohort_year})
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Access Code */}
                      <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-1.5">
                          <code className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200 tracking-wider">
                            {g.code}
                          </code>
                          <button
                            onClick={() => handleCopyCode(g.code)}
                            title="Copy code"
                            className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-all cursor-pointer"
                          >
                            {copiedCode === g.code ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        <span className="text-[10px] text-slate-400 block mt-1">
                          {g.claimed_at ? `Claimed ${new Date(g.claimed_at).toLocaleDateString()}` : `Expires ${new Date(g.expires_at).toLocaleDateString()}`}
                        </span>
                      </td>

                      {/* Aligned Store */}
                      <td className="py-3.5 px-4">
                        {hasStore ? (
                          <div className="space-y-0.5">
                            <a
                              href={`http://localhost:5173/store/${g.store_slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="font-bold text-slate-900 hover:text-emerald-700 flex items-center gap-1 group"
                            >
                              <span>{g.store_name}</span>
                              <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-emerald-600" />
                            </a>
                            <span className="text-[10px] font-mono text-slate-400 block">
                              /store/{g.store_slug}
                            </span>
                            {g.store_whatsapp && (
                              <a
                                href={`https://wa.me/${g.store_whatsapp}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-[10px] text-emerald-700 font-semibold hover:underline block"
                              >
                                WhatsApp: {g.store_whatsapp}
                              </a>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center text-[11px] text-slate-400 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-300 mr-1.5" />
                            Not claimed yet
                          </span>
                        )}
                      </td>

                      {/* Store Owner / User Account */}
                      <td className="py-3.5 px-4">
                        {g.owner_email ? (
                          <div>
                            <span className="font-bold text-slate-900 block leading-tight">
                              {g.owner_name || g.owner_email.split('@')[0]}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono block">
                              {g.owner_email}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">
                            Unclaimed account
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center">
                        <StatusBadge status={g.status} />
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          {hasStore && (
                            <a
                              href={`http://localhost:5173/store/${g.store_slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1"
                            >
                              <span>Store</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}

                          {g.status === 'issued' && (
                            <button
                              onClick={() => handleRevoke(g.id, g.code)}
                              disabled={revokingId === g.id}
                              title="Revoke unused code"
                              className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-[11px] font-bold transition-all disabled:opacity-50"
                            >
                              Revoke
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detailed Slide-over Modal when clicking a graduate row */}
      {selectedGrad && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl p-6 space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {selectedGrad.graduate_name || 'Graduate Access Details'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {selectedGrad.institution_name} • {selectedGrad.cohort_name}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedGrad(null)}
                className="text-slate-400 hover:text-slate-700 text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            {/* Profile & Code Details */}
            <div className="space-y-3 text-xs">
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Sponsorship Code</span>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-base font-black text-slate-900 tracking-wider">
                    {selectedGrad.code}
                  </span>
                  <StatusBadge status={selectedGrad.status} />
                </div>
                <div className="text-[11px] text-slate-500 flex justify-between pt-1 border-t border-slate-200">
                  <span>Issued: {new Date(selectedGrad.created_at).toLocaleDateString()}</span>
                  <span>Expires: {new Date(selectedGrad.expires_at).toLocaleDateString()}</span>
                </div>
              </div>

              {/* Aligned Store Info */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Aligned Storefront</span>
                {selectedGrad.store_id ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 text-sm">{selectedGrad.store_name}</span>
                      <a
                        href={`http://localhost:5173/store/${selectedGrad.store_slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-700 font-bold hover:underline flex items-center gap-1"
                      >
                        Visit Store <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <p className="text-slate-500 font-mono text-[11px]">URL: /store/{selectedGrad.store_slug}</p>
                    <p className="text-slate-500">WhatsApp: {selectedGrad.store_whatsapp || 'Not set'}</p>
                    {selectedGrad.store_sponsored_expires_at && (
                      <p className="text-emerald-700 font-semibold text-[11px]">
                        Sponsored until: {new Date(selectedGrad.store_sponsored_expires_at).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-slate-500 italic">This student has not yet created or linked a store with this access code.</p>
                )}
              </div>

              {/* Aligned User Info */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">User Account Details</span>
                {selectedGrad.owner_email ? (
                  <>
                    <p className="text-slate-900 font-bold">{selectedGrad.owner_name || 'Store Admin'}</p>
                    <p className="text-slate-600 font-mono">{selectedGrad.owner_email}</p>
                    {selectedGrad.owner_id && (
                      <p className="text-slate-400 font-mono text-[10px]">User ID: {selectedGrad.owner_id}</p>
                    )}
                  </>
                ) : (
                  <p className="text-slate-500 italic">No user account has claimed this access code yet.</p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setSelectedGrad(null)}
                className="px-4 py-2 bg-slate-900 text-white font-bold text-xs rounded-xl hover:bg-slate-800 transition-all cursor-pointer"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
