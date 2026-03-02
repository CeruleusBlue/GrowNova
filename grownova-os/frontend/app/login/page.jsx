'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import api from '../../lib/api';

export default function LoginPage() {
    const router = useRouter();
    const [form, setForm] = useState({ identifier: '', password: '' });
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e) {
        e.preventDefault();
        setLoading(true);
        try {
            const data = await api.login(form.identifier, form.password);
            if (data.success) {
                toast.success(`Welcome back, ${data.data.user.name}!`);
                router.push('/dashboard');
            } else {
                toast.error(data.message || 'Login failed');
            }
        } catch {
            toast.error('Network error. Please try again.');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(108,60,239,0.15) 0%, #0d0d1a 60%)' }}>
            <div className="w-full max-w-md animate-slide-up">
                {/* Logo */}
                <div className="text-center mb-10">
                    <div className="inline-flex items-center gap-3 mb-4">
                        <div className="w-12 h-12 bg-gradient-brand rounded-2xl flex items-center justify-center text-2xl shadow-glow">🚀</div>
                        <span className="text-2xl font-bold text-white">GrowNova <span className="text-brand-400">OS</span></span>
                    </div>
                    <p className="text-slate-400 text-sm">WhatsApp-first Business OS for Indian MSMEs</p>
                </div>

                {/* Card */}
                <div className="card border-white/10">
                    <h1 className="text-xl font-bold text-white mb-1">Sign in to your account</h1>
                    <p className="text-sm text-slate-400 mb-6">Use your business phone number or email</p>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-2">Phone or Email</label>
                            <input
                                className="input"
                                type="text"
                                placeholder="9876543210 or owner@business.com"
                                value={form.identifier}
                                onChange={e => setForm(f => ({ ...f, identifier: e.target.value }))}
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-2">Password</label>
                            <input
                                className="input"
                                type="password"
                                placeholder="••••••••"
                                value={form.password}
                                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                                required
                            />
                        </div>

                        <button type="submit" disabled={loading} className="btn-primary w-full mt-2">
                            {loading ? (
                                <span className="flex items-center justify-center gap-2">
                                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    Signing in...
                                </span>
                            ) : 'Sign In'}
                        </button>
                    </form>

                    <div className="mt-6 pt-6 border-t border-white/8 text-center">
                        <p className="text-sm text-slate-400">
                            New to GrowNova?{' '}
                            <Link href="/signup" className="text-brand-400 hover:text-brand-300 font-medium transition-colors">
                                Create your business account →
                            </Link>
                        </p>
                    </div>
                </div>

                <p className="text-center text-xs text-slate-600 mt-6">
                    🔒 Secured with JWT · DPDP Act Compliant
                </p>
            </div>
        </div>
    );
}
