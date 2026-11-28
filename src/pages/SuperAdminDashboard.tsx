import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { saApi, type SAStore, type SAStats } from '../lib/saApi';
import {
  Store, CreditCard, TrendingUp, AlertCircle, Package, ArrowUpRight,
  RefreshCw, CheckCircle, PauseCircle, PlayCircle, Layers
} from 'lucide-react';

export function SuperAdminDashboard() {
  const [stores, setStores] = useState<SAStore[]>([]);
  const [stats, setStats] = useState<SAStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [storesData, statsData] = await Promise.all([
        saApi.getStores(),
        saApi.getStats().catch(() => null),
      ]);
      setStores(storesData);
      if (statsData) {
        setStats(statsData);
      } else {
        const total = storesData.length;
        const active = storesData.filter(s => s.subscription_status === 'active').length;
        const trialing = storesData.filter(s => s.subscription_status === 'trialing').length;
        const expired = storesData.filter(s => !s.subscription_status || (s.subscription_status !== 'active' && s.subscription_status !== 'trialing')).length;
        const onHold = storesData.filter(s => s.on_hold).length;
        const totalProducts = storesData.reduce((acc, s) => acc + (s.product_count || 0), 0);
        setStats({
          total_stores: total,
          active_stores: active,
          trialing_stores: trialing,
          expired_stores: expired,
          on_hold_stores: onHold,
          total_products: totalProducts,
          total_categories: 0,
        });
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleHold = async (store: SAStore) => {
    setActionLoading(store.id);
    try {
      const updated = await saApi.updateStore(store.id, { on_hold: !store.on_hold });
      setStores(prev => prev.map(s => s.id === store.id ? { ...s, ...updated } : s));
      loadData();
    } catch (err: any) {
      alert(`Error updating store: ${err.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  const statCards = [
    { label: 'Total Stores', value: stats?.total_stores ?? stores.length, icon: Store, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
    { label: 'Active Subscriptions', value: stats?.active_stores ?? 0, icon: CreditCard, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
    { label: 'On Trial', value: stats?.trialing_stores ?? 0, icon: TrendingUp, color: 'text-blue-700 bg-blue-50 border-blue-200' },
    { label: 'Expired / Inactive', value: stats?.expired_stores ?? 0, icon: AlertCircle, color: 'text-rose-700 bg-rose-50 border-rose-200' },
    { label: 'Stores on Hold', value: stats?.on_hold_stores ?? 0, icon: PauseCircle, color: 'text-amber-700 bg-amber-50 border-amber-200' },
    { label: 'Catalog Products', value: stats?.total_products ?? 0, icon: Package, color: 'text-purple-700 bg-purple-50 border-purple-200' },
  ];

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight font-display">Super Admin Dashboard</h1>
          <p className="text-slate-500 text-xs mt-1">Live database synchronization and control center</p>
        </div>
        <button
          onClick={loadData}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 hover:bg-slate-50 text-xs font-semibold shadow-xs transition-all cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Live Data
        </button>
      </div>

      {/* Stat Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-28 bg-white rounded-2xl animate-pulse border border-slate-200/80 shadow-xs" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-slate-300 transition-all">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{card.label}</span>
                  <div className={`w-8 h-8 rounded-xl border flex items-center justify-center ${card.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <span className="text-3xl font-black text-slate-900 font-display">{card.value}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmed Institution Revenue (only counts Paid ledger entries) */}
      {!loading && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-emerald-700" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Confirmed Institution Revenue (Paid)</p>
              <p className="text-2xl font-black text-slate-900 font-display">
                GH₵{(stats?.confirmed_cartsy_revenue ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-slate-500">
                {stats?.paid_ledger_count ?? 0} confirmed paid · GH₵{(stats?.pending_ledger_revenue ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} unpaid/pending
              </p>
            </div>
          </div>
          <Link
            to="/ledger"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
          >
            Manage Revenue Ledger <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* On Hold Alert if any */}
      {(stats?.on_hold_stores || 0) > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-5 py-4 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <p className="text-xs text-amber-800 font-semibold">
            {stats?.on_hold_stores} store{(stats?.on_hold_stores || 0) > 1 ? 's are' : ' is'} currently on hold and blocked from accessing their merchant admin.
          </p>
          <Link to="/stores" className="ml-auto text-xs font-bold text-amber-800 hover:underline flex items-center gap-1">
            Manage Stores <ArrowUpRight className="w-3 h-3" />
          </Link>
        </div>
      )}

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/stores"
          className="p-5 rounded-2xl bg-white border border-slate-200/80 hover:border-slate-300 shadow-xs transition-all group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <Store className="w-5 h-5 text-emerald-700" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-slate-800 transition-colors" />
          </div>
          <h3 className="font-bold text-slate-900 text-base">Store Management</h3>
          <p className="text-xs text-slate-500 mt-1">Activate, hold, extend trials, or edit store attributes directly in the database.</p>
        </Link>

        <Link
          to="/payments"
          className="p-5 rounded-2xl bg-white border border-slate-200/80 hover:border-slate-300 shadow-xs transition-all group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-blue-700" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-slate-800 transition-colors" />
          </div>
          <h3 className="font-bold text-slate-900 text-base">Payment Records</h3>
          <p className="text-xs text-slate-500 mt-1">Inspect Paystack codes, manual receipts, and link offline subscriptions.</p>
        </Link>

        <Link
          to="/settings"
          className="p-5 rounded-2xl bg-white border border-slate-200/80 hover:border-slate-300 shadow-xs transition-all group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center">
              <Layers className="w-5 h-5 text-purple-700" />
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-slate-800 transition-colors" />
          </div>
          <h3 className="font-bold text-slate-900 text-base">Platform Settings</h3>
          <p className="text-xs text-slate-500 mt-1">Toggle Paystack live/test modes, configure pricing, trials, and support details.</p>
        </Link>
      </div>

      {/* Recent Stores Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">All Registered Stores</h2>
            <p className="text-xs text-slate-500">Directly connected to PostgreSQL</p>
          </div>
          <Link to="/stores" className="text-xs text-emerald-700 hover:underline flex items-center gap-1 font-semibold">
            View & Edit All ({stores.length}) <ArrowUpRight className="w-3 h-3" />
          </Link>
        </div>
        <div className="divide-y divide-slate-100">
          {loading ? (
            [...Array(5)].map((_, i) => (
              <div key={i} className="px-6 py-4 flex items-center gap-4 animate-pulse">
                <div className="w-10 h-10 rounded-xl bg-slate-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 bg-slate-100 rounded w-1/3" />
                  <div className="h-2 bg-slate-100 rounded w-1/4" />
                </div>
              </div>
            ))
          ) : stores.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs">No stores registered in the database yet.</div>
          ) : (
            stores.slice(0, 8).map((store) => (
              <div key={store.id} className="px-6 py-4 flex items-center gap-4 hover:bg-slate-50/70 transition-all">
                <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center flex-shrink-0">
                  <Store className="w-4 h-4 text-slate-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-slate-900 truncate">{store.business_name}</p>
                    {store.on_hold && (
                      <span className="text-[9px] font-black text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                        HOLD
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    /{store.slug} {store.owner_email ? `• ${store.owner_email}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className="text-xs text-slate-500 flex items-center gap-1 font-mono">
                    <Package className="w-3.5 h-3.5 text-slate-400" /> {store.product_count}
                  </span>
                  <StatusBadge status={store.subscription_status} onHold={store.on_hold} trialEndsAt={store.trial_ends_at} />
                  <button
                    onClick={() => handleToggleHold(store)}
                    disabled={actionLoading === store.id}
                    title={store.on_hold ? 'Remove hold' : 'Put store on hold'}
                    className={`p-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      store.on_hold
                        ? 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 shadow-xs'
                    }`}
                  >
                    {actionLoading === store.id ? (
                      <div className="w-3.5 h-3.5 border border-current border-t-transparent rounded-full animate-spin" />
                    ) : store.on_hold ? (
                      <PlayCircle className="w-3.5 h-3.5" />
                    ) : (
                      <PauseCircle className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <a
                    href={`http://localhost:5173/store/${store.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-all shadow-xs"
                    title="Open Storefront"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function StatusBadge({
  status,
  onHold,
  trialEndsAt,
}: {
  status: string | null;
  onHold?: boolean;
  trialEndsAt?: string | null;
}) {
  const isTrialExpired = status === 'trialing' && trialEndsAt ? new Date(trialEndsAt) <= new Date() : false;

  if (onHold) {
    return (
      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
        <PauseCircle className="w-3 h-3" /> Store On Hold
      </span>
    );
  }
  if (status === 'active') {
    return (
      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
        <CheckCircle className="w-3 h-3" /> Live Active
      </span>
    );
  }
  if (status === 'trialing') {
    if (isTrialExpired) {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1">
          <AlertCircle className="w-3 h-3" /> Trial Expired (Offline)
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1">
        <TrendingUp className="w-3 h-3" /> Live Trial
      </span>
    );
  }
  if (status === 'canceled') {
    return (
      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1">
        <PauseCircle className="w-3 h-3" /> Canceled (Offline)
      </span>
    );
  }
  if (status === 'past_due' || status === 'unpaid') {
    return (
      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
        <AlertCircle className="w-3 h-3" /> Payment Due (Offline)
      </span>
    );
  }
  return <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">Offline</span>;
}
