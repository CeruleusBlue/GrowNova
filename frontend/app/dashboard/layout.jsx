'use client';
import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import api from '../../lib/api';

const NAV_ITEMS = [
    { label: 'Dashboard', icon: '📊', href: '/dashboard' },
    { label: 'Inventory', icon: '📦', href: '/dashboard/inventory' },
    { label: 'Invoices', icon: '🧾', href: '/dashboard/invoices' },
    { label: 'Expenses', icon: '💸', href: '/dashboard/expenses' },
    { label: 'Customers', icon: '👥', href: '/dashboard/customers' },
    { label: 'GST & Tax', icon: '🏛️', href: '/dashboard/gst' },
    { label: 'Alerts', icon: '🔔', href: '/dashboard/alerts' },
    { label: 'Broadcasts', icon: '📢', href: '/dashboard/broadcast' },
    { label: 'Users', icon: '🔐', href: '/dashboard/users', adminOnly: true },
];

export default function DashboardLayout({ children }) {
    const router = useRouter();
    const pathname = usePathname();
    const [user, setUser] = useState(null);
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [alerts, setAlerts] = useState(0);

    useEffect(() => {
        const u = api.getUser();
        if (!u) { router.replace('/login'); return; }
        setUser(u);

        // Fetch unresolved alerts count
        api.get('/api/alerts?resolved=false').then(r => r.json()).then(d => {
            if (d.success) setAlerts(d.data.length);
        }).catch(() => { });
    }, [router]);

    if (!user) return (
        <div className="min-h-screen flex items-center justify-center">
            <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
    );

    return (
        <div className="flex min-h-screen">
            {/* Sidebar */}
            <aside className={`fixed inset-y-0 left-0 z-30 flex flex-col bg-dark-800 border-r border-white/8 transition-all duration-300 ${sidebarOpen ? 'w-64' : 'w-16'}`}>
                {/* Logo */}
                <div className="flex items-center gap-3 px-4 py-5 border-b border-white/8">
                    <div className="w-9 h-9 bg-gradient-brand rounded-xl flex items-center justify-center text-lg flex-shrink-0 shadow-glow">🚀</div>
                    {sidebarOpen && <span className="text-lg font-bold text-white">GrowNova <span className="text-brand-400">OS</span></span>}
                </div>

                {/* Nav */}
                <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
                    {NAV_ITEMS.filter(item => !item.adminOnly || user?.role === 'admin').map(item => {
                        const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
                        return (
                            <Link key={item.href} href={item.href} className={isActive ? 'sidebar-link-active' : 'sidebar-link'}>
                                <span className="text-lg flex-shrink-0">{item.icon}</span>
                                {sidebarOpen && <span className="text-sm">{item.label}</span>}
                            </Link>
                        );
                    })}
                </nav>

                {/* User Info */}
                <div className="px-3 py-4 border-t border-white/8">
                    <div className={`flex items-center gap-3 px-3 py-2 rounded-xl ${sidebarOpen ? '' : 'justify-center'}`}>
                        <div className="w-8 h-8 bg-gradient-brand rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
                            {user?.name?.[0]?.toUpperCase()}
                        </div>
                        {sidebarOpen && (
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-white truncate">{user?.name}</p>
                                <p className="text-xs text-slate-500 capitalize">{user?.role}</p>
                            </div>
                        )}
                    </div>
                    {sidebarOpen && (
                        <button onClick={() => api.logout()} className="w-full mt-2 btn-ghost text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10">
                            Sign Out
                        </button>
                    )}
                </div>
            </aside>

            {/* Main content */}
            <div className={`flex-1 flex flex-col transition-all duration-300 ${sidebarOpen ? 'ml-64' : 'ml-16'}`}>
                {/* Topbar */}
                <header className="sticky top-0 z-20 bg-dark-900/80 backdrop-blur-md border-b border-white/8 px-6 py-4 flex items-center justify-between">
                    <button onClick={() => setSidebarOpen(!sidebarOpen)} className="btn-ghost p-2 text-slate-400">
                        <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
                        </svg>
                    </button>

                    <div className="flex items-center gap-4">
                        {alerts > 0 && (
                            <Link href="/dashboard/alerts" className="relative">
                                <span className="text-xl">🔔</span>
                                <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-xs flex items-center justify-center font-bold">
                                    {alerts > 9 ? '9+' : alerts}
                                </span>
                            </Link>
                        )}
                        <div className="flex items-center gap-2 glass px-4 py-2 rounded-xl">
                            <span className="text-sm font-medium text-slate-300">{user?.businessName}</span>
                            <span className="badge-purple text-[10px]">{user?.role}</span>
                        </div>
                    </div>
                </header>

                {/* Page content */}
                <main className="flex-1 p-6 animate-fade-in">
                    {children}
                </main>
            </div>
        </div>
    );
}
