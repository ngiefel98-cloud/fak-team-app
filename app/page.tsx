'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Users, UserPlus, Shield, Trash2, CheckCircle2, AlertCircle, Hash,
  FileText, ArrowRightLeft, ChevronLeft, Save, TrendingUp, Award,
  Calendar, Plus, Sliders,
} from 'lucide-react';

interface Team {
  id: string;
  name: string;
  age_group?: string;
}

interface RadarStats {
  technik: number;
  taktik: number;
  athletik: number;
  zweikampf: number;
  mentalitaet: number;
  abschluss: number;
}

interface DevelopmentEntry {
  id: string;
  date: string;
  category: string;
  note: string;
  overall_snapshot: number;
}

interface Player {
  id: string;
  team_id: string | null;
  first_name: string;
  last_name: string;
  position?: string | null;
  secondary_position?: string | null;
  jersey_number?: number | null;
  availability?: string | null;
  birth_date?: string | null;
  preferred_foot?: string | null;
  height_cm?: number | null;
  potential_rating?: number | null;
  radar_stats?: RadarStats | null;
  development_logs?: DevelopmentEntry[] | null;
  notes?: string | null;
}

const DEFAULT_RADAR: RadarStats = {
  technik: 65,
  taktik: 65,
  athletik: 65,
  zweikampf: 65,
  mentalitaet: 70,
  abschluss: 65,
};

const RADAR_AXES: Array<{ key: keyof RadarStats; label: string }> = [
  { key: 'technik', label: 'Technik' },
  { key: 'taktik', label: 'Taktik' },
  { key: 'abschluss', label: 'Pass & Abschluss' },
  { key: 'zweikampf', label: 'Zweikampf' },
  { key: 'athletik', label: 'Athletik' },
  { key: 'mentalitaet', label: 'Mentalität' },
];

const POSITIONS = ['TW', 'IV', 'LV', 'RV', 'ZDM', 'ZM', 'ZOM', 'LA', 'RA', 'ST'];
const AVAILABILITY_OPTIONS = ['Verfügbar', 'Angeschlagen', 'Verletzt', 'Gesperrt'];
const FOOT_OPTIONS = ['Rechts', 'Links', 'Beidfüßig'];

function calculateOverall(stats?: RadarStats | null): number {
  const s = { ...DEFAULT_RADAR, ...(stats || {}) };
  const sum = s.technik + s.taktik + s.athletik + s.zweikampf + s.mentalitaet + s.abschluss;
  return Math.round(sum / 6);
}

// Interaktiver 6-Achsen NLZ-Spielerradar (SVG)
function NlzPlayerRadar({ stats }: { stats: RadarStats }) {
  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 88;
  const levels = [25, 50, 75, 100];

  const getPoint = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / RADAR_AXES.length - Math.PI / 2;
    const r = (Math.max(10, Math.min(100, value)) / 100) * maxR;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const polygonPoints = RADAR_AXES.map((axis, i) => {
    const pt = getPoint(i, stats[axis.key] ?? 65);
    return `${pt.x},${pt.y}`;
  }).join(' ');

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[300px] mx-auto select-none">
      {/* Hintergrund-Ringe */}
      {levels.map((lvl) => {
        const ringPts = RADAR_AXES.map((_, i) => {
          const p = getPoint(i, lvl);
          return `${p.x},${p.y}`;
        }).join(' ');
        return (
          <polygon
            key={lvl}
            points={ringPts}
            fill="none"
            stroke="#1e293b"
            strokeWidth="1"
          />
        );
      })}

      {/* Achsenlinien & Labels */}
      {RADAR_AXES.map((axis, i) => {
        const outer = getPoint(i, 100);
        const labelPt = getPoint(i, 122);
        const val = stats[axis.key] ?? 65;
        return (
          <g key={axis.key}>
            <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="#1e293b" strokeWidth="1" />
            <text
              x={labelPt.x}
              y={labelPt.y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-slate-300 text-[9px] font-semibold"
            >
              {axis.label} ({val})
            </text>
          </g>
        );
      })}

      {/* Spieler-Fläche */}
      <polygon
        points={polygonPoints}
        fill="rgba(56, 189, 248, 0.24)"
        stroke="#38bdf8"
        strokeWidth="2"
      />

      {/* Eckpunkte */}
      {RADAR_AXES.map((axis, i) => {
        const pt = getPoint(i, stats[axis.key] ?? 65);
        return <circle key={axis.key} cx={pt.x} cy={pt.y} r="3.5" fill="#38bdf8" />;
      })}
    </svg>
  );
}

