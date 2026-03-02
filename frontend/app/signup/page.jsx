'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import api from '../../lib/api';

export default function SignupPage() {
    const router = useRouter();
    const [step, setStep] = useState(1); // 1: form, 2: OTP
    const [form, setForm] = useState({ businessName: '', ownerName: '', phone: '', email: '', gstin: '', password: '' });
    const [otp, setOtp] = useState('');
    const [userId, setUserId] = useState(null);
    const [loading, setLoading] = useState(false);

    async function handleSignup(e) {
        e.preventDefault();
        setLoading(true);
        try {
            const res = await api.post('/api/auth/signup', form);
            const data = await res.json();
            if (data.success) {
                setUserId(data.data.userId);
                setStep(2);
                toast.success('OTP sent to your phone!');
            } else {
                toast.error(data.message || 'Signup failed');
            }
        } catch { toast.error('Network error'); }
        finally { setLoading(false); }
    }

    async function handleVerifyOTP(e) {
        e.preventDefault();
        setLoading(true);
        try {
            const res = await api.post('/api/auth/verify-otp', { phone: form.phone, otp, purpose: 'signup' });
            const data = await res.json();
            if (data.success) {
                toast.success('Phone verified! Please login.');
                router.push('/login');
            } else {
                toast.error(data.message);
            }
        } catch { toast.error('Network error'); }
        finally { setLoading(false); }
    }

    const input = (field, label, type = 'text', placeholder = '') => (
        <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">{label}</label>
            <input className="input" type={type} placeholder={placeholder} value={form[field]}
                onChange={e => setForm(f => ({ ...f, [field]: e.target.value }))} />
        </div>
    );

    return (
        <div className="min-h-screen flex items-center justify-center p-4"
            style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(108,60,239,0.15) 0%, #0d0d1a 60%)' }}>
            <div className="w-full max-w-lg animate-slide-up">
                <div className="text-center mb-8">
                    <div className="inline-flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 bg-gradient-brand rounded-xl flex items-center justify-center text-xl shadow-glow">🚀</div>
                        <span className="text-xl font-bold text-white">GrowNova <span className="text-brand-400">OS</span></span>
                    </div>
                    <p className="text-slate-400 text-sm">Start growing your business today</p>
                </div>

                <div className="card">
                    {step === 1 ? (
                        <>
                            <div className="flex gap-2 mb-6">
                                {['Business Info', 'Verify OTP'].map((s, i) => (
                                    <div key={i} className="flex items-center gap-2">
                                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${i === 0 ? 'bg-brand-500 text-white' : 'bg-dark-600 text-slate-500'}`}>{i + 1}</div>
                                        <span className={`text-xs ${i === 0 ? 'text-white' : 'text-slate-500'}`}>{s}</span>
                                        {i < 1 && <span className="text-slate-600 mx-1">→</span>}
                                    </div>
                                ))}
                            </div>
                            <h1 className="text-xl font-bold text-white mb-4">Create your business account</h1>
                            <form onSubmit={handleSignup} className="space-y-4">
                                {input('businessName', 'Business Name *', 'text', 'Sharma Hardware Store')}
                                {input('ownerName', 'Owner Name *', 'text', 'Rajesh Sharma')}
                                {input('phone', 'Phone Number *', 'tel', '9876543210 (used as login)')}
                                {input('email', 'Email (Optional)', 'email', 'rajesh@sharma.com')}
                                {input('gstin', 'GSTIN (Optional)', 'text', '27AABCU9603R1ZX')}
                                {input('password', 'Password *', 'password', 'Min 8 characters')}
                                <button type="submit" disabled={loading} className="btn-primary w-full">
                                    {loading ? <span className="flex items-center justify-center gap-2"><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Creating account...</span> : 'Create Account →'}
                                </button>
                            </form>
                        </>
                    ) : (
                        <>
                            <div className="text-center mb-6">
                                <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">📱</div>
                                <h2 className="text-xl font-bold text-white mb-1">Verify your phone</h2>
                                <p className="text-slate-400 text-sm">Enter the 6-digit OTP sent to +91 {form.phone}</p>
                                <p className="text-xs text-brand-400 mt-2">(In dev mode, check backend console logs for OTP)</p>
                            </div>
                            <form onSubmit={handleVerifyOTP} className="space-y-4">
                                <input className="input text-center text-2xl tracking-widest" type="text" maxLength={6}
                                    placeholder="• • • • • •" value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, ''))} />
                                <button type="submit" disabled={loading} className="btn-primary w-full">
                                    {loading ? 'Verifying...' : 'Verify & Continue'}
                                </button>
                            </form>
                        </>
                    )}

                    <div className="mt-6 pt-6 border-t border-white/8 text-center">
                        <p className="text-sm text-slate-400">
                            Already have an account?{' '}
                            <Link href="/login" className="text-brand-400 hover:text-brand-300 font-medium">Sign in →</Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
