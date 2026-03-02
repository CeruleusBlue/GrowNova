'use client';
import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';

export default function GSTPage() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [gstin, setGstin] = useState('');
    const [verifyResult, setVerifyResult] = useState(null);
    const [verifying, setVerifying] = useState(false);
    const now = new Date();

    useEffect(() => {
        api.get(`/api/business/gst-snapshot?month=${now.getMonth() + 1}&year=${now.getFullYear()}`)
            .then(r => r.json()).then(d => { if (d.success) setData(d.data); }).finally(() => setLoading(false));
    }, []);

    async function handleVerify(e) {
        e.preventDefault();
        setVerifying(true);
        const res = await api.post('/api/business/verify-gstin', { gstin });
        const d = await res.json();
        setVerifyResult(d.data);
        setVerifying(false);
        if (d.data?.valid) toast.success('GSTIN verified!');
        else toast.error('Invalid GSTIN');
    }

    if (loading) return <div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" /></div>;

    const monthName = now.toLocaleString('en-IN', { month: 'long', year: 'numeric' });

    return (
        <div className="space-y-6">
            <div><h1 className="section-title">GST & Tax 🏛️</h1><p className="section-subtitle">GST snapshot for {monthName}</p></div>

            {/* Snapshot Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { label: 'Taxable Sales', value: `₹${parseFloat(data?.taxableAmount || 0).toLocaleString('en-IN')}`, color: 'text-emerald-400' },
                    { label: 'GST Collected', value: `₹${parseFloat(data?.taxCollected || 0).toLocaleString('en-IN')}`, color: 'text-brand-400' },
                    { label: 'Gross Sales', value: `₹${parseFloat(data?.grossSales || 0).toLocaleString('en-IN')}`, color: 'text-white' },
                    { label: 'Total Invoices', value: data?.invoiceCount || 0, color: 'text-blue-400' },
                ].map(({ label, value, color }) => (
                    <div key={label} className="card">
                        <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">{label}</p>
                        <p className={`text-2xl font-bold ${color}`}>{value}</p>
                    </div>
                ))}
            </div>

            {/* Due Dates */}
            <div className="card">
                <h3 className="font-semibold text-white mb-4">📅 Filing Due Dates</h3>
                <div className="grid grid-cols-2 gap-4">
                    {[
                        { form: 'GSTR-1', due: data?.dueDates?.gstr1, desc: 'Outward supplies detail' },
                        { form: 'GSTR-3B', due: data?.dueDates?.gstr3b, desc: 'Monthly summary return' },
                    ].map(({ form: f, due, desc }) => (
                        <div key={f} className="flex items-center justify-between p-4 bg-dark-700 rounded-xl border border-white/5">
                            <div>
                                <p className="font-bold text-white">{f}</p>
                                <p className="text-xs text-slate-500">{desc}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-sm font-semibold text-amber-400">Due: {due ? `${due.split('/').reverse().slice(1).join('/')}` : '—'}</p>
                                <span className="badge-yellow text-[10px]">Upcoming</span>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* GSTIN Verifier */}
            <div className="card">
                <h3 className="font-semibold text-white mb-4">🔍 Verify GSTIN</h3>
                <form onSubmit={handleVerify} className="flex gap-3">
                    <input className="input flex-1" placeholder="Enter GSTIN to verify (e.g. 27AABCU9603R1ZX)" value={gstin}
                        onChange={e => setGstin(e.target.value.toUpperCase())} maxLength={15} />
                    <button type="submit" disabled={verifying} className="btn-primary px-6">
                        {verifying ? 'Verifying...' : 'Verify'}
                    </button>
                </form>
                {verifyResult && (
                    <div className={`mt-4 p-4 rounded-xl border ${verifyResult.valid ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-red-500/30 bg-red-500/10'}`}>
                        {verifyResult.valid ? (
                            <div className="space-y-1">
                                <p className="text-emerald-400 font-semibold">✅ Valid GSTIN</p>
                                <p className="text-sm text-white">{verifyResult.businessName}</p>
                                <p className="text-xs text-slate-400">State: {verifyResult.state} | Type: {verifyResult.type} | Status: {verifyResult.registrationStatus}</p>
                                {verifyResult.mock && <p className="text-xs text-amber-400">⚠️ Mock data — configure GSP API for real verification</p>}
                            </div>
                        ) : (
                            <p className="text-red-400">❌ {verifyResult.error || 'Invalid GSTIN'}</p>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
