'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Users,
  UserPlus,
  Shield,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Hash,
  FileText,
  ArrowRightLeft,
} from 'lucide-react';

interface Team {
  id: string;
  name: string;
  age_group?: string;
}

interface Player {
  id: string;
  team_id: string | null;
  first_name: string;
  last_name: string;
  position?: string | null;
  jersey_number?: number | null;
  availability?: string | null;
  birth_date?: string | null;
  notes?: string | null;
}

const POSITIONS = ['TW', 'IV', 'LV', 'RV', 'ZDM', 'ZM', 'ZOM', 'LA', 'RA', 'ST'];
const AVAILABILITY_OPTIONS = ['Verfügbar', 'Angeschlagen', 'Verletzt', 'Gesperrt'];

export default function PlayersPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<string>('ALL');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [assignTeamId, setAssignTeamId] = useState('');
  const [position, setPosition] = useState('ZM');
  const [jerseyNumber, setJerseyNumber] = useState('');
  const [notes, setNotes] = useState('');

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

      if (teamsRes.error) {
        setErrorMessage('Mannschaften konnten nicht geladen werden: ' + teamsRes.error.message);
      } else if (teamsRes.data) {
        setTeams(teamsRes.data);
        if (teamsRes.data.length > 0 && !assignTeamId) {
          setAssignTeamId(teamsRes.data[0].id);
        }
      }

      if (playersRes.error) {
        setErrorMessage('Spieler konnten nicht geladen werden: ' + playersRes.error.message);
      } else if (playersRes.data) {
        setPlayers(playersRes.data);
      }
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
      showSuccess(`${data.first_name} ${data.last_name} gespeichert.`);
    }
  }

  async function reassignPlayerTeam(playerId: string, newTeamId: string) {
    const cleanTeamId = newTeamId || null;
    const { error } = await supabase
      .from('players')
      .update({ team_id: cleanTeamId })
      .eq('id', playerId);

    if (error) {
      setErrorMessage('Zuordnung fehlgeschlagen: ' + error.message);
      return;
    }

    setPlayers((prev) =>
      prev.map((p) => (p.id === playerId ? { ...p, team_id: cleanTeamId } : p))
    );
    showSuccess('Mannschaftszuordnung aktualisiert.');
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
  }

  const getTeamName = (teamId: string | null) => {
    if (!teamId) return 'Nicht zugeordnet';
    const found = teams.find((t) => t.id === teamId);
    return found ? `${found.name} (${found.age_group || ''})` : 'Unbekannt';
  };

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
              Kader & Spielerakten
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Alle Spielerakten verwalten, Verfügbarkeit setzen und Jahrgängen zuordnen.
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
          {/* Links: Neue Spielerakte */}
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

          {/* Rechts: Kaderliste */}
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
                {filteredPlayers.map((player) => (
                  <div
                    key={player.id}
                    className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-xs font-bold text-sky-400 shrink-0">
                        {player.jersey_number ? `#${player.jersey_number}` : <Hash className="w-3.5 h-3.5 text-slate-500" />}
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-white">
                            {player.first_name} {player.last_name}
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                            {player.position || 'MF'}
                          </span>
                        </div>
                        {player.notes && (
                          <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                            <FileText className="w-3 h-3 text-slate-500" />
                            <span>{player.notes}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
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
                        onClick={() => deletePlayer(player.id)}
                        className="text-slate-600 hover:text-rose-400 p-1.5"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}