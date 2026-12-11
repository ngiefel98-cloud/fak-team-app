'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Users,
  Shield,
  Binoculars,
  Video,
  ClipboardList,
  ShieldCheck,
} from 'lucide-react';

const navItems = [
  { name: 'Kader & Spieler', href: '/', icon: Users },
  { name: 'Mannschaften (NLZ)', href: '/teams', icon: Shield },
  { name: 'Scouting & Schattenkader', href: '/scouting', icon: Binoculars },
  { name: 'Videoanalyse', href: '/video', icon: Video },
  { name: 'Trainingsplanung', href: '/training', icon: ClipboardList },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between min-h-screen p-4 shrink-0">
      <div className="space-y-8">
        {/* Logo */}
        <div className="px-2 pt-2">
          <div className="text-xl font-bold tracking-tight text-emerald-400">
            AllCoachingPro
          </div>
          <div className="text-xs text-slate-400 mt-0.5">NLZ Performance Hub</div>
        </div>

        {/* Menüpunkte */}
        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/'
                ? pathname === '/' || pathname.startsWith('/players')
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Status-Footer */}
      <div className="pt-4 border-t border-slate-800">
        <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-500/10 px-3 py-2 rounded-lg border border-emerald-500/20">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Cloud-DB Aktiv</span>
        </div>
      </div>
    </aside>
  );
}