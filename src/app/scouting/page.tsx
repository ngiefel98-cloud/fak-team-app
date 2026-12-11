'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Binoculars,
  UserPlus,
  Search,
  Trash2,
  ArrowUpRight,
  Building2,
  Calendar,
} from 'lucide-react';

interface ScoutingReport {
  id: string;
  player_name: string;
  current_club: string;
  birth_year: number | null;
  position: string;
  rating: string;
  notes: string;
  created_at: string;
}

export default function ScoutingPage() {
  const [reports, setReports] = useState<ScoutingReport[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter
  const [ratingFilter, setRatingFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Formularfelder
  const [playerName, setPlayerName] = useState('');
  const [currentClub, setCurrentClub] = useState('');
  const [birthYear, setBirthYear] = useState('2010');
  const [position, setPosition] = useState('ZM');
  const [rating, setRating] = useState('A');
  const [notes, setNotes] = useState('');

  async function loadReports() {
    setLoading(true);
    const { data } = await supabase
      .from('scouting_reports')
      .select('*')
      .order('created_at', { ascending: false });

    if (data) setReports(data);
    setLoading(false);
  }

  useEffect(() => {
    loadReports();
  }, []);

  async function addReport(e: React.FormEvent) {
    e.preventDefault();
    if (!playerName.trim()) return;

    const { error } = await supabase.from('scouting_reports').insert([
      {
        player_name: playerName,
        current_club: currentClub || 'Unbekannt',
        birth_year: birthYear ? parseInt(birthYear) : null,
        position,
        rating,
        notes,
      },
    ]);

    if (!error) {
      setPlayerName('');
      setCurrentClub('');
      setNotes('');
      loadReports();
    } else {
      alert('Fehler beim Speichern: ' + error.message);
    }
  }

  async function deleteReport(id: string) {
    await supabase.from('scouting_reports').delete().eq('id', id);
    loadReports();
  }

  // Talent direkt in den eigenen Kader übernehmen
  async function promoteToSquad(report: ScoutingReport) {
    const parts = report.player_name.trim().split(' ');
    const firstName = parts[0] || report.player_name;
    const lastName = parts.slice(1).join(' ') || '(Scout)';

    const { error } = await supabase.from('players').insert([
      {
        first_name: firstName,
        last_name: lastName,
        primary_position: report.position,
        preferred_foot: 'Rechts',
        status: 'Fit',
      },
    ]);

    if (!error) {
      alert(`${report.player_name} wurde erfolgreich in deinen Kader übernommen!`);
    } else {
      alert('Fehler bei Übernahme: ' + error.message);
    }
  }

  const getRatingBadge = (r: string) => {
    switch (r) {
      case 'A':
        return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
      case 'B':
        return 'bg-sky-500/15 text-sky-400 border-sky-500/30';
      case 'C':
        return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
      default:
        return 'bg-slate-800 text-slate-400 border-slate-700';
    }
  };

  const filteredReports = reports.filter((r) => {
    const matchesRating = ratingFilter === 'ALL' || r.rating === ratingFilter;
    const matchesSearch =
      r.player_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.current_club || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.position.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesRating && matchesSearch;
  });

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
            <Binoculars className="w-6 h-6 text-emerald-400" />
            Scouting & Schattenkader
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Externe Talente bewerten (A–D), Schattenkader pflegen und bei Verpflichtung direkt in deinen Kader übernehmen.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3 py-1.5 rounded-lg font-semibold">
            A-Talente: {reports.filter((r) => r.rating === 'A').length}
          </span>
          <span className="bg-slate-900 text-slate-300 border border-slate-800 px-3 py-1.5 rounded-lg">
            Gesamt: {reports.length}
          </span>
        </div>
      </header>

      {/* Digitaler Scouting-Bogen */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-emerald-400" />
          Neuen Scouting-Bericht erfassen
        </h2>

        <form onSubmit={addReport} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <input
              type="text"
              placeholder="Spielername (Vor- & Nachname)"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              placeholder="Aktueller Verein"
              value={currentClub}
              onChange={(e) => setCurrentClub(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            />
            <input
              type="number"
              placeholder="Jahrgang (z. B. 2010)"
              value={birthYear}
              onChange={(e) => setBirthYear(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            />
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm"
            >
              <option value="TW">TW (Torwart)</option>
              <option value="IV">IV (Innenverteidiger)</option>
              <option value="AV">AV (Außenverteidiger)</option>
              <option value="ZM">ZM (Zentrales Mittelfeld)</option>
              <option value="OM">OM (Offensives Mittelfeld)</option>
              <option value="AS">AS (Außenstürmer)</option>
              <option value="ST">ST (Stürmer)</option>
            </select>
            <select
              value={rating}
              onChange={(e) => setRating(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm font-semibold"
            >
              <option value="A">Rating A (Sofort verpflichten)</option>
              <option value="B">Rating B (Schattenkader / Probetraining)</option>
              <option value="C">Rating C (Weiter beobachten)</option>
              <option value="D">Rating D (Aktuell kein NLZ-Niveau)</option>
            </select>
          </div>

          <div className="flex flex-col md:flex-row gap-3">
            <input
              type="text"
              placeholder="Beobachtungsnotizen (Spielort, Gegner, Stärken, Tempo, Spielintelligenz...)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold rounded-lg px-6 py-2 text-sm transition shrink-0"
            >
              + Bericht speichern
            </button>
          </div>
        </form>
      </section>

      {/* Filter- & Suchleiste */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Nach Name, Verein oder Position suchen..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2">
          {['ALL', 'A', 'B', 'C', 'D'].map((r) => (
            <button
              key={r}
              onClick={() => setRatingFilter(r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                ratingFilter === r
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {r === 'ALL' ? 'Alle' : `Rating ${r}`}
            </button>
          ))}
        </div>
      </div>

      {/* Beobachtungsliste */}
      {loading ? (
        <p className="text-sm text-slate-400">Lade Scouting-Datenbank...</p>
      ) : filteredReports.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-sm text-slate-400">
          Keine Scouting-Berichte gefunden. Trage oben dein erstes beobachtetes Talent ein!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredReports.map((report) => (
            <div
              key={report.id}
              className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="bg-slate-800 text-slate-200 text-xs font-bold px-2 py-0.5 rounded">
                        {report.position}
                      </span>
                      <h3 className="font-bold text-lg text-slate-100">
                        {report.player_name}
                      </h3>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-slate-400 mt-1.5">
                      <span className="flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-500" />
                        {report.current_club}
                      </span>
                      {report.birth_year && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-500" />
                          Jg. {report.birth_year}
                        </span>
                      )}
                    </div>
                  </div>

                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full border ${getRatingBadge(
                      report.rating
                    )}`}
                  >
                    Rating {report.rating}
                  </span>
                </div>

                {report.notes && (
                  <p className="text-sm text-slate-300 bg-slate-950 border border-slate-800/80 rounded-lg p-3">
                    {report.notes}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                <button
                  onClick={() => promoteToSquad(report)}
                  className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition"
                >
                  <ArrowUpRight className="w-4 h-4" />
                  In eigenen Kader übernehmen
                </button>
                <button
                  onClick={() => deleteReport(report.id)}
                  className="text-slate-500 hover:text-rose-400 transition p-1"
                  title="Bericht löschen"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}