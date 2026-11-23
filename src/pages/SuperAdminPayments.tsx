import { useEffect, useState } from 'react';
import { saApi, type SAPayment, type SAStore } from '../lib/saApi';
import {
  CreditCard, RefreshCw, CheckCircle, Clock, XCircle,
  PlusCircle, Copy, Check, ShieldAlert, ArrowUpRight
} from 'lucide-react';

function PaymentStatusBadge({ status }: { status: string | null }) {
  if (status === 'active') {
    return (
      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1 w-fit">
        <CheckCircle className="w-3 h-3" /> Active Paid
      </span>
    );
  }
  if (status === 'trialing') {
    return (
      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1 w-fit">
        <Clock className="w-3 h-3" /> In Trial
      </span>
    );
  }
  if (status === 'canceled') {
    return (
      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1 w-fit">
        <XCircle className="w-3 h-3" /> Canceled
      </span>
    );
  }
  return (
    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 w-fit">
      {status || 'Unpaid'}
    </span>
  );
}

export function SuperAdminPayments() {
  const [payments, setPayments] = useState<SAPayment[]>([]);
  const [stores, setStores] = useState<SAStore[]>([]);
  const [monthlyPrice, setMonthlyPrice] = useState<number>(200);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [copiedRef, setCopiedRef] = useState<string | null>(null);

  // Manual payment modal
  const [showModal, setShowModal] = useState(false);
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [txnRef, setTxnRef] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subStatus, setSubStatus] = useState('active');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' } | null>(null);

  const load = () => {
    setLoading(true);
    Promise.all([
      saApi.getPayments(),
      saApi.getStores(),
      saApi.getSettings().catch(() => ({})),
    ])
      .then(([payData, storeData, settingsData]) => {
        setPayments(payData);
        setStores(storeData);
        const rawSettings = settingsData as Record<string, string>;
        if (rawSettings && rawSettings['monthly_subscription_price']) {
          const p = Number(rawSettings['monthly_subscription_price']);
          if (!isNaN(p) && p > 0) setMonthlyPrice(p);
        }
      })
      .catch(err => showToast(`Failed to load payment records: ${err.message}`, 'err'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const showToast = (msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedRef(text);
    setTimeout(() => setCopiedRef(null), 2000);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStoreId || !txnRef.trim()) {
      showToast('Store and transaction reference are required', 'err');
      return;
    }

    setSubmitting(true);
    try {
      await saApi.recordPayment({
        store_id: selectedStoreId,
        transaction_reference: txnRef.trim(),
        subscription_code: subCode.trim() || undefined,
        subscription_status: subStatus,
      });

      showToast('Payment record updated in database!', 'ok');
      setShowModal(false);
      setSelectedStoreId('');
      setTxnRef('');
      setSubCode('');
      load();
    } catch (err: any) {
      showToast(err.message || 'Failed to record payment', 'err');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStatusChange = async (storeId: string, newStatus: string) => {
    try {
      await saApi.updateStore(storeId, { subscription_status: newStatus });
      showToast(`Subscription status updated to ${newStatus}`, 'ok');
      load();
    } catch (err: any) {
      showToast(`Error: ${err.message}`, 'err');
    }
  };

  const filtered = payments.filter(p => {
    const q = search.toLowerCase();
    const matchSearch =
      p.business_name.toLowerCase().includes(q) ||
      (p.owner_email || '').toLowerCase().includes(q) ||
      (p.paystack_transaction_reference || '').toLowerCase().includes(q) ||
      (p.paystack_subscription_code || '').toLowerCase().includes(q);

    if (statusFilter === 'all') return matchSearch;
    if (statusFilter === 'active') return matchSearch && p.subscription_status === 'active';
    if (statusFilter === 'trialing') return matchSearch && p.subscription_status === 'trialing';
    if (statusFilter === 'canceled') return matchSearch && p.subscription_status === 'canceled';
    return matchSearch;
  });

  const activeCount = payments.filter(p => p.subscription_status === 'active').length;
  const totalRevenue = `GHS ${(activeCount * monthlyPrice).toLocaleString()}`;

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 text-white text-xs font-bold px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 ${
            toast.type === 'ok' ? 'bg-slate-900' : 'bg-rose-600'
          }`}
        >
          {toast.type === 'ok' ? <CheckCircle className="w-4 h-4 text-emerald-400" /> : <ShieldAlert className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight font-display">Payments & Subscriptions</h1>
          <p className="text-slate-500 text-xs mt-1">Live Paystack transactions and manual billing records</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 rounded-xl text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
          >
            <PlusCircle className="w-4 h-4" /> Record Payment
          </button>
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 hover:bg-slate-50 text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Paid Stores</p>
          <p className="text-3xl font-black text-emerald-700 font-display">{activeCount}</p>
          <p className="text-xs text-slate-500 mt-1">Active subscriptions in database</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Monthly Run Rate</p>
          <p className="text-3xl font-black text-slate-900 font-display">{totalRevenue}</p>
          <p className="text-xs text-slate-500 mt-1">GHS {monthlyPrice} × {activeCount} paying merchants</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Recorded Transactions</p>
          <p className="text-3xl font-black text-slate-900 font-display">{payments.length}</p>
          <p className="text-xs text-slate-500 mt-1">With transaction reference or active billing</p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          placeholder="Search by store name, email, or transaction reference..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 placeholder:text-slate-400 text-xs outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 shadow-xs transition-all"
        />
        <div className="flex items-center gap-1.5">
          {['all', 'active', 'trialing', 'canceled'].map(f => (
            <button
              key={f}
              onClick={() => setStatusFilter(f)}
              className={`px-3 py-2 rounded-xl text-xs font-bold capitalize transition-all ${
                statusFilter === f
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 shadow-xs'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70">
                <th className="px-5 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">Store</th>
                <th className="px-5 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">Owner Email</th>
                <th className="px-5 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                <th className="px-5 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">Paystack Reference</th>
                <th className="px-5 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                [...Array(4)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {[...Array(5)].map((_, j) => (
                      <td key={j} className="px-5 py-4"><div className="h-3 bg-slate-100 rounded w-3/4" /></td>
                    ))}
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-16 text-center text-slate-400 text-xs">
                    <CreditCard className="w-10 h-10 mx-auto mb-3 opacity-30 text-slate-300" />
                    No payment records found.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.store_id} className="hover:bg-slate-50/70 transition-all">
                    <td className="px-5 py-4">
                      <p className="text-sm font-bold text-slate-900">{p.business_name}</p>
                      <a
                        href={`http://localhost:5173/store/${p.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-emerald-700 hover:underline flex items-center gap-1 font-mono"
                      >
                        /{p.slug} <ArrowUpRight className="w-3 h-3" />
                      </a>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-600">{p.owner_email || '—'}</td>
                    <td className="px-5 py-4">
                      <PaymentStatusBadge status={p.subscription_status} />
                    </td>
                    <td className="px-5 py-4">
                      {p.paystack_transaction_reference ? (
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-slate-700 bg-slate-100 px-2 py-1 rounded-md border border-slate-200">
                            {p.paystack_transaction_reference}
                          </span>
                          <button
                            onClick={() => handleCopy(p.paystack_transaction_reference!)}
                            title="Copy reference"
                            className="text-slate-400 hover:text-slate-700 transition-colors"
                          >
                            {copiedRef === p.paystack_transaction_reference ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">No ref logged</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        {p.subscription_status !== 'active' ? (
                          <button
                            onClick={() => handleQuickStatusChange(p.store_id, 'active')}
                            className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold hover:bg-emerald-100 transition-all"
                          >
                            Mark Active
                          </button>
                        ) : (
                          <button
                            onClick={() => handleQuickStatusChange(p.store_id, 'canceled')}
                            className="px-3 py-1 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100 transition-all"
                          >
                            Cancel Sub
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <CreditCard className="w-5 h-5 text-emerald-700" />
                <h3 className="text-lg font-bold text-slate-900 font-display">Record Manual Payment</h3>
              </div>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700">✕</button>
            </div>

            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase">Select Merchant Store</label>
                <select
                  value={selectedStoreId}
                  onChange={(e) => setSelectedStoreId(e.target.value)}
                  required
                  className="w-full mt-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900 text-xs outline-none focus:bg-white focus:border-emerald-500"
                >
                  <option value="">-- Choose a store --</option>
                  {stores.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.business_name} ({s.slug}) — {s.subscription_status || 'unpaid'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase">Transaction Reference</label>
                <input
                  type="text"
                  placeholder="e.g., T1234567890 or Momo-Ref-XYZ"
                  value={txnRef}
                  onChange={(e) => setTxnRef(e.target.value)}
                  required
                  className="w-full mt-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900 text-xs outline-none focus:bg-white focus:border-emerald-500 font-mono"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase">Paystack Subscription Code (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g., SUB_12345678"
                  value={subCode}
                  onChange={(e) => setSubCode(e.target.value)}
                  className="w-full mt-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900 text-xs outline-none focus:bg-white focus:border-emerald-500 font-mono"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase">Set Status to</label>
                <select
                  value={subStatus}
                  onChange={(e) => setSubStatus(e.target.value)}
                  className="w-full mt-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900 text-xs outline-none focus:bg-white focus:border-emerald-500"
                >
                  <option value="active">Active Paid (Store Live)</option>
                  <option value="trialing">Trialing (Live for Trial Duration)</option>
                  <option value="canceled">Canceled (Offline)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
                >
                  {submitting ? 'Saving...' : 'Save Payment Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
