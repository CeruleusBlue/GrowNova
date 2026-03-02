'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';

const EXPENSE_CATEGORIES = ['petrol', 'transport', 'utilities', 'raw_material', 'food', 'rent', 'salary', 'marketing', 'maintenance', 'other'];

export default function ExpensesPage() {
    const [expenses, setExpenses] = useState([]);
    const [summary, setSummary] = useState({ total: 0 });
    const [catSummary, setCatSummary] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showAdd, setShowAdd] = useState(false);
    const [form, setForm] = useState({ amount: '', category: 'petrol', description: '', vendorName: '', expenseDate: new Date().toISOString().split('T')[0] });
    const fileRef = useRef();

    const load = useCallback(async () => {
        setLoading(true);
        const [expRes, catRes] = await Promise.all([
            api.get('/api/expenses').then(r => r.json()),
            api.get('/api/expenses/categories').then(r => r.json()),
        ]);
        if (expRes.success) { setExpenses(expRes.data); setSummary(expRes.summary); }
        if (catRes.success) setCatSummary(catRes.data);
        setLoading(false);
    }, []);

    useEffect(() => { load(); }, [load]);

    async function handleAdd(e) {
        e.preventDefault();
        const res = await api.post('/api/expenses', form);
        const data = await res.json();
        if (data.success) { toast.success('Expense recorded!'); setShowAdd(false); load(); }
        else toast.error(data.message);
    }

    async function handleOCRUpload(e) {
        const file = e.target.files?.[0];
        if (!file) return;
        const formData = new FormData();
        formData.append('receipt', file);
        toast.loading('Processing receipt via OCR...', { id: 'ocr' });
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/expenses/ocr`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` },
                body: formData,
            });
            const data = await res.json();
            toast.dismiss('ocr');
            if (data.success) { toast.success(`OCR found: ₹${data.ocr.extractedAmount} (${data.ocr.extractedCategory})`); load(); }
            else toast.error(data.message);
        } catch { toast.dismiss('ocr'); toast.error('OCR failed'); }
    }

    async function handleDelete(id) {
        if (!confirm('Delete expense?')) return;
        const res = await api.delete(`/api/expenses/${id}`);
        if ((await res.json()).success) { toast.success('Deleted'); load(); }
    }

    const CAT_ICONS = { petrol: '⛽', transport: '🚛', utilities: '💡', raw_material: '🏭', food: '🍱', rent: '🏠', salary: '👷', marketing: '📣', maintenance: '🔧', other: '📋' };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div><h1 className="section-title">Expenses 💸</h1><p className="section-subtitle">Total tracked: ₹{summary.total?.toLocaleString('en-IN') || 0}</p></div>
                <div className="flex gap-3">
                    <input type="file" ref={fileRef} className="hidden" accept="image/*,.pdf" onChange={handleOCRUpload} />
                    <button onClick={() => fileRef.current?.click()} className="btn-secondary">📷 Scan Receipt</button>
                    <button onClick={() => setShowAdd(true)} className="btn-primary">+ Add Expense</button>
                </div>
            </div>

            {/* Category breakdown */}
            {catSummary.length > 0 && (
                <div className="card">
                    <h3 className="font-semibold text-white mb-4">Spending by Category</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {catSummary.slice(0, 8).map(cat => (
                            <div key={cat.category} className="bg-dark-700 rounded-xl p-3 border border-white/5">
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="text-lg">{CAT_ICONS[cat.category] || '📋'}</span>
                                    <span className="text-xs text-slate-400 capitalize">{cat.category}</span>
                                </div>
                                <p className="text-white font-bold text-sm">₹{parseFloat(cat.total).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
                                <p className="text-slate-500 text-xs">{cat.count} entries</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Table */}
            <div className="card overflow-hidden p-0">
                <table className="w-full">
                    <thead className="border-b border-white/8">
                        <tr>{['Date', 'Category', 'Amount', 'Description', 'Vendor', 'Actions'].map(h => <th key={h} className="table-header text-left">{h}</th>)}</tr>
                    </thead>
                    <tbody>
                        {loading ? <tr><td colSpan={6} className="text-center py-10 text-slate-500">Loading...</td></tr>
                            : expenses.length === 0 ? <tr><td colSpan={6} className="text-center py-10 text-slate-500">No expenses yet</td></tr>
                                : expenses.map(exp => (
                                    <tr key={exp.id} className="table-row">
                                        <td className="table-cell text-slate-400 text-xs">{new Date(exp.expense_date).toLocaleDateString('en-IN')}</td>
                                        <td className="table-cell"><span className="flex items-center gap-1"><span>{CAT_ICONS[exp.category]}</span><span className="capitalize text-slate-300">{exp.category}</span></span></td>
                                        <td className="table-cell font-bold text-red-400">₹{parseFloat(exp.amount).toLocaleString('en-IN')}</td>
                                        <td className="table-cell text-slate-300">{exp.description || '—'}</td>
                                        <td className="table-cell text-slate-400">{exp.vendor_name || '—'}</td>
                                        <td className="table-cell"><button onClick={() => handleDelete(exp.id)} className="btn-ghost text-xs text-red-400 px-2">🗑️</button></td>
                                    </tr>
                                ))}
                    </tbody>
                </table>
            </div>

            {/* Add Modal */}
            {showAdd && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={e => e.target === e.currentTarget && setShowAdd(false)}>
                    <div className="bg-dark-800 border border-white/10 rounded-2xl p-6 w-full max-w-md animate-slide-up">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-white">Add Expense</h2>
                            <button onClick={() => setShowAdd(false)} className="btn-ghost text-xl">✕</button>
                        </div>
                        <form onSubmit={handleAdd} className="space-y-4">
                            <div><label className="block text-xs text-slate-400 mb-1">Amount (₹) *</label><input className="input" type="number" step="0.01" placeholder="450" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} required /></div>
                            <div><label className="block text-xs text-slate-400 mb-1">Category *</label>
                                <select className="input" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                                    {EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{CAT_ICONS[c]} {c}</option>)}
                                </select>
                            </div>
                            <div><label className="block text-xs text-slate-400 mb-1">Description</label><input className="input" placeholder="e.g. Petrol for delivery van" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
                            <div><label className="block text-xs text-slate-400 mb-1">Vendor</label><input className="input" placeholder="e.g. BPCL Pump" value={form.vendorName} onChange={e => setForm(f => ({ ...f, vendorName: e.target.value }))} /></div>
                            <div><label className="block text-xs text-slate-400 mb-1">Date *</label><input className="input" type="date" value={form.expenseDate} onChange={e => setForm(f => ({ ...f, expenseDate: e.target.value }))} /></div>
                            <div className="flex justify-end gap-3 pt-4 border-t border-white/8">
                                <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">Cancel</button>
                                <button type="submit" className="btn-primary">Record Expense</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
