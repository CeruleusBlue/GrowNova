'use client';
import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';

const UNITS = ['piece', 'kg', 'gram', 'litre', 'ml', 'metre', 'box', 'bag', 'dozen', 'pair'];
const CATEGORIES = ['electronics', 'clothing', 'food', 'raw_material', 'furniture', 'hardware', 'medical', 'other'];

export default function InventoryPage() {
    const [items, setItems] = useState([]);
    const [pagination, setPagination] = useState({});
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editItem, setEditItem] = useState(null);
    const [search, setSearch] = useState('');
    const [lowStockOnly, setLowStockOnly] = useState(false);
    const [form, setForm] = useState({ productName: '', sku: '', category: '', unit: 'piece', price: '', costPrice: '', stockQuantity: '', lowStockThreshold: '10', gstRate: '18', hsnCode: '', warehouseLocation: '' });

    const load = useCallback(async () => {
        setLoading(true);
        const params = new URLSearchParams({ search, lowStock: lowStockOnly });
        const res = await api.get(`/api/inventory?${params}`);
        const data = await res.json();
        if (data.success) { setItems(data.data); setPagination(data.pagination); }
        setLoading(false);
    }, [search, lowStockOnly]);

    useEffect(() => { load(); }, [load]);

    function openCreate() { setEditItem(null); setForm({ productName: '', sku: '', category: '', unit: 'piece', price: '', costPrice: '', stockQuantity: '', lowStockThreshold: '10', gstRate: '18', hsnCode: '', warehouseLocation: '' }); setShowModal(true); }
    function openEdit(item) { setEditItem(item); setForm({ productName: item.product_name, sku: item.sku || '', category: item.category || '', unit: item.unit, price: item.price, costPrice: item.cost_price, stockQuantity: item.stock_quantity, lowStockThreshold: item.low_stock_threshold, gstRate: item.gst_rate, hsnCode: item.hsn_code || '', warehouseLocation: item.warehouse_location || '' }); setShowModal(true); }

    async function handleSave(e) {
        e.preventDefault();
        try {
            let res;
            if (editItem) {
                res = await api.put(`/api/inventory/${editItem.id}`, form);
            } else {
                res = await api.post('/api/inventory', form);
            }
            const data = await res.json();
            if (data.success) { toast.success(editItem ? 'Product updated' : 'Product added'); setShowModal(false); load(); }
            else toast.error(data.message);
        } catch { toast.error('Error saving product'); }
    }

    async function handleDelete(id) {
        if (!confirm('Delete this product?')) return;
        const res = await api.delete(`/api/inventory/${id}`);
        const data = await res.json();
        if (data.success) { toast.success('Product deleted'); load(); }
        else toast.error(data.message);
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div><h1 className="section-title">Inventory 📦</h1><p className="section-subtitle">{pagination.total || 0} products tracked</p></div>
                <button onClick={openCreate} className="btn-primary">+ Add Product</button>
            </div>

            {/* Filters */}
            <div className="card flex items-center gap-4">
                <input className="input flex-1" placeholder="🔍 Search products by name or SKU..." value={search} onChange={e => setSearch(e.target.value)} />
                <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input type="checkbox" className="accent-brand-500 w-4 h-4" checked={lowStockOnly} onChange={e => setLowStockOnly(e.target.checked)} />
                    <span className="text-sm text-slate-300">⚠️ Low Stock Only</span>
                </label>
            </div>

            {/* Table */}
            <div className="card overflow-hidden p-0">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="border-b border-white/8">
                            <tr>{['Product', 'SKU', 'Category', 'Price', 'Stock', 'Status', 'Actions'].map(h => <th key={h} className="table-header text-left">{h}</th>)}</tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan={7} className="text-center py-12 text-slate-500">Loading...</td></tr>
                            ) : items.length === 0 ? (
                                <tr><td colSpan={7} className="text-center py-12 text-slate-500">No products found. Add your first product!</td></tr>
                            ) : items.map(item => {
                                const isLow = parseFloat(item.stock_quantity) <= parseFloat(item.low_stock_threshold);
                                return (
                                    <tr key={item.id} className="table-row">
                                        <td className="table-cell font-medium text-white">{item.product_name}</td>
                                        <td className="table-cell text-slate-400 font-mono text-xs">{item.sku || '—'}</td>
                                        <td className="table-cell"><span className="badge-blue capitalize">{item.category || '—'}</span></td>
                                        <td className="table-cell font-semibold text-emerald-400">₹{parseFloat(item.price).toFixed(2)}/{item.unit}</td>
                                        <td className="table-cell font-medium">{parseFloat(item.stock_quantity).toFixed(2)} {item.unit}</td>
                                        <td className="table-cell"><span className={isLow ? 'badge-red' : 'badge-green'}>{isLow ? '⚠️ Low' : '✅ OK'}</span></td>
                                        <td className="table-cell">
                                            <div className="flex gap-2">
                                                <button onClick={() => openEdit(item)} className="btn-ghost text-xs px-2 py-1">✏️ Edit</button>
                                                <button onClick={() => handleDelete(item.id)} className="btn-ghost text-xs px-2 py-1 text-red-400 hover:text-red-300">🗑️</button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
                    <div className="bg-dark-800 border border-white/10 rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-slide-up">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-white">{editItem ? 'Edit Product' : 'Add Product'}</h2>
                            <button onClick={() => setShowModal(false)} className="btn-ghost text-slate-400 text-xl">✕</button>
                        </div>
                        <form onSubmit={handleSave} className="grid grid-cols-2 gap-4">
                            {[
                                ['productName', 'Product Name *', 'text', 'col-span-2'],
                                ['sku', 'SKU/Code', 'text', ''],
                                ['hsnCode', 'HSN Code', 'text', ''],
                                ['price', 'Selling Price (₹) *', 'number', ''],
                                ['costPrice', 'Cost Price (₹)', 'number', ''],
                                ['stockQuantity', 'Current Stock *', 'number', ''],
                                ['lowStockThreshold', 'Low Stock Alert At', 'number', ''],
                                ['gstRate', 'GST Rate (%)', 'number', ''],
                                ['warehouseLocation', 'Location', 'text', 'col-span-2'],
                            ].map(([field, label, type, colClass]) => (
                                <div key={field} className={colClass}>
                                    <label className="block text-xs font-medium text-slate-400 mb-1">{label}</label>
                                    <input className="input text-sm py-2" type={type} step={type === 'number' ? '0.01' : undefined}
                                        value={form[field]} onChange={e => setForm(f => ({ ...f, [field]: e.target.value }))} />
                                </div>
                            ))}
                            <div><label className="block text-xs font-medium text-slate-400 mb-1">Unit</label>
                                <select className="input text-sm py-2" value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}>
                                    {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                                </select>
                            </div>
                            <div><label className="block text-xs font-medium text-slate-400 mb-1">Category</label>
                                <select className="input text-sm py-2" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                                    <option value="">Select category</option>
                                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                                </select>
                            </div>
                            <div className="col-span-2 flex justify-end gap-3 pt-4 border-t border-white/8">
                                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
                                <button type="submit" className="btn-primary">{editItem ? 'Save Changes' : 'Add Product'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
