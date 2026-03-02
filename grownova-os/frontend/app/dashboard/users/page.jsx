'use client';
import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';

const ROLES = ['admin', 'staff', 'sales_agent'];
const ROLE_BADGES = { admin: 'badge-purple', staff: 'badge-blue', sales_agent: 'badge-green' };

export default function UsersPage() {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showAdd, setShowAdd] = useState(false);
    const [form, setForm] = useState({ name: '', phone: '', email: '', password: '', role: 'staff' });

    const load = async () => {
        setLoading(true);
        const res = await api.get('/api/users');
        const data = await res.json();
        if (data.success) setUsers(data.data);
        setLoading(false);
    };

    useEffect(() => { load(); }, []);

    async function handleAdd(e) {
        e.preventDefault();
        const res = await api.post('/api/users', form);
        const data = await res.json();
        if (data.success) { toast.success('User created!'); setShowAdd(false); load(); }
        else toast.error(data.message);
    }

    async function handleToggle(id, isActive) {
        const res = await api.patch(`/api/users/${id}/toggle`, {});
        const data = await res.json();
        if (data.success) { toast.success(data.message); load(); }
    }

    const currentUser = api.getUser();

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div><h1 className="section-title">Users 🔐</h1><p className="section-subtitle">Manage team access and roles</p></div>
                <button onClick={() => setShowAdd(true)} className="btn-primary">+ Invite User</button>
            </div>

            {/* Role Guide */}
            <div className="grid grid-cols-3 gap-4">
                {[
                    { role: 'Admin', icon: '👑', perms: 'Full access: billing, inventory, users, GST', color: 'from-brand-600/20 to-brand-500/10 border-brand-500/30' },
                    { role: 'Staff', icon: '🧑‍💼', perms: 'Inventory + billing. No user management', color: 'from-blue-600/20 to-blue-500/10 border-blue-500/30' },
                    { role: 'Sales Agent', icon: '📱', perms: 'Read-only: stock check via WhatsApp', color: 'from-emerald-600/20 to-emerald-500/10 border-emerald-500/30' },
                ].map(({ role, icon, perms, color }) => (
                    <div key={role} className={`card bg-gradient-to-br border ${color}`}>
                        <div className="flex items-center gap-2 mb-1"><span className="text-xl">{icon}</span><p className="font-semibold text-white">{role}</p></div>
                        <p className="text-xs text-slate-400">{perms}</p>
                    </div>
                ))}
            </div>

            {/* Users Table */}
            <div className="card overflow-hidden p-0">
                <table className="w-full">
                    <thead className="border-b border-white/8">
                        <tr>{['Name', 'Phone', 'Email', 'Role', 'Verified', 'Status', 'Actions'].map(h => <th key={h} className="table-header text-left">{h}</th>)}</tr>
                    </thead>
                    <tbody>
                        {loading ? <tr><td colSpan={7} className="text-center py-10 text-slate-500">Loading...</td></tr>
                            : users.map(user => (
                                <tr key={user.id} className="table-row">
                                    <td className="table-cell">
                                        <div className="flex items-center gap-2">
                                            <div className="w-7 h-7 bg-gradient-brand rounded-full flex items-center justify-center text-xs font-bold">{user.name?.[0]}</div>
                                            <span className="font-medium text-white">{user.name}</span>
                                            {user.id === currentUser?.id && <span className="badge-green text-[9px]">You</span>}
                                        </div>
                                    </td>
                                    <td className="table-cell text-slate-300 font-mono text-xs">{user.phone}</td>
                                    <td className="table-cell text-slate-400 text-xs">{user.email || '—'}</td>
                                    <td className="table-cell"><span className={ROLE_BADGES[user.role] || 'badge-purple'}>{user.role}</span></td>
                                    <td className="table-cell"><span className={user.is_phone_verified ? 'badge-green' : 'badge-red'}>{user.is_phone_verified ? '✅' : '⏳'}</span></td>
                                    <td className="table-cell"><span className={user.is_active ? 'badge-green' : 'badge-red'}>{user.is_active ? 'Active' : 'Disabled'}</span></td>
                                    <td className="table-cell">
                                        {user.id !== currentUser?.id && (
                                            <button onClick={() => handleToggle(user.id, user.is_active)} className={`btn-ghost text-xs px-2 ${user.is_active ? 'text-red-400' : 'text-emerald-400'}`}>
                                                {user.is_active ? '🚫 Disable' : '✅ Enable'}
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                    </tbody>
                </table>
            </div>

            {/* Add User Modal */}
            {showAdd && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={e => e.target === e.currentTarget && setShowAdd(false)}>
                    <div className="bg-dark-800 border border-white/10 rounded-2xl p-6 w-full max-w-md animate-slide-up">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-white">Invite Team Member</h2>
                            <button onClick={() => setShowAdd(false)} className="btn-ghost text-xl">✕</button>
                        </div>
                        <form onSubmit={handleAdd} className="space-y-4">
                            {[['name', 'Full Name *', 'text'], ['phone', 'Phone * (login ID)', 'tel'], ['email', 'Email', 'email'], ['password', 'Password *', 'password']].map(([field, label, type]) => (
                                <div key={field}>
                                    <label className="block text-xs text-slate-400 mb-1">{label}</label>
                                    <input className="input" type={type} value={form[field]} onChange={e => setForm(f => ({ ...f, [field]: e.target.value }))} required={field !== 'email'} />
                                </div>
                            ))}
                            <div><label className="block text-xs text-slate-400 mb-1">Role *</label>
                                <select className="input" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
                                    {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                                </select>
                            </div>
                            <div className="flex justify-end gap-3 pt-4 border-t border-white/8">
                                <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">Cancel</button>
                                <button type="submit" className="btn-primary">Create User</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
