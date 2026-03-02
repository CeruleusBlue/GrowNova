'use client';
import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';

const STATES = [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
    'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
    'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
    'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
    'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
    'Delhi', 'Jammu & Kashmir', 'Ladakh', 'Chandigarh',
];

const EMPTY_FORM = { name: '', phone: '', email: '', gstin: '', address: '', city: '', state: '' };

export default function CustomersPage() {
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editCustomer, setEditCustomer] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [selected, setSelected] = useState(null);

    const load = async (q = '') => {
        setLoading(true);
        try {
            const res = await api.get(`/api/customers${q ? `?search=${encodeURIComponent(q)}` : ''}`);
            const data = await res.json();
            if (data.success) setCustomers(data.data);
        } catch { }
        setLoading(false);
    };

    useEffect(() => { load(); }, []);

    useEffect(() => {
        const t = setTimeout(() => load(search), 400);
        return () => clearTimeout(t);
    }, [search]);

    function openAdd() {
        setEditCustomer(null);
        setForm(EMPTY_FORM);
        setShowModal(true);
    }

    function openEdit(c) {
        setEditCustomer(c);
        setForm({ name: c.name, phone: c.phone, email: c.email || '', gstin: c.gstin || '', address: c.address || '', city: c.city || '', state: c.state || '' });
        setShowModal(true);
    }

    async function handleSave(e) {
        e.preventDefault();
        setSaving(true);
        try {
            const res = editCustomer
                ? await api.put(`/api/customers/${editCustomer.id}`, form)
                : await api.post('/api/customers', form);
            const data = await res.json();
            if (data.success) {
                toast.success(editCustomer ? 'Customer updated!' : 'Customer added!');
                setShowModal(false);
                load(search);
            } else {
                toast.error(data.message);
            }
        } catch { toast.error('Something went wrong'); }
        setSaving(false);
    }

    async function handleDelete(id) {
        if (!confirm('Delete this customer?')) return;
        const res = await api.delete(`/api/customers/${id}`);
        const data = await res.json();
        if (data.success) { toast.success('Customer deleted'); load(search); }
        else toast.error(data.message);
    }

    async function handleClearBalance(id) {
        const res = await api.patch(`/api/customers/${id}/clear-balance`, {});
        const data = await res.json();
        if (data.success) { toast.success('Balance cleared!'); load(search); }
    }

    const fmt = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
    const totalOutstanding = customers.reduce((sum, c) => sum + Number(c.outstanding_balance || 0), 0);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="section-title">Customers 👥</h1>
                    <p className="section-subtitle">{customers.length} customers · Outstanding: {fmt(totalOutstanding)}</p>
                </div>
                <button onClick={openAdd} className="btn-primary">+ Add Customer</button>
            </div>

            {/* Search */}
            <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
                <input
                    className="input pl-10 w-full max-w-sm"
                    placeholder="Search by name, phone or email..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { label: 'Total Customers', value: customers.length, icon: '👥', color: 'text-brand-300' },
                    { label: 'Outstanding Dues', value: fmt(totalOutstanding), icon: '⏳', color: 'text-red-400' },
                    { label: 'Verified GST', value: customers.filter(c => c.gstin).length, icon: '🏛️', color: 'text-emerald-400' },
                    { label: 'With Email', value: customers.filter(c => c.email).length, icon: '📧', color: 'text-blue-400' },
                ].map(({ label, value, icon, color }) => (
                    <div key={label} className="card">
                        <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{label}</p>
                        <div className="flex items-center gap-2">
                            <span className="text-2xl">{icon}</span>
                            <p className={`text-xl font-bold ${color}`}>{value}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Table */}
            <div className="card overflow-hidden p-0">
                <table className="w-full">
                    <thead className="border-b border-white/8">
                        <tr>
                            {['Customer', 'Phone', 'City / State', 'GSTIN', 'Outstanding', 'Actions'].map(h => (
                                <th key={h} className="table-header text-left">{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan={6} className="text-center py-12 text-slate-500">Loading...</td></tr>
                        ) : customers.length === 0 ? (
                            <tr><td colSpan={6} className="text-center py-12 text-slate-500">
                                {search ? 'No customers match your search.' : 'No customers yet. Add your first customer!'}
                            </td></tr>
                        ) : customers.map(c => (
                            <tr key={c.id} className="table-row cursor-pointer" onClick={() => setSelected(c === selected ? null : c)}>
                                <td className="table-cell">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 bg-gradient-to-br from-brand-600 to-blue-600 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                                            {c.name?.[0]?.toUpperCase()}
                                        </div>
                                        <div>
                                            <p className="font-medium text-white">{c.name}</p>
                                            {c.email && <p className="text-xs text-slate-500">{c.email}</p>}
                                        </div>
                                    </div>
                                </td>
                                <td className="table-cell font-mono text-sm text-slate-300">{c.phone}</td>
                                <td className="table-cell text-slate-400 text-sm">{[c.city, c.state].filter(Boolean).join(', ') || '—'}</td>
                                <td className="table-cell">
                                    {c.gstin ? (
                                        <span className="font-mono text-xs text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">{c.gstin}</span>
                                    ) : <span className="text-slate-600">—</span>}
                                </td>
                                <td className="table-cell">
                                    <span className={Number(c.outstanding_balance) > 0 ? 'text-red-400 font-semibold' : 'text-slate-500'}>
                                        {fmt(c.outstanding_balance)}
                                    </span>
                                </td>
                                <td className="table-cell" onClick={e => e.stopPropagation()}>
                                    <div className="flex items-center gap-2">
                                        <button onClick={() => openEdit(c)} className="btn-ghost text-xs px-2 py-1 text-brand-400">✏️ Edit</button>
                                        {Number(c.outstanding_balance) > 0 && (
                                            <button onClick={() => handleClearBalance(c.id)} className="btn-ghost text-xs px-2 py-1 text-emerald-400">✅ Clear</button>
                                        )}
                                        <button onClick={() => handleDelete(c.id)} className="btn-ghost text-xs px-2 py-1 text-red-400">🗑️</button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Add/Edit Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
                    onClick={e => e.target === e.currentTarget && setShowModal(false)}>
                    <div className="bg-dark-800 border border-white/10 rounded-2xl p-6 w-full max-w-lg animate-slide-up max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-white">{editCustomer ? 'Edit Customer' : 'Add New Customer'}</h2>
                            <button onClick={() => setShowModal(false)} className="btn-ghost text-xl">✕</button>
                        </div>

                        <form onSubmit={handleSave} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="col-span-2">
                                    <label className="block text-xs text-slate-400 mb-1">Full Name *</label>
                                    <input className="input" required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Ramesh Gupta" />
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Phone *</label>
                                    <input className="input" required type="tel" maxLength={10} value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value.replace(/\D/, '') }))} placeholder="9876543210" />
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">Email</label>
                                    <input className="input" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="ramesh@example.com" />
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-xs text-slate-400 mb-1">GSTIN (optional)</label>
                                    <input className="input font-mono" maxLength={15} value={form.gstin} onChange={e => setForm(f => ({ ...f, gstin: e.target.value.toUpperCase() }))} placeholder="27AABCU9603R1ZX" />
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-xs text-slate-400 mb-1">Address</label>
                                    <input className="input" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} placeholder="123, MG Road" />
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">City</label>
                                    <input className="input" value={form.city} onChange={e => setForm(f => ({ ...f, city: e.target.value }))} placeholder="Mumbai" />
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-400 mb-1">State</label>
                                    <select className="input" value={form.state} onChange={e => setForm(f => ({ ...f, state: e.target.value }))}>
                                        <option value="">Select state...</option>
                                        {STATES.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-white/8">
                                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
                                <button type="submit" disabled={saving} className="btn-primary">
                                    {saving ? 'Saving...' : editCustomer ? 'Update Customer' : 'Add Customer'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
