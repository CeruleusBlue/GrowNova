'use client';
import { useState, useEffect } from 'react';
import api from '../../../lib/api';

const TYPE_CONFIG = {
    low_stock: { icon: '📦', badge: 'badge-yellow', label: 'Low Stock' },
    payment_due: { icon: '💰', badge: 'badge-red', label: 'Payment Due' },
    gst_reminder: { icon: '🏛️', badge: 'badge-blue', label: 'GST Reminder' },
    daily_summary: { icon: '📊', badge: 'badge-green', label: 'Daily Summary' },
    custom: { icon: '🔔', badge: 'badge-purple', label: 'Custom' },
};

export default function AlertsPage() {
    const [alerts, setAlerts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all'); // all | unresolved | resolved
    const [expanded, setExpanded] = useState(null);

    const load = async () => {
        setLoading(true);
        try {
            const params = filter === 'unresolved' ? '?resolved=false' : filter === 'resolved' ? '?resolved=true' : '';
            const res = await api.get(`/api/alerts${params}`);
            const data = await res.json();
            if (data.success) setAlerts(data.data);
        } catch { }
        setLoading(false);
    };

    useEffect(() => { load(); }, [filter]);

    async function handleResolve(id) {
        try {
            const res = await api.patch(`/api/alerts/${id}/resolve`, {});
            const data = await res.json();
            if (data.success) load();
        } catch { }
    }

    const unresolvedCount = alerts.filter(a => !a.is_resolved).length;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="section-title">Alerts 🔔</h1>
                    <p className="section-subtitle">
                        {unresolvedCount > 0
                            ? <span className="text-amber-400 font-medium">{unresolvedCount} unresolved alert{unresolvedCount !== 1 ? 's' : ''}</span>
                            : <span>All clear! No pending alerts</span>
                        }
                    </p>
                </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex gap-2">
                {['all', 'unresolved', 'resolved'].map(tab => (
                    <button
                        key={tab}
                        onClick={() => setFilter(tab)}
                        className={`px-4 py-2 rounded-xl text-sm font-medium transition-all capitalize ${filter === tab
                                ? 'bg-brand-600 text-white shadow-glow'
                                : 'bg-dark-700 text-slate-400 hover:text-white hover:bg-dark-600'
                            }`}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            {/* Type breakdown */}
            {!loading && alerts.length > 0 && (
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                    {Object.entries(TYPE_CONFIG).map(([type, cfg]) => {
                        const count = alerts.filter(a => a.type === type).length;
                        if (!count) return null;
                        return (
                            <div key={type} className="card py-3 text-center">
                                <span className="text-2xl">{cfg.icon}</span>
                                <p className="text-lg font-bold text-white mt-1">{count}</p>
                                <p className="text-[11px] text-slate-500">{cfg.label}</p>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Alerts List */}
            <div className="space-y-3">
                {loading ? (
                    <div className="flex items-center justify-center py-16">
                        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
                    </div>
                ) : alerts.length === 0 ? (
                    <div className="card text-center py-16">
                        <p className="text-4xl mb-3">🎉</p>
                        <p className="text-white font-semibold">No alerts found</p>
                        <p className="text-slate-500 text-sm mt-1">
                            {filter === 'unresolved' ? 'All alerts have been resolved!' : 'No alerts have been generated yet.'}
                        </p>
                    </div>
                ) : alerts.map(alert => {
                    const cfg = TYPE_CONFIG[alert.type] || TYPE_CONFIG.custom;
                    const isExpanded = expanded === alert.id;
                    return (
                        <div
                            key={alert.id}
                            className={`card transition-all border ${alert.is_resolved
                                    ? 'border-white/5 opacity-60'
                                    : 'border-white/10 hover:border-white/20'
                                }`}
                        >
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex items-start gap-3 flex-1 min-w-0">
                                    <span className="text-2xl flex-shrink-0 mt-0.5">{cfg.icon}</span>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap mb-1">
                                            <h3 className="font-semibold text-white truncate">{alert.title}</h3>
                                            <span className={cfg.badge}>{cfg.label}</span>
                                            {alert.is_sent && <span className="badge-green text-[10px]">✅ Sent</span>}
                                            {alert.is_resolved && <span className="badge-purple text-[10px]">Resolved</span>}
                                        </div>
                                        <p className="text-xs text-slate-500">
                                            {new Date(alert.created_at).toLocaleString('en-IN', {
                                                day: 'numeric', month: 'short', year: 'numeric',
                                                hour: '2-digit', minute: '2-digit'
                                            })}
                                            {alert.sent_via && ` · via ${alert.sent_via}`}
                                        </p>

                                        {/* Expandable message */}
                                        {isExpanded && (
                                            <pre className="mt-3 text-sm text-slate-300 whitespace-pre-wrap font-sans bg-dark-700 rounded-xl p-4 border border-white/5">
                                                {alert.message}
                                            </pre>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 flex-shrink-0">
                                    <button
                                        onClick={() => setExpanded(isExpanded ? null : alert.id)}
                                        className="btn-ghost text-xs px-2 py-1 text-slate-400"
                                    >
                                        {isExpanded ? '▲ Less' : '▼ More'}
                                    </button>
                                    {!alert.is_resolved && (
                                        <button
                                            onClick={() => handleResolve(alert.id)}
                                            className="btn-ghost text-xs px-3 py-1.5 text-emerald-400 hover:bg-emerald-500/10"
                                        >
                                            ✓ Resolve
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Info banner */}
            <div className="p-4 bg-brand-500/10 border border-brand-500/20 rounded-xl">
                <p className="text-sm text-brand-300 font-medium mb-1">⏰ Automatic Alert Schedule (IST)</p>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-xs text-slate-400 mt-2">
                    <span>📦 Low stock — Every 5 min</span>
                    <span>💰 Payments — 10:00 AM daily</span>
                    <span>🏛️ GST snapshot — 6:00 PM daily</span>
                    <span>📊 Daily brief — 8:00 PM daily</span>
                </div>
            </div>
        </div>
    );
}
