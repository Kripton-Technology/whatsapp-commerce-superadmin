import { useEffect, useState } from 'react';
import { saApi, type SALedgerEntry, type SAInstitution } from '../lib/saApi';
import {
  DollarSign, RefreshCw, CheckCircle, Clock, Filter,
  TrendingUp, Building2, Calendar, AlertCircle
} from 'lucide-react';

function Toast({ msg, type, onClose }: { msg: string; type: 'ok' | 'err'; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 3500); return () => clearTimeout(t); }, [onClose]);
  return (
    <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl text-sm font-semibold border animate-in fade-in slide-in-from-bottom-2 ${type === 'ok' ? 'bg-white border-emerald-200 text-emerald-800 shadow-emerald-500/5' : 'bg-white border-rose-200 text-rose-800 shadow-rose-500/5'}`}>
      {type === 'ok' ? <CheckCircle className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-rose-600" />}
      {msg}
    </div>
  );
}

export function SuperAdminLedger() {
  const [entries, setEntries] = useState<SALedgerEntry[]>([]);
  const [institutions, setInstitutions] = useState<SAInstitution[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' } | null>(null);

  const [filterStatus, setFilterStatus] = useState('');
  const [filterInstitution, setFilterInstitution] = useState('');

  // Generate form
  const [showGenerate, setShowGenerate] = useState(false);
  const [periodStart, setPeriodStart] = useState(() => {
    const d = new Date(); d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [periodEnd, setPeriodEnd] = useState(() => {
    const d = new Date(); d.setMonth(d.getMonth() + 1); d.setDate(0);
    return d.toISOString().slice(0, 10);
  });

  const showToast = (msg: string, type: 'ok' | 'err' = 'ok') => setToast({ msg, type });

  const load = async () => {
    setLoading(true);
    try {
      const params: { status?: string; institution_id?: string } = {};
      if (filterStatus) params.status = filterStatus;
      if (filterInstitution) params.institution_id = filterInstitution;
      const [data, instData] = await Promise.all([
        saApi.getLedger(params),
        saApi.getInstitutions().catch(() => [] as SAInstitution[]),
      ]);
      setEntries(data);
      setInstitutions(instData);
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [filterStatus, filterInstitution]);

  const handlePay = async (entry: SALedgerEntry) => {
    if (!confirm(`Confirm that ${entry.institution_name || 'this institution'} has paid GH₵${Number(entry.amount_total).toFixed(2)}? This will count toward Dashboard revenue.`)) return;
    setActionLoading(`pay-${entry.id}`);
    try {
      const updated = await saApi.payLedgerEntry(entry.id);
      setEntries(prev => prev.map(e => e.id === entry.id ? { ...e, ...updated } : e));
      showToast('Payment confirmed — added to Dashboard revenue');
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setActionLoading(null);
    }
  };

  const handleUnpay = async (entry: SALedgerEntry) => {
    if (!confirm(`Mark this entry for ${entry.institution_name || 'institution'} as Unpaid? It will be removed from Dashboard revenue.`)) return;
    setActionLoading(`unpay-${entry.id}`);
    try {
      const updated = await saApi.unpayLedgerEntry(entry.id);
      setEntries(prev => prev.map(e => e.id === entry.id ? { ...e, ...updated } : e));
      showToast('Marked as unpaid');
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setActionLoading(null);
    }
  };

  const handleGenerate = async () => {
    setActionLoading('generate');
    try {
      const result = await saApi.generateLedger(periodStart, periodEnd);
      showToast(`Generated ${result.created} ledger entries for ${result.total_stores} stores`);
      setShowGenerate(false);
      await load();
    } catch (e: any) {
      showToast(e.message, 'err');
    } finally {
      setActionLoading(null);
    }
  };

  const totalPending = entries.filter(e => e.status === 'pending').reduce((a, e) => a + Number(e.amount_total), 0);
  const totalPaid = entries.filter(e => e.status === 'paid').reduce((a, e) => a + Number(e.amount_cartsy), 0);
  const totalGross = entries.filter(e => e.status === 'paid').reduce((a, e) => a + Number(e.amount_total), 0);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}

      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Revenue Ledger</h1>
          <p className="text-sm text-slate-500 mt-1 font-medium">Track institution revenue splits and payment status</p>
        </div>
        <button
          onClick={() => setShowGenerate(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-all cursor-pointer shadow-xs"
        >
          <Calendar className="w-4 h-4 text-emerald-400" /> Generate Period
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Unpaid / Pending', value: `GH₵${totalPending.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-100' },
          { label: 'Confirmed Cartsy Revenue', value: `GH₵${totalPaid.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, icon: CheckCircle, color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-100' },
          { label: 'Confirmed Gross (Paid)', value: `GH₵${totalGross.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, icon: TrendingUp, color: 'text-indigo-600', bg: 'bg-indigo-50 border-indigo-100' },
        ].map(s => (
          <div key={s.label} className="bg-white border border-slate-200/80 rounded-2xl p-5 flex items-center gap-4 shadow-xs">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center border ${s.bg}`}>
              <s.icon className={`w-5 h-5 ${s.color}`} />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-semibold">{s.label}</p>
              <p className="text-xl font-black text-slate-900">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap items-center">
        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-xs">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="bg-transparent text-xs text-slate-700 font-semibold focus:outline-none cursor-pointer"
          >
            <option value="">All Statuses</option>
            <option value="pending">Unpaid / Pending</option>
            <option value="paid">Paid</option>
          </select>
        </div>
        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-xs">
          <Building2 className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={filterInstitution}
            onChange={e => setFilterInstitution(e.target.value)}
            className="bg-transparent text-xs text-slate-700 font-semibold focus:outline-none cursor-pointer"
          >
            <option value="">All Institutions</option>
            {institutions.map(i => (
              <option key={i.id} value={i.id}>{i.name}</option>
            ))}
          </select>
        </div>
        <button onClick={load} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-600 hover:text-slate-900 font-bold cursor-pointer transition-colors shadow-xs hover:bg-slate-50 disabled:opacity-50">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-12 text-center text-slate-400 font-medium">Loading ledger…</div>
        ) : entries.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <DollarSign className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-slate-500 text-sm font-medium">No ledger entries found. Generate a period to create entries.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80">
                  {['Institution', 'Store', 'Period', 'Gross', 'Cartsy', 'School', 'Status', ''].map(h => (
                    <th key={h} className="px-5 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map(entry => (
                  <tr key={entry.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-4 font-bold text-slate-900 text-xs">{entry.institution_name || entry.institution_id.slice(0, 8)}</td>
                    <td className="px-5 py-4 text-slate-600 text-xs font-medium">{entry.business_name || entry.store_id?.slice(0, 8) || '—'}</td>
                    <td className="px-5 py-4 text-slate-500 text-xs font-medium">
                      {new Date(entry.period_start).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                      {' – '}
                      {new Date(entry.period_end).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })}
                    </td>
                    <td className="px-5 py-4 text-slate-700 text-xs font-mono font-semibold">GH₵{Number(entry.amount_total).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="px-5 py-4 text-slate-600 text-xs font-mono font-semibold">GH₵{Number(entry.amount_cartsy).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="px-5 py-4 text-emerald-700 text-xs font-mono font-bold">GH₵{Number(entry.amount_institution).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${entry.status === 'paid' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                        {entry.status === 'paid' ? <CheckCircle className="w-3 h-3 text-emerald-600" /> : <Clock className="w-3 h-3 text-amber-600" />}
                        {entry.status === 'paid' ? 'Paid' : 'Unpaid'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-2 justify-end">
                        {entry.status === 'pending' ? (
                          <button
                            onClick={() => handlePay(entry)}
                            disabled={actionLoading === `pay-${entry.id}`}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors disabled:opacity-30"
                          >
                            {actionLoading === `pay-${entry.id}` ? 'Saving…' : 'Confirm Paid'}
                          </button>
                        ) : (
                          <>
                            {entry.paid_at && (
                              <span className="text-[11px] text-slate-400 font-medium">{new Date(entry.paid_at).toLocaleDateString()}</span>
                            )}
                            <button
                              onClick={() => handleUnpay(entry)}
                              disabled={actionLoading === `unpay-${entry.id}`}
                              className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold cursor-pointer transition-colors disabled:opacity-30"
                            >
                              {actionLoading === `unpay-${entry.id}` ? 'Saving…' : 'Unpaid'}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Generate Modal */}
      {showGenerate && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setShowGenerate(false)}>
          <div className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-black text-slate-900">Generate Ledger Entries</h3>
            <p className="text-xs text-slate-500 font-medium">Creates pending ledger entries for all sponsored stores with active access codes in this period.</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Period Start</label>
                <input type="date" value={periodStart} onChange={e => setPeriodStart(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 font-medium" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Period End</label>
                <input type="date" value={periodEnd} onChange={e => setPeriodEnd(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 font-medium" />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button onClick={() => setShowGenerate(false)} className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold hover:bg-slate-200 cursor-pointer transition-colors">Cancel</button>
              <button onClick={handleGenerate} disabled={actionLoading === 'generate'} className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer transition-colors shadow-xs disabled:opacity-50">
                {actionLoading === 'generate' ? 'Generating…' : 'Generate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
