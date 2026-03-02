'use client';
import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';

const STATUS_CLASSES = { paid: 'badge-green', sent: 'badge-blue', overdue: 'badge-red', draft: 'badge-yellow', cancelled: 'badge-purple' };

export default function InvoicesPage() {
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterStatus, setFilterStatus] = useState('');
    const [showCreate, setShowCreate] = useState(false);
    const [form, setForm] = useState({ customerName: '', customerGstin: '', dueDate: '', notes: '', discount: '0', items: [{ productName: '', quantity: '1', unit: 'piece', unitPrice: '', gstRate: '18' }] });

    const load = useCallback(async () => {
        setLoading(true);
        const params = filterStatus ? `?status=${filterStatus}` : '';
        const res = await api.get(`/api/invoices${params}`);
        const data = await res.json();
        if (data.success) setInvoices(data.data);
        setLoading(false);
    }, [filterStatus]);

    useEffect(() => { load(); }, [load]);

    function addItem() { setForm(f => ({ ...f, items: [...f.items, { productName: '', quantity: '1', unit: 'piece', unitPrice: '', gstRate: '18' }] })); }
    function removeItem(i) { setForm(f => ({ ...f, items: f.items.filter((_, idx) => idx !== i) })); }
    function updateItem(i, field, value) { setForm(f => ({ ...f, items: f.items.map((item, idx) => idx === i ? { ...item, [field]: value } : item) })); }

    const calcTotal = () => {
        return form.items.reduce((sum, item) => {
            const sub = (parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0);
            const gst = (sub * (parseFloat(item.gstRate) || 18)) / 100;
            return sum + sub + gst;
        }, 0) - (parseFloat(form.discount) || 0);
    };

    async function handleCreate(e) {
        e.preventDefault();
        const res = await api.post('/api/invoices', form);
        const data = await res.json();
        if (data.success) { toast.success('Invoice created!'); setShowCreate(false); load(); }
        else toast.error(data.message);
    }

    async function updateStatus(id, status) {
        const res = await api.patch(`/api/invoices/${id}/status`, { status });
        const data = await res.json();
        if (data.success) { toast.success(`Marked as ${status}`); load(); }
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div><h1 className="section-title">Invoices 🧾</h1><p className="section-subtitle">Manage your GST-ready invoices</p></div>
                <button onClick={() => setShowCreate(true)} className="btn-primary">+ Create Invoice</button>
            </div>

            {/* Status filter */}
            <div className="flex gap-2">
                {['', 'draft', 'sent', 'paid', 'overdue'].map(s => (
                    <button key={s} onClick={() => setFilterStatus(s)}
                        className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${filterStatus === s ? 'bg-brand-500 text-white' : 'bg-dark-700 text-slate-400 hover:text-white'}`}>
                        {s ? s.charAt(0).toUpperCase() + s.slice(1) : 'All'}
                    </button>
                ))}
            </div>

            <div className="card overflow-hidden p-0">
                <table className="w-full">
                    <thead className="border-b border-white/8">
                        <tr>{['Invoice #', 'Customer', 'Amount', 'GST', 'Due Date', 'Status', 'Actions'].map(h => <th key={h} className="table-header text-left">{h}</th>)}</tr>
                    </thead>
                    <tbody>
                        {loading ? <tr><td colSpan={7} className="text-center py-12 text-slate-500">Loading...</td></tr>
                            : invoices.length === 0 ? <tr><td colSpan={7} className="text-center py-12 text-slate-500">No invoices. Create your first invoice!</td></tr>
                                : invoices.map(inv => (
                                    <tr key={inv.id} className="table-row">
                                        <td className="table-cell font-mono text-xs text-brand-300">{inv.invoice_number}</td>
                                        <td className="table-cell text-white font-medium">{inv.customer_name}</td>
                                        <td className="table-cell font-bold text-emerald-400">₹{parseFloat(inv.total_amount).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
                                        <td className="table-cell text-slate-400">₹{parseFloat(inv.gst_amount).toFixed(0)}</td>
                                        <td className="table-cell text-slate-400 text-xs">{inv.due_date ? new Date(inv.due_date).toLocaleDateString('en-IN') : '—'}</td>
                                        <td className="table-cell"><span className={STATUS_CLASSES[inv.status] || 'badge-purple'}>{inv.status}</span></td>
                                        <td className="table-cell">
                                            <div className="flex gap-1">
                                                {inv.status !== 'paid' && <button onClick={() => updateStatus(inv.id, 'paid')} className="btn-ghost text-xs px-2 py-1 text-emerald-400">💰 Paid</button>}
                                                <a href={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/invoices/${inv.id}/pdf`} target="_blank" className="btn-ghost text-xs px-2 py-1">📄 PDF</a>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                    </tbody>
                </table>
            </div>

            {/* Create Invoice Modal */}
            {showCreate && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={e => e.target === e.currentTarget && setShowCreate(false)}>
                    <div className="bg-dark-800 border border-white/10 rounded-2xl p-6 w-full max-w-3xl max-h-[90vh] overflow-y-auto animate-slide-up">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-white">Create Invoice</h2>
                            <button onClick={() => setShowCreate(false)} className="btn-ghost text-xl">✕</button>
                        </div>
                        <form onSubmit={handleCreate} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="block text-xs text-slate-400 mb-1">Customer Name *</label><input className="input text-sm py-2" value={form.customerName} onChange={e => setForm(f => ({ ...f, customerName: e.target.value }))} required /></div>
                                <div><label className="block text-xs text-slate-400 mb-1">Customer GSTIN</label><input className="input text-sm py-2" value={form.customerGstin} onChange={e => setForm(f => ({ ...f, customerGstin: e.target.value }))} /></div>
                                <div><label className="block text-xs text-slate-400 mb-1">Due Date</label><input className="input text-sm py-2" type="date" value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} /></div>
                                <div><label className="block text-xs text-slate-400 mb-1">Discount (₹)</label><input className="input text-sm py-2" type="number" value={form.discount} onChange={e => setForm(f => ({ ...f, discount: e.target.value }))} /></div>
                            </div>

                            <div className="border-t border-white/8 pt-4">
                                <div className="flex items-center justify-between mb-3">
                                    <h3 className="font-semibold text-white text-sm">Line Items</h3>
                                    <button type="button" onClick={addItem} className="btn-ghost text-xs text-brand-400">+ Add Item</button>
                                </div>
                                <div className="space-y-2">
                                    {form.items.map((item, i) => (
                                        <div key={i} className="grid grid-cols-12 gap-2 items-end">
                                            <div className="col-span-4"><input className="input text-xs py-2" placeholder="Product name" value={item.productName} onChange={e => updateItem(i, 'productName', e.target.value)} /></div>
                                            <div className="col-span-2"><input className="input text-xs py-2" type="number" placeholder="Qty" value={item.quantity} onChange={e => updateItem(i, 'quantity', e.target.value)} /></div>
                                            <div className="col-span-2"><input className="input text-xs py-2" type="number" placeholder="Price ₹" value={item.unitPrice} onChange={e => updateItem(i, 'unitPrice', e.target.value)} /></div>
                                            <div className="col-span-2"><input className="input text-xs py-2" type="number" placeholder="GST %" value={item.gstRate} onChange={e => updateItem(i, 'gstRate', e.target.value)} /></div>
                                            <div className="col-span-2 text-right">
                                                <p className="text-xs text-emerald-400 font-semibold mb-1">₹{(((parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0)) * (1 + (parseFloat(item.gstRate) || 18) / 100)).toFixed(0)}</p>
                                                {form.items.length > 1 && <button type="button" onClick={() => removeItem(i)} className="text-red-400 text-xs hover:text-red-300">✕</button>}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="flex items-center justify-between pt-4 border-t border-white/8">
                                <div><p className="text-slate-400 text-sm">Total Amount</p><p className="text-2xl font-bold text-brand-300">₹{calcTotal().toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p></div>
                                <div className="flex gap-3">
                                    <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">Cancel</button>
                                    <button type="submit" className="btn-primary">Create Invoice</button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
