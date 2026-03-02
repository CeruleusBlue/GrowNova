'use client';
import { useState, useEffect } from 'react';
import api from '../../lib/api';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';

function KPICard({ icon, label, value, sub, color = 'brand', trend }) {
    const colors = {
        brand: 'from-brand-600/20 to-brand-500/10 border-brand-500/30 text-brand-300',
        green: 'from-emerald-600/20 to-emerald-500/10 border-emerald-500/30 text-emerald-300',
        red: 'from-red-600/20 to-red-500/10 border-red-500/30 text-red-300',
        yellow: 'from-amber-600/20 to-amber-500/10 border-amber-500/30 text-amber-300',
        blue: 'from-blue-600/20 to-blue-500/10 border-blue-500/30 text-blue-300',
    };
    return (
        <div className={`stat-card bg-gradient-to-br border ${colors[color]} animate-fade-in`}>
            <div className="flex items-start justify-between">
                <div>
                    <p className="text-slate-400 text-xs font-medium uppercase tracking-wider">{label}</p>
                    <p className="text-2xl font-bold text-white mt-1">{value}</p>
                    {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
                </div>
                <span className="text-3xl opacity-80">{icon}</span>
            </div>
            {trend !== undefined && (
                <div className={`flex items-center gap-1 text-xs font-medium ${trend >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    <span>{trend >= 0 ? '↑' : '↓'}</span>
                    <span>{Math.abs(trend)}% vs yesterday</span>
                </div>
            )}
        </div>
    );
}

const STATUS_BADGE = {
    paid: 'badge-green', sent: 'badge-blue', overdue: 'badge-red', draft: 'badge-yellow', cancelled: 'badge-purple',
};

const MOCK_CHART = [
    { day: 'Mon', sales: 12400 }, { day: 'Tue', sales: 18900 }, { day: 'Wed', sales: 8700 },
    { day: 'Thu', sales: 22000 }, { day: 'Fri', sales: 31000 }, { day: 'Sat', sales: 25400 }, { day: 'Sun', sales: 9800 },
];

export default function DashboardPage() {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get('/api/business/dashboard')
            .then(r => r.json())
            .then(d => { if (d.success) setStats(d.data); })
            .catch(() => { })
            .finally(() => setLoading(false));
    }, []);

    const fmt = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

    if (loading) return (
        <div className="flex items-center justify-center h-64">
            <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
    );

    const k = stats?.kpis || {};

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="section-title">Dashboard 📊</h1>
                    <p className="section-subtitle">
                        {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                    </p>
                </div>
                <div className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm font-medium">
                    <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
                    Live
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <KPICard icon="💰" label="Sales Today" value={fmt(k.salesToday)} color="green" />
                <KPICard icon="📈" label="Sales This Month" value={fmt(k.salesThisMonth)} sub={`${k.invoicesThisMonth || 0} invoices`} color="brand" />
                <KPICard icon="⏳" label="Pending Dues" value={fmt(k.pendingDues)} sub={`${k.pendingInvoices || 0} invoices`} color="red" />
                <KPICard icon="📦" label="Inventory Value" value={fmt(k.inventoryValue)} sub={`${k.totalProducts || 0} products`} color="blue" />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <KPICard icon="⚠️" label="Low Stock Items" value={k.lowStockItems || 0} color="yellow" />
                <KPICard icon="💸" label="Expenses (Month)" value={fmt(k.expensesThisMonth)} color="red" />
                <KPICard icon="🔔" label="Active Alerts" value={k.unresolvedAlerts || 0} color="yellow" />
                <KPICard icon="🏭" label="Products Active" value={k.totalProducts || 0} color="brand" />
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Sales Chart */}
                <div className="card lg:col-span-2">
                    <h3 className="font-semibold text-white mb-4">Weekly Sales Trend</h3>
                    <ResponsiveContainer width="100%" height={200}>
                        <AreaChart data={MOCK_CHART}>
                            <defs>
                                <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#6c3cef" stopOpacity={0.4} />
                                    <stop offset="100%" stopColor="#6c3cef" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                            <XAxis dataKey="day" stroke="#475569" tick={{ fontSize: 11 }} />
                            <YAxis stroke="#475569" tick={{ fontSize: 11 }} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                            <Tooltip contentStyle={{ background: '#1a1a3a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', color: '#f1f5f9' }}
                                formatter={v => [`₹${v.toLocaleString('en-IN')}`, 'Sales']} />
                            <Area type="monotone" dataKey="sales" stroke="#6c3cef" fill="url(#salesGrad)" strokeWidth={2} />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>

                {/* Quick Stats */}
                <div className="card space-y-4">
                    <h3 className="font-semibold text-white">Quick Insights</h3>
                    {[
                        { label: 'Net Revenue (Month)', value: fmt((k.salesThisMonth || 0) - (k.expensesThisMonth || 0)), positive: true },
                        { label: 'Avg Invoice Value', value: k.invoicesThisMonth ? fmt(k.salesThisMonth / k.invoicesThisMonth) : '—', positive: true },
                        { label: 'Collection Rate', value: k.pendingInvoices && k.invoicesThisMonth ? `${(((k.invoicesThisMonth - k.pendingInvoices) / k.invoicesThisMonth) * 100).toFixed(0)}%` : '—', positive: true },
                    ].map(({ label, value, positive }) => (
                        <div key={label} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                            <span className="text-slate-400 text-sm">{label}</span>
                            <span className={`font-semibold text-sm ${positive ? 'text-emerald-400' : 'text-red-400'}`}>{value}</span>
                        </div>
                    ))}
                    <div className="pt-2">
                        <p className="text-xs text-slate-500 mb-2 font-medium">GST GSTR-3B due</p>
                        <p className="text-sm font-semibold text-brand-300">
                            20th {new Date(new Date().getFullYear(), new Date().getMonth() + 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' })}
                        </p>
                    </div>
                </div>
            </div>

            {/* Recent Invoices */}
            <div className="card">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-white">Recent Invoices</h3>
                    <a href="/dashboard/invoices" className="text-xs text-brand-400 hover:text-brand-300">View all →</a>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr>
                                {['Invoice #', 'Customer', 'Amount', 'Status', 'Date'].map(h => (
                                    <th key={h} className="table-header text-left">{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {(stats?.recentInvoices || []).length === 0 ? (
                                <tr><td colSpan={5} className="text-center py-8 text-slate-500">No invoices yet. Create your first invoice!</td></tr>
                            ) : (
                                stats.recentInvoices.map(inv => (
                                    <tr key={inv.id} className="table-row">
                                        <td className="table-cell font-medium text-brand-300 font-mono text-xs">{inv.invoice_number}</td>
                                        <td className="table-cell text-slate-300">{inv.customer_name}</td>
                                        <td className="table-cell font-semibold">{fmt(inv.total_amount)}</td>
                                        <td className="table-cell"><span className={STATUS_BADGE[inv.status] || 'badge-purple'}>{inv.status}</span></td>
                                        <td className="table-cell text-slate-400 text-xs">{new Date(inv.created_at).toLocaleDateString('en-IN')}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
