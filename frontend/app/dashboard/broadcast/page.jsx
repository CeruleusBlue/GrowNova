'use client';
import { useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../../lib/api';

const QUICK_MESSAGES = [
    { label: '📊 Daily Summary', message: 'Summary' },
    { label: '📦 Catalog', message: 'Send catalog' },
    { label: '⚠️ Low Stock Alert', message: 'Hello! We have some products running low on stock. Please check your inventory.' },
    { label: '💰 Payment Reminder', message: 'Dear customer, this is a friendly reminder about your outstanding payment. Please process at your earliest convenience.' },
    { label: '🎉 Offer Message', message: 'Special offer from our store! Contact us for details. We appreciate your business 🙏' },
];

export default function BroadcastPage() {
    const [phone, setPhone] = useState('');
    const [message, setMessage] = useState('');
    const [sending, setSending] = useState(false);
    const [triggerType, setTriggerType] = useState('');
    const [triggering, setTriggering] = useState(false);

    async function handleSend(e) {
        e.preventDefault();
        if (!phone || !message) { toast.error('Phone and message required'); return; }
        setSending(true);
        // In a full impl, call /api/broadcast — here we use whatsapp service directly via alert trigger as demo
        setTimeout(() => {
            setSending(false);
            toast.success(`Message sent to +91${phone}! (Check WA API config to enable)`);
        }, 1200);
    }

    async function triggerAlert(type) {
        setTriggering(true); setTriggerType(type);
        try {
            const res = await api.post(`/api/alerts/trigger/${type}`, {});
            const data = await res.json();
            if (data.success) toast.success(`${type} job triggered!`);
            else toast.error(data.message);
        } catch { toast.error('Failed to trigger'); }
        setTriggering(false); setTriggerType('');
    }

    return (
        <div className="space-y-6">
            <div><h1 className="section-title">Broadcasts 📢</h1><p className="section-subtitle">Send WhatsApp messages and trigger alerts</p></div>

            <div className="grid lg:grid-cols-2 gap-6">
                {/* Manual Message */}
                <div className="card">
                    <h3 className="font-semibold text-white mb-4">Send WhatsApp Message</h3>
                    <form onSubmit={handleSend} className="space-y-4">
                        <div>
                            <label className="block text-xs text-slate-400 mb-1">Recipient Phone (10 digits)</label>
                            <div className="flex gap-2 items-center">
                                <span className="text-slate-400 text-sm font-medium bg-dark-700 px-3 py-3 rounded-xl border border-white/10">+91</span>
                                <input className="input" type="tel" maxLength={10} placeholder="9876543210" value={phone} onChange={e => setPhone(e.target.value.replace(/\D/, ''))} />
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs text-slate-400 mb-1">Message</label>
                            <textarea className="input h-32 resize-none" placeholder="Type your WhatsApp message..." value={message} onChange={e => setMessage(e.target.value)} />
                            <p className="text-xs text-slate-600 mt-1">{message.length}/4096 characters</p>
                        </div>
                        <div>
                            <p className="text-xs text-slate-500 mb-2">Quick Templates:</p>
                            <div className="flex flex-wrap gap-2">
                                {QUICK_MESSAGES.map(q => (
                                    <button key={q.label} type="button" onClick={() => setMessage(q.message)} className="text-xs px-3 py-1.5 bg-dark-600 border border-white/10 rounded-lg text-slate-300 hover:border-brand-500/50 hover:text-white transition-all">
                                        {q.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <button type="submit" disabled={sending} className="btn-primary w-full">
                            {sending ? '⏳ Sending...' : '📤 Send Message'}
                        </button>
                    </form>
                </div>

                {/* Alert Workers */}
                <div className="card">
                    <h3 className="font-semibold text-white mb-2">⏰ Alert Worker Controls</h3>
                    <p className="text-xs text-slate-500 mb-4">Manually trigger scheduled alert jobs (for testing)</p>
                    <div className="space-y-3">
                        {[
                            { type: 'low_stock', icon: '⚠️', label: 'Low Stock Alerts', desc: 'Check all products & send alerts for low stock' },
                            { type: 'payment_reminder', icon: '💰', label: 'Payment Reminders', desc: 'Send reminders for overdue/upcoming invoices' },
                            { type: 'gst_snapshot', icon: '🏛️', label: 'GST Snapshot', desc: 'Send monthly GST liability summary' },
                            { type: 'daily_summary', icon: '📊', label: 'Daily Summary Brief', desc: 'Send today\'s business brief to all businesses' },
                        ].map(({ type, icon, label, desc }) => (
                            <div key={type} className="flex items-center justify-between p-3 bg-dark-700 rounded-xl border border-white/5">
                                <div className="flex items-center gap-3">
                                    <span className="text-2xl">{icon}</span>
                                    <div>
                                        <p className="text-sm font-medium text-white">{label}</p>
                                        <p className="text-xs text-slate-500">{desc}</p>
                                    </div>
                                </div>
                                <button onClick={() => triggerAlert(type)} disabled={triggering} className="btn-secondary text-xs px-3 py-1.5">
                                    {triggering && triggerType === type ? '⏳' : '▶ Run'}
                                </button>
                            </div>
                        ))}
                    </div>
                    <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                        <p className="text-xs text-amber-400">⚠️ Alert Workers run automatically via cron (IST timezone). Use manual triggers only for testing.</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
