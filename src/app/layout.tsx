import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'FAK – Fußball-Akademie & Spielbetrieb',
  description: 'Kaderverwaltung, NLZ-Spielerakten, BFV-Spielpläne, Monats-/Wochenpläne & Matchday-Center',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de" className="dark">
      <body className="min-h-screen bg-[#090d16] text-slate-100 antialiased">
        <div className="min-h-screen flex flex-col lg:flex-row">
          {/* Linke Navigation / FAK-Branding */}
          <aside className="w-full lg:w-64 bg-slate-950/90 border-b lg:border-b-0 lg:border-r border-slate-800/80 shrink-0">
            <div className="flex items-center gap-3 px-4 py-5 border-b border-slate-800/80">
              <img
                src="/logo.png"
                alt="FAK Logo"
                className="w-10 h-10 object-contain rounded-xl bg-slate-900 p-1 border border-slate-800 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-base font-extrabold tracking-tight text-white truncate">
                  FAK
                </div>
                <div className="text-[11px] text-sky-400 font-medium truncate">
                  Fußball-Akademie & Team
                </div>
              </div>
            </div>

            <nav className="p-3 flex lg:flex-col gap-1.5 overflow-x-auto">
              <Link
                href="/"
                className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-900 hover:text-sky-400 transition whitespace-nowrap"
              >
                Kader & NLZ-Akten
              </Link>
              <Link
                href="/teams"
                className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-900 hover:text-sky-400 transition whitespace-nowrap"
              >
                Mannschaften & Pläne
              </Link>
              <Link
                href="/training"
                className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-900 hover:text-sky-400 transition whitespace-nowrap"
              >
                Trainingsplanung
              </Link>
              <Link
                href="/video"
                className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-900 hover:text-sky-400 transition whitespace-nowrap"
              >
                Videoanalyse
              </Link>
            </nav>
          </aside>

          {/* Hauptinhalt */}
          <main className="flex-1 min-w-0">{children}</main>
        </div>
      </body>
    </html>
  );
}