export default function KaderPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<string>('ALL');

  // Ausgewählte Spielerakte (Detail- & Bearbeitungsmodus)
  const [activePlayerId, setActivePlayerId] = useState<string | null>(null);

  // Formular: Neue Spielerakte
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [assignTeamId, setAssignTeamId] = useState('');
  const [position, setPosition] = useState('ZM');
  const [jerseyNumber, setJerseyNumber] = useState('');
  const [notes, setNotes] = useState('');

  // Formular: Spielerakte bearbeiten
  const [editFirst, setEditFirst] = useState('');
  const [editLast, setEditLast] = useState('');
  const [editTeamId, setEditTeamId] = useState('');
  const [editPos, setEditPos] = useState('ZM');
  const [editSecPos, setEditSecPos] = useState('');
  const [editNum, setEditNum] = useState('');
  const [editAvail, setEditAvail] = useState('Verfügbar');
  const [editBirthDate, setEditBirthDate] = useState('');
  const [editFoot, setEditFoot] = useState('Rechts');
  const [editHeight, setEditHeight] = useState('');
  const [editPotential, setEditPotential] = useState(78);
  const [editNotes, setEditNotes] = useState('');
  const [editRadar, setEditRadar] = useState<RadarStats>(DEFAULT_RADAR);
  const [editLogs, setEditLogs] = useState<DevelopmentEntry[]>([]);

  // Neuer Entwicklungs-Meilenstein in der Akte
  const [logCategory, setLogCategory] = useState('Entwicklungsgespräch');
  const [logNote, setLogNote] = useState('');

  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  async function loadData() {
    setLoading(true);
    setErrorMessage('');
    try {
      const [teamsRes, playersRes] = await Promise.all([
        supabase.from('teams').select('id, name, age_group').order('created_at', { ascending: true }),
        supabase.from('players').select('*').order('last_name', { ascending: true }),
      ]);

      if (teamsRes.error) setErrorMessage('Teams konnten nicht geladen werden: ' + teamsRes.error.message);
      else if (teamsRes.data) {
        setTeams(teamsRes.data);
        if (teamsRes.data.length > 0 && !assignTeamId) setAssignTeamId(teamsRes.data[0].id);
      }

      if (playersRes.error) setErrorMessage('Spieler konnten nicht geladen werden: ' + playersRes.error.message);
      else if (playersRes.data) setPlayers(playersRes.data);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Verbindungsfehler');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function showSuccess(msg: string) {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 3500);
  }

  function openPlayerDossier(player: Player) {
    setActivePlayerId(player.id);
    setEditFirst(player.first_name);
    setEditLast(player.last_name);
    setEditTeamId(player.team_id || '');
    setEditPos(player.position || 'ZM');
    setEditSecPos(player.secondary_position || '');
    setEditNum(player.jersey_number ? String(player.jersey_number) : '');
    setEditAvail(player.availability || 'Verfügbar');
    setEditBirthDate(player.birth_date || '');
    setEditFoot(player.preferred_foot || 'Rechts');
    setEditHeight(player.height_cm ? String(player.height_cm) : '');
    setEditPotential(player.potential_rating || 78);
    setEditNotes(player.notes || '');
    setEditRadar({ ...DEFAULT_RADAR, ...(player.radar_stats || {}) });
    setEditLogs(Array.isArray(player.development_logs) ? player.development_logs : []);
  }

  async function savePlayerDossier(e: React.FormEvent) {
    e.preventDefault();
    if (!activePlayerId || !editFirst.trim() || !editLast.trim()) return;
    setErrorMessage('');

    const payload = {
      first_name: editFirst.trim(),
      last_name: editLast.trim(),
      team_id: editTeamId || null,
      position: editPos,
      secondary_position: editSecPos.trim() || null,
      jersey_number: editNum ? Number(editNum) : null,
      availability: editAvail,
      birth_date: editBirthDate || null,
      preferred_foot: editFoot,
      height_cm: editHeight ? Number(editHeight) : null,
      potential_rating: Number(editPotential),
      radar_stats: editRadar,
      development_logs: editLogs,
      notes: editNotes.trim() || null,
    };

    const { data, error } = await supabase
      .from('players')
      .update(payload)
      .eq('id', activePlayerId)
      .select()
      .single();

    if (error) {
      setErrorMessage('Spielerakte konnte nicht gespeichert werden: ' + error.message);
      return;
    }

    if (data) {
      setPlayers((prev) => prev.map((p) => (p.id === activePlayerId ? data : p)));
      showSuccess(`NLZ-Spielerakte von ${data.first_name} ${data.last_name} gespeichert.`);
    }
  }

  function addDevelopmentEntry() {
    if (!logNote.trim()) return;
    const entry: DevelopmentEntry = {
      id: crypto.randomUUID(),
      date: new Date().toISOString().slice(0, 10),
      category: logCategory,
      note: logNote.trim(),
      overall_snapshot: calculateOverall(editRadar),
    };
    setEditLogs((prev) => [entry, ...prev]);
    setLogNote('');
  }

  function removeDevelopmentEntry(id: string) {
    setEditLogs((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleCreatePlayer(e: React.FormEvent) {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) return;
    setErrorMessage('');

    const { data, error } = await supabase
      .from('players')
      .insert([
        {
          team_id: assignTeamId || null,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          position,
          jersey_number: jerseyNumber ? Number(jerseyNumber) : null,
          availability: 'Verfügbar',
          radar_stats: DEFAULT_RADAR,
          potential_rating: 78,
          development_logs: [],
          notes: notes.trim() || null,
        },
      ])
      .select()
      .single();

    if (error) {
      setErrorMessage('Spielerakte konnte nicht gespeichert werden: ' + error.message);
      return;
    }

    if (data) {
      setPlayers((prev) => [...prev, data]);
      setFirstName('');
      setLastName('');
      setJerseyNumber('');
      setNotes('');
      showSuccess(`${data.first_name} ${data.last_name} angelegt.`);
    }
  }

  async function reassignPlayerTeam(playerId: string, newTeamId: string) {
    const cleanTeamId = newTeamId || null;
    const { error } = await supabase
      .from('players')
      .update({ team_id: cleanTeamId })
      .eq('id', playerId);

    if (!error) {
      setPlayers((prev) =>
        prev.map((p) => (p.id === playerId ? { ...p, team_id: cleanTeamId } : p))
      );
      showSuccess('Mannschaftszuordnung aktualisiert.');
    }
  }

  async function updateAvailability(playerId: string, newStatus: string) {
    const { error } = await supabase
      .from('players')
      .update({ availability: newStatus })
      .eq('id', playerId);

    if (!error) {
      setPlayers((prev) =>
        prev.map((p) => (p.id === playerId ? { ...p, availability: newStatus } : p))
      );
    }
  }

  async function deletePlayer(id: string) {
    if (!confirm('Diese Spielerakte wirklich löschen?')) return;
    await supabase.from('players').delete().eq('id', id);
    setPlayers((prev) => prev.filter((p) => p.id !== id));
    if (activePlayerId === id) setActivePlayerId(null);
  }

  const getTeamName = (teamId: string | null) => {
    if (!teamId) return 'Nicht zugeordnet';
    const found = teams.find((t) => t.id === teamId);
    return found ? `${found.name} (${found.age_group || ''})` : 'Unbekannt';
  };

  const activePlayer = players.find((p) => p.id === activePlayerId) || null;

  // =========================================================================
  // NLZ-SPIELERAKTE DETAIL- & BEARBEITUNGSANSICHT
  // =========================================================================
  if (activePlayer) {
    const currentOverall = calculateOverall(editRadar);

    return (
      <div className="min-h-screen bg-[#090d16] text-slate-100 p-6 md:p-8">
        <form onSubmit={savePlayerDossier} className="max-w-7xl mx-auto space-y-6">
          {/* Header */}
          <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setActivePlayerId(null)}
                className="text-xs font-medium text-slate-400 hover:text-sky-400 flex items-center gap-1 transition"
              >
                <ChevronLeft className="w-4 h-4" />
                Zurück zur Kaderübersicht
              </button>

              <div className="flex flex-wrap items-center gap-3">
                <span className="px-3 py-1 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 text-sm font-bold">
                  OVR {currentOverall}
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold">
                  Potenzial {editPotential}
                </span>
                <h1 className="text-2xl font-semibold text-white">
                  {editFirst} {editLast}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => deletePlayer(activePlayer.id)}
                className="bg-slate-900 hover:bg-rose-500/20 text-rose-400 border border-slate-800 px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <Trash2 className="w-4 h-4" />
                Löschen
              </button>

              <button
                type="submit"
                className="bg-sky-500 hover:bg-sky-400 text-slate-950 px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition"
              >
                <Save className="w-4 h-4" />
                NLZ-Akte speichern
              </button>
            </div>
          </header>

          {statusMessage && (
            <div className="bg-sky-500/10 border border-sky-500/30 text-sky-200 rounded-xl p-3.5 text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl p-3.5 text-xs font-medium">
              {errorMessage}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Spalte 1 (5/12): NLZ-Spielerradar & Leistungsregler */}
            <div className="lg:col-span-5 bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-sky-400" />
                  NLZ-Kompetenzprofil & Spielerradar
                </h2>
                <span className="text-xs font-bold text-sky-400">Level {currentOverall} / 99</span>
              </div>

              <div className="bg-slate-950/90 border border-slate-800/80 rounded-2xl p-4">
                <NlzPlayerRadar stats={editRadar} />
              </div>

              <div className="space-y-3">
                {RADAR_AXES.map((axis) => {
                  const val = editRadar[axis.key];
                  return (
                    <div key={axis.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300 font-medium">{axis.label}</span>
                        <span className="font-bold text-sky-400">{val}</span>
                      </div>
                      <input
                        type="range"
                        min={30}
                        max={99}
                        value={val}
                        onChange={(e) =>
                          setEditRadar((prev) => ({
                            ...prev,
                            [axis.key]: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-sky-400 cursor-pointer"
                      />
                    </div>
                  );
                })}

                <div className="pt-2 border-t border-slate-800/80 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-amber-300 font-medium flex items-center gap-1">
                      <Award className="w-3.5 h-3.5" />
                      Potenzial-Bewertung (Perspektive)
                    </span>
                    <span className="font-bold text-amber-400">{editPotential}</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={99}
                    value={editPotential}
                    onChange={(e) => setEditPotential(Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Spalte 2 (7/12): Stammdaten bearbeiten & mitwachsende Entwicklungsakte */}
            <div className="lg:col-span-7 space-y-6">
              {/* Stammdaten & Athletik */}
              <div className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
                <h2 className="text-sm font-semibold text-white border-b border-slate-800/80 pb-3">
                  Stammdaten, Positionen & Status bearbeiten
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Vorname *</label>
                    <input
                      type="text"
                      value={editFirst}
                      onChange={(e) => setEditFirst(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Nachname *</label>
                    <input
                      type="text"
                      value={editLast}
                      onChange={(e) => setEditLast(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Mannschaft / Jahrgang</label>
                    <select
                      value={editTeamId}
                      onChange={(e) => setEditTeamId(e.target.value)}
                      className="w-full bg-slate-950 border border-sky-500/40 rounded-xl px-3 py-2 text-xs font-semibold text-white"
                    >
                      <option value="">-- Ohne Mannschaft --</option>
                      {teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Hauptposition</label>
                    <select
                      value={editPos}
                      onChange={(e) => setEditPos(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                    >
                      {POSITIONS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Nebenposition</label>
                    <input
                      type="text"
                      placeholder="z. B. ZOM / LA"
                      value={editSecPos}
                      onChange={(e) => setEditSecPos(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Rückennummer</label>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={editNum}
                      onChange={(e) => setEditNum(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Status</label>
                    <select
                      value={editAvail}
                      onChange={(e) => setEditAvail(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                    >
                      {AVAILABILITY_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Geburtsdatum</label>
                    <input
                      type="date"
                      value={editBirthDate}
                      onChange={(e) => setEditBirthDate(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Starker Fuß</label>
                    <select
                      value={editFoot}
                      onChange={(e) => setEditFoot(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                    >
                      {FOOT_OPTIONS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Körpergröße (cm)</label>
                    <input
                      type="number"
                      placeholder="z. B. 178"
                      value={editHeight}
                      onChange={(e) => setEditHeight(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Pass-Nr., Spielberechtigung & Basis-Notizen
                  </label>
                  <textarea
                    rows={2}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200"
                  />
                </div>
              </div>

              {/* Mitwachsende Entwicklungsakte / Meilensteine */}
              <div className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                  <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-sky-400" />
                    Mitwachsende NLZ-Entwicklungsakte ({editLogs.length} Einträge)
                  </h2>
                  <span className="text-[11px] text-slate-400">
                    Speichert Rating-Verlauf & Trainer-Feedback
                  </span>
                </div>

                {/* Neuen Entwicklungs-Eintrag erfassen */}
                <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={logCategory}
                      onChange={(e) => setLogCategory(e.target.value)}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-sky-300 font-semibold"
                    >
                      <option value="Entwicklungsgespräch">Entwicklungsgespräch</option>
                      <option value="Spielbewertung">Spielbewertung</option>
                      <option value="Trainingsfokus">Trainingsfokus / Zielvereinbarung</option>
                      <option value="Athletik & Reha">Athletik & Belastungssteuerung</option>
                    </select>

                    <input
                      type="text"
                      placeholder="Entwicklungsziel, Stärke oder Beobachtung eintragen..."
                      value={logNote}
                      onChange={(e) => setLogNote(e.target.value)}
                      className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                    />

                    <button
                      type="button"
                      onClick={addDevelopmentEntry}
                      className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Eintrag hinzufügen
                    </button>
                  </div>
                </div>

                {/* Verlauf der Einträge */}
                {editLogs.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-4">
                    Noch keine Entwicklungseinträge dokumentiert. Erfasse oben das erste Feedback (klicke danach oben rechts auf „NLZ-Akte speichern“).
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {editLogs.map((item) => (
                      <div
                        key={item.id}
                        className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-sky-500/15 text-sky-300">
                              {item.category}
                            </span>
                            <span className="text-[11px] text-slate-400 flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {item.date}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-amber-300">
                              Stand: OVR {item.overall_snapshot}
                            </span>
                          </div>
                          <p className="text-xs text-slate-200 leading-relaxed">{item.note}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeDevelopmentEntry(item.id)}
                          className="text-slate-600 hover:text-rose-400 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </form>
      </div>
    );
  }

  // =========================================================================
  // KADERÜBERSICHT MIT BEWERTUNGSLEVEL & KLICK IN DIE NLZ-AKTE
  // =========================================================================
  const filteredPlayers = players.filter((p) => {
    if (selectedTeamFilter === 'ALL') return true;
    if (selectedTeamFilter === 'UNASSIGNED') return !p.team_id;
    return p.team_id === selectedTeamFilter;
  });

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400">
                <Users className="w-5 h-5" />
              </span>
              NLZ-Kader & Spielerakten
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Klicke auf einen Spieler, um seinen Spielerradar, sein Bewertungslevel und seine Entwicklungsakte zu öffnen.
            </p>
          </div>
        </header>

        {statusMessage && (
          <div className="bg-sky-500/10 border border-sky-500/30 text-sky-200 rounded-xl p-3.5 text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl p-3.5 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Filter nach Mannschaft / Jahrgang */}
        <section className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedTeamFilter('ALL')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
              selectedTeamFilter === 'ALL'
                ? 'bg-sky-500 text-slate-950 border-sky-400'
                : 'bg-slate-900/70 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            Alle Spieler ({players.length})
          </button>

          {teams.map((t) => {
            const count = players.filter((p) => p.team_id === t.id).length;
            const isSelected = selectedTeamFilter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSelectedTeamFilter(t.id);
                  setAssignTeamId(t.id);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-2 transition ${
                  isSelected
                    ? 'bg-sky-500 text-slate-950 border-sky-400'
                    : 'bg-slate-900/70 text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                <Shield className={`w-3.5 h-3.5 ${isSelected ? 'text-slate-950' : 'text-sky-400'}`} />
                <span>{t.name}</span>
                <span className="text-[10px] px-1.5 rounded-full bg-slate-800 text-slate-300">
                  {count}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setSelectedTeamFilter('UNASSIGNED')}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition ${
              selectedTeamFilter === 'UNASSIGNED'
                ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold'
                : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            Ohne Zuordnung ({players.filter((p) => !p.team_id).length})
          </button>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Links: Neue Spielerakte anlegen */}
          <form
            onSubmit={handleCreatePlayer}
            className="lg:col-span-4 bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4 h-fit"
          >
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-sky-400" />
              Neue Spielerakte anlegen
            </h2>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Mannschaft</label>
                <select
                  value={assignTeamId}
                  onChange={(e) => setAssignTeamId(e.target.value)}
                  className="w-full bg-slate-950 border border-sky-500/40 rounded-xl px-3 py-2 text-xs font-semibold text-white"
                >
                  <option value="">-- Keine Mannschaft --</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Vorname *</label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Nachname *</label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Position</label>
                  <select
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200"
                  >
                    {POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Rückennummer</label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={jerseyNumber}
                    onChange={(e) => setJerseyNumber(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Notiz (optional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold py-2.5 rounded-xl text-xs transition"
            >
              Spielerakte speichern
            </button>
          </form>

          {/* Rechts: Kaderliste mit Rating-Badge & Klick in die Akte */}
          <div className="lg:col-span-8 bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <h2 className="text-sm font-semibold text-white">
                Kaderliste:{' '}
                <span className="text-sky-400">
                  {selectedTeamFilter === 'ALL'
                    ? 'Alle Jahrgänge'
                    : selectedTeamFilter === 'UNASSIGNED'
                    ? 'Ohne Zuordnung'
                    : getTeamName(selectedTeamFilter)}
                </span>
              </h2>
              <span className="text-xs text-slate-400">{filteredPlayers.length} Spieler</span>
            </div>

            {loading ? (
              <p className="text-xs text-slate-400 py-6">Lade Kader...</p>
            ) : filteredPlayers.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Keine Spieler in dieser Auswahl vorhanden.
              </p>
            ) : (
              <div className="space-y-2.5">
                {filteredPlayers.map((player) => {
                  const ovr = calculateOverall(player.radar_stats);
                  const logsCount = Array.isArray(player.development_logs)
                    ? player.development_logs.length
                    : 0;

                  return (
                    <div
                      key={player.id}
                      onClick={() => openPlayerDossier(player)}
                      className="cursor-pointer bg-slate-950/90 border border-slate-800 hover:border-sky-500/50 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/30 flex flex-col items-center justify-center shrink-0">
                          <span className="text-[9px] uppercase text-sky-400 font-bold leading-none">
                            OVR
                          </span>
                          <span className="text-sm font-extrabold text-white leading-tight">
                            {ovr}
                          </span>
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm text-white group-hover:text-sky-400 transition">
                              {player.jersey_number ? `#${player.jersey_number} ` : ''}
                              {player.first_name} {player.last_name}
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                              {player.position || 'MF'}
                            </span>
                            {logsCount > 0 && (
                              <span className="text-[10px] px-2 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/20">
                                {logsCount} {logsCount === 1 ? 'Eintrag' : 'Einträge'}
                              </span>
                            )}
                          </div>
                          {player.notes && (
                            <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-1 truncate">
                              <FileText className="w-3 h-3 text-slate-500 shrink-0" />
                              <span className="truncate">{player.notes}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-2 self-end sm:self-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          value={player.availability || 'Verfügbar'}
                          onChange={(e) => updateAvailability(player.id, e.target.value)}
                          className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
                        >
                          {AVAILABILITY_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
                          <ArrowRightLeft className="w-3 h-3 text-sky-400" />
                          <select
                            value={player.team_id || ''}
                            onChange={(e) => reassignPlayerTeam(player.id, e.target.value)}
                            className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none"
                          >
                            <option value="" className="bg-slate-900">
                              Ohne Team
                            </option>
                            {teams.map((t) => (
                              <option key={t.id} value={t.id} className="bg-slate-900">
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          onClick={() => openPlayerDossier(player)}
                          className="bg-sky-500/15 hover:bg-sky-500 hover:text-slate-950 text-sky-300 border border-sky-500/30 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition"
                        >
                          Akte
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}