'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Dumbbell,
  Sparkles,
  Loader2,
  Save,
  Trash2,
  Plus,
  Clock,
  Users,
  Maximize2,
  CheckCircle2,
  Video,
  Calendar,
  FolderOpen,
  Printer,
  Target,
  Shield,
  UserCheck,
  UserX,
  Activity,
  Pencil,
  Eraser,
  CircleDot,
  Triangle,
  Move,
  Layers,
  Package,
  Sliders,
} from 'lucide-react';

interface Team {
  id: string;
  name: string;
  age_group: string;
}

interface Player {
  id: string;
  team_id: string | null;
  first_name: string;
  last_name: string;
  position?: string;
  jersey_number?: number | null;
}

type AttendanceStatus = 'present' | 'injured' | 'absent';

interface BoardItem {
  id: string;
  type: 'player' | 'cone' | 'ball' | 'goal';
  label: string;
  x: number;
  y: number;
  team: 'home' | 'opp' | 'neutral';
}

interface BoardLine {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  style: 'pass' | 'run';
  color: string;
}

interface Exercise {
  phase: string;
  title: string;
  duration_min: number;
  field_size: string;
  material?: string;
  organization: string;
  rules_and_flow?: string;
  progression?: string;
  coaching_points: string[];
  board_items?: BoardItem[];
  board_lines?: BoardLine[];
}

interface TrainingSession {
  id: string;
  team_id: string | null;
  title: string;
  training_date: string;
  focus_topic: string;
  intensity: string;
  duration_minutes: number;
  linked_game_session_id: string | null;
  attendance?: Record<string, AttendanceStatus>;
  exercises: Exercise[];
  created_at: string;
}

interface VideoSessionOption {
  id: string;
  title: string;
  session_date: string;
}

const QUICK_TOPICS = [
  'Spielaufbau gegen hohes Pressing',
  'Gegenpressing (5-Sekunden-Regel)',
  'Flügelspiel & Strafraumbesetzung',
  'Kompakter Mittelfeldblock & Verschieben',
  'Offensiv- & Defensiv-Standards',
  'Schnelles Umschalten nach Ballgewinn',
];

export default function TrainingPlannerPage() {
  // Mannschaften & Kader
  const [teams, setTeams] = useState<Team[]>([]);
  const [activeTeamId, setActiveTeamId] = useState<string>('');
  const [showNewTeamForm, setShowNewTeamForm] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamAgeGroup, setNewTeamAgeGroup] = useState('U19 / Herren');

  const [players, setPlayers] = useState<Player[]>([]);
  const [showAddPlayerForm, setShowAddPlayerForm] = useState(false);
  const [newPlayerFirst, setNewPlayerFirst] = useState('');
  const [newPlayerLast, setNewPlayerLast] = useState('');
  const [newPlayerPos, setNewPlayerPos] = useState('MF');
  const [newPlayerNum, setNewPlayerNum] = useState('');

  // Anwesenheitsliste für die Einheit
  const [attendance, setAttendance] = useState<Record<string, AttendanceStatus>>({});

  // Gespeicherte Einheiten & Video-Verknüpfung
  const [savedTrainings, setSavedTrainings] = useState<TrainingSession[]>([]);
  const [videoSessions, setVideoSessions] = useState<VideoSessionOption[]>([]);
  const [activeTrainingId, setActiveTrainingId] = useState<string>('');

  // Generator-Eingaben
  const [title, setTitle] = useState('Spielaufbau & Gegenpressing');
  const [trainingDate, setTrainingDate] = useState('2026-01-01');
  const [focusTopic, setFocusTopic] = useState('Spielaufbau gegen hohes Pressing');
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [intensity, setIntensity] = useState<'Niedrig' | 'Mittel' | 'Hoch'>('Mittel');
  const [linkedVideoSessionId, setLinkedVideoSessionId] = useState('');

  useEffect(() => {
    setTrainingDate(new Date().toISOString().split('T')[0]);
  }, []);

  // Übungen & Taktikfeld
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [selectedExerciseIdx, setSelectedExerciseIdx] = useState<number>(0);
  const [fieldView, setFieldView] = useState<'full' | 'half' | 'box'>('full');
  const [boardTool, setBoardTool] = useState<'move' | 'pass' | 'run'>('move');
  const [draggingItemId, setDraggingItemId] = useState<string | null>(null);
  const [drawingStart, setDrawingStart] = useState<{ x: number; y: number } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Status
  const [generating, setGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Mannschaften initial laden
  async function loadTeams() {
    const [{ data: teamRows }, { data: games }] = await Promise.all([
      supabase.from('teams').select('*').order('created_at', { ascending: true }),
      supabase
        .from('video_sessions')
        .select('id, title, session_date')
        .order('session_date', { ascending: false }),
    ]);

    if (games) setVideoSessions(games);

    if (teamRows && teamRows.length > 0) {
      setTeams(teamRows);
      if (!activeTeamId) {
        setActiveTeamId(teamRows[0].id);
      }
    } else {
      const { data: created } = await supabase
        .from('teams')
        .insert([{ name: '1. Mannschaft', age_group: 'Herren / U19' }])
        .select()
        .single();
      if (created) {
        setTeams([created]);
        setActiveTeamId(created.id);
      }
    }
  }

  // Kader & Trainingspläne der aktiven Mannschaft laden
  async function loadTeamWorkspace(teamId: string) {
    if (!teamId) return;

    const [{ data: teamPlayers }, { data: teamTrainings }] = await Promise.all([
      supabase
        .from('players')
        .select('*')
        .or(`team_id.eq.${teamId},team_id.is.null`)
        .order('jersey_number', { ascending: true })
        .order('last_name', { ascending: true }),
      supabase
        .from('training_sessions')
        .select('*')
        .eq('team_id', teamId)
        .order('training_date', { ascending: false })
        .order('created_at', { ascending: false }),
    ]);

    const loadedPlayers = teamPlayers || [];
    setPlayers(loadedPlayers);

    // Standard-Anwesenheit vorbelegen (alle anwesend)
    const defaultAttendance: Record<string, AttendanceStatus> = {};
    for (const p of loadedPlayers) {
      defaultAttendance[p.id] = 'present';
    }

    if (teamTrainings && teamTrainings.length > 0) {
      setSavedTrainings(teamTrainings);
      loadTrainingIntoEditor(teamTrainings[0], defaultAttendance);
    } else {
      setSavedTrainings([]);
      setAttendance(defaultAttendance);
      setActiveTrainingId('');
      setExercises([]);
    }
  }

  function loadTrainingIntoEditor(
    item: TrainingSession,
    fallbackAttendance?: Record<string, AttendanceStatus>
  ) {
    setActiveTrainingId(item.id);
    setTitle(item.title);
    setTrainingDate(item.training_date || new Date().toISOString().split('T')[0]);
    setFocusTopic(item.focus_topic || '');
    setIntensity((item.intensity as 'Niedrig' | 'Mittel' | 'Hoch') || 'Mittel');
    setDurationMinutes(item.duration_minutes || 90);
    setLinkedVideoSessionId(item.linked_game_session_id || '');
    setExercises(Array.isArray(item.exercises) ? item.exercises : []);
    if (item.attendance && Object.keys(item.attendance).length > 0) {
      setAttendance(item.attendance);
    } else if (fallbackAttendance) {
      setAttendance(fallbackAttendance);
    }
    setSelectedExerciseIdx(0);
    setErrorMessage('');
  }

  useEffect(() => {
    loadTeams();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (activeTeamId) {
      loadTeamWorkspace(activeTeamId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTeamId]);

  async function handleCreateTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!newTeamName.trim()) return;

    const { data, error } = await supabase
      .from('teams')
      .insert([{ name: newTeamName.trim(), age_group: newTeamAgeGroup }])
      .select()
      .single();

    if (error) {
      setErrorMessage('Mannschaft konnte nicht angelegt werden: ' + error.message);
      return;
    }

    if (data) {
      setTeams((prev) => [...prev, data]);
      setActiveTeamId(data.id);
      setNewTeamName('');
      setShowNewTeamForm(false);
    }
  }

  async function handleQuickAddPlayer(e: React.FormEvent) {
    e.preventDefault();
    if (!newPlayerFirst.trim() || !newPlayerLast.trim()) return;

    const { data, error } = await supabase
      .from('players')
      .insert([
        {
          team_id: activeTeamId || null,
          first_name: newPlayerFirst.trim(),
          last_name: newPlayerLast.trim(),
          position: newPlayerPos,
          jersey_number: newPlayerNum ? Number(newPlayerNum) : null,
        },
      ])
      .select()
      .single();

    if (error) {
      setErrorMessage('Spieler konnte nicht hinzugefügt werden: ' + error.message);
      return;
    }

    if (data) {
      setPlayers((prev) => [...prev, data]);
      setAttendance((prev) => ({ ...prev, [data.id]: 'present' }));
      setNewPlayerFirst('');
      setNewPlayerLast('');
      setNewPlayerNum('');
      setShowAddPlayerForm(false);
    }
  }

  function cyclePlayerAttendance(playerId: string) {
    setAttendance((prev) => {
      const current = prev[playerId] || 'present';
      const next: AttendanceStatus =
        current === 'present' ? 'injured' : current === 'injured' ? 'absent' : 'present';
      return { ...prev, [playerId]: next };
    });
  }

  // Anwesende Spieler automatisch berechnen
  const presentPlayersList = players.filter((p) => (attendance[p.id] || 'present') === 'present');
  const injuredPlayersList = players.filter((p) => attendance[p.id] === 'injured');
  const absentPlayersList = players.filter((p) => attendance[p.id] === 'absent');

  const presentGoalkeepersCount = presentPlayersList.filter((p) => p.position === 'TW').length;
  const presentFieldPlayersCount =
    players.length > 0 ? presentPlayersList.length - presentGoalkeepersCount : 14;
  const effectiveGkCount = players.length > 0 ? presentGoalkeepersCount : 2;

  const activeTeam = teams.find((t) => t.id === activeTeamId);

  // Trainingseinheit exakt für anwesende Spieler generieren
  async function generateTrainingPlan() {
    setErrorMessage('');
    setGenerating(true);

    try {
      let videoInsights = '';

      if (linkedVideoSessionId) {
        const { data: clips } = await supabase
          .from('video_clips')
          .select('title, tag_type, comment')
          .eq('session_id', linkedVideoSessionId)
          .in('tag_type', ['Schlecht', 'Taktik'])
          .limit(8);

        if (clips && clips.length > 0) {
          videoInsights = clips
            .map(
              (c) =>
                `- ${c.title} (${c.tag_type}): ${c.comment.replace(
                  /\n?<!--METRICS:[\s\S]*?-->/g,
                  ''
                )}`
            )
            .join('\n');
        }
      }

      const res = await fetch('/api/generate-training', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teamName: activeTeam?.name || 'Mannschaft',
          focusTopic,
          presentFieldPlayers: presentFieldPlayersCount,
          presentGoalkeepers: effectiveGkCount,
          durationMinutes,
          intensity,
          ageGroup: activeTeam?.age_group || 'Herren / U19',
          videoInsights,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erstellung fehlgeschlagen');

      if (data.session_title) setTitle(data.session_title);
      if (Array.isArray(data.exercises)) {
        setExercises(data.exercises);
        setSelectedExerciseIdx(0);
      }

      setStatusMessage(
        `Einheit für ${presentFieldPlayersCount} Feldspieler + ${effectiveGkCount} TW erstellt.`
      );
      setTimeout(() => setStatusMessage(''), 4000);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Unbekannter Fehler');
    } finally {
      setGenerating(false);
    }
  }

  async function saveTrainingSession() {
    setErrorMessage('');

    const payload = {
      team_id: activeTeamId || null,
      title: title.trim() || 'Trainingseinheit',
      training_date: trainingDate,
      focus_topic: focusTopic,
      intensity,
      duration_minutes: durationMinutes,
      linked_game_session_id: linkedVideoSessionId || null,
      attendance,
      exercises,
    };

    if (activeTrainingId) {
      const { data, error } = await supabase
        .from('training_sessions')
        .update(payload)
        .eq('id', activeTrainingId)
        .select()
        .single();

      if (error) {
        setErrorMessage('Fehler beim Speichern: ' + error.message);
        return;
      }
      if (data) {
        setSavedTrainings((prev) => prev.map((t) => (t.id === activeTrainingId ? data : t)));
      }
    } else {
      const { data, error } = await supabase
        .from('training_sessions')
        .insert([payload])
        .select()
        .single();

      if (error) {
        setErrorMessage('Fehler beim Speichern: ' + error.message);
        return;
      }
      if (data) {
        setActiveTrainingId(data.id);
        setSavedTrainings((prev) => [data, ...prev]);
      }
    }

    setStatusMessage(`Trainingsplan in "${activeTeam?.name}" gespeichert.`);
    setTimeout(() => setStatusMessage(''), 4000);
  }

  function createNewEmptySession() {
    setActiveTrainingId('');
    setTitle('Neue Trainingseinheit');
    setTrainingDate(new Date().toISOString().split('T')[0]);
    setExercises([
      {
        phase: 'Aufwärmen',
        title: 'Passkombination & Vororientierung',
        duration_min: 15,
        field_size: '22 x 22 Meter',
        material: '8 Hütchen, 6 Bälle, 2 Leibchenfarben',
        organization: 'Aufbau im Quadrat mit zentralem Doppelpass-Spieler.',
        rules_and_flow: 'Ball zirkuliert im Uhrzeigersinn, nach jedem Steilpass folgt ein Klatschball.',
        progression: 'Maximal 2 Kontakte und Richtungswechsel auf Trainerkommando.',
        coaching_points: ['Offene Körperstellung', 'Schulterblick vor Ballannahme', 'Sauberer erster Kontakt'],
        board_items: [
          { id: '1', type: 'player', label: 'A', x: 20, y: 25, team: 'home' },
          { id: '2', type: 'player', label: 'B', x: 80, y: 25, team: 'home' },
          { id: '3', type: 'player', label: 'C', x: 80, y: 75, team: 'home' },
          { id: '4', type: 'player', label: 'D', x: 20, y: 75, team: 'home' },
          { id: '5', type: 'player', label: 'Z', x: 50, y: 50, team: 'neutral' },
          { id: '6', type: 'ball', label: '', x: 23, y: 28, team: 'neutral' },
        ],
        board_lines: [],
      },
    ]);
    setSelectedExerciseIdx(0);
  }

  async function deleteTraining(id: string) {
    if (!confirm('Diesen Trainingsplan wirklich löschen?')) return;
    await supabase.from('training_sessions').delete().eq('id', id);
    const remaining = savedTrainings.filter((t) => t.id !== id);
    setSavedTrainings(remaining);
    if (remaining.length > 0) {
      loadTrainingIntoEditor(remaining[0]);
    } else {
      createNewEmptySession();
    }
  }

  function addCustomExercise() {
    const next: Exercise = {
      phase: 'Hauptteil',
      title: 'Neue Spielform',
      duration_min: 20,
      field_size: '35 x 30 Meter',
      material: '10 Hütchen, 2 Minitore, 8 Bälle',
      organization: `Teamaufteilung für ${presentFieldPlayersCount} Feldspieler + ${effectiveGkCount} TW.`,
      rules_and_flow: 'Spiel auf Ballbesitz mit anschließender Torabschluss-Zone.',
      progression: 'Zeitlimit von 6 Sekunden nach Ballgewinn für den Abschluss.',
      coaching_points: ['Tiefgang anbieten', 'Sofortiges Gegenpressing'],
      board_items: [
        { id: `p-${Date.now()}-1`, type: 'player', label: 'TW', x: 10, y: 50, team: 'home' },
        { id: `p-${Date.now()}-2`, type: 'player', label: '4', x: 30, y: 35, team: 'home' },
        { id: `p-${Date.now()}-3`, type: 'player', label: '5', x: 30, y: 65, team: 'home' },
        { id: `p-${Date.now()}-4`, type: 'player', label: '9', x: 65, y: 50, team: 'opp' },
      ],
      board_lines: [],
    };
    setExercises((prev) => [...prev, next]);
    setSelectedExerciseIdx(exercises.length);
  }

  function updateExerciseField<K extends keyof Exercise>(
    index: number,
    field: K,
    value: Exercise[K]
  ) {
    setExercises((prev) =>
      prev.map((ex, idx) => (idx === index ? { ...ex, [field]: value } : ex))
    );
  }

  function removeExercise(index: number) {
    setExercises((prev) => prev.filter((_, idx) => idx !== index));
    setSelectedExerciseIdx(0);
  }

  // Interaktives Taktikfeld: Objekte hinzufügen, verschieben & Linien zeichnen
  const activeExercise = exercises[selectedExerciseIdx] || null;

  function addBoardElement(type: BoardItem['type'], team: BoardItem['team'] = 'home') {
    if (!activeExercise) return;
    const currentItems = activeExercise.board_items || [];
    const nextLabel =
      type === 'player'
        ? String(currentItems.filter((i) => i.type === 'player').length + 1)
        : '';
    const newItem: BoardItem = {
      id: `item-${Date.now()}-${Math.random()}`,
      type,
      label: nextLabel,
      x: 50,
      y: 50,
      team,
    };
    updateExerciseField(selectedExerciseIdx, 'board_items', [...currentItems, newItem]);
  }

  function getSvgCoords(e: React.PointerEvent<SVGSVGElement>) {
    if (!svgRef.current) return { x: 50, y: 50 };
    const rect = svgRef.current.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    return {
      x: Math.max(4, Math.min(96, Number(xPct.toFixed(1)))),
      y: Math.max(6, Math.min(94, Number(yPct.toFixed(1)))),
    };
  }

  function handleBoardPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (!activeExercise) return;
    if (boardTool === 'pass' || boardTool === 'run') {
      const coords = getSvgCoords(e);
      setDrawingStart(coords);
    }
  }

  function handleBoardPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!activeExercise || !draggingItemId || boardTool !== 'move') return;
    const coords = getSvgCoords(e);
    const updated = (activeExercise.board_items || []).map((item) =>
      item.id === draggingItemId ? { ...item, x: coords.x, y: coords.y } : item
    );
    updateExerciseField(selectedExerciseIdx, 'board_items', updated);
  }

  function handleBoardPointerUp(e: React.PointerEvent<SVGSVGElement>) {
    if (draggingItemId) {
      setDraggingItemId(null);
    }
    if (drawingStart && activeExercise && (boardTool === 'pass' || boardTool === 'run')) {
      const endCoords = getSvgCoords(e);
      const dist = Math.hypot(endCoords.x - drawingStart.x, endCoords.y - drawingStart.y);
      if (dist > 3) {
        const newLine: BoardLine = {
          id: `line-${Date.now()}`,
          x1: drawingStart.x,
          y1: drawingStart.y,
          x2: endCoords.x,
          y2: endCoords.y,
          style: boardTool,
          color: boardTool === 'pass' ? '#f8fafc' : '#f59e0b',
        };
        updateExerciseField(selectedExerciseIdx, 'board_lines', [
          ...(activeExercise.board_lines || []),
          newLine,
        ]);
      }
      setDrawingStart(null);
    }
  }

  function clearBoardLines() {
    if (!activeExercise) return;
    updateExerciseField(selectedExerciseIdx, 'board_lines', []);
  }

  const totalPlannedMinutes = exercises.reduce((sum, ex) => sum + Number(ex.duration_min || 0), 0);

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header & Mannschafts-Switcher */}
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400">
                <Dumbbell className="w-5 h-5" />
              </span>
              Trainingszentrum & Taktik-Planer
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Mannschaften verwalten, Kader-Anwesenheit prüfen, Übungen detailliert planen & Taktikfeld gestalten.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={createNewEmptySession}
              className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition"
            >
              <Plus className="w-4 h-4 text-sky-400" />
              Neue Einheit
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition"
            >
              <Printer className="w-4 h-4 text-slate-400" />
              Drucken / PDF
            </button>

            <button
              type="button"
              onClick={saveTrainingSession}
              className="bg-sky-500 hover:bg-sky-400 text-slate-950 px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition"
            >
              <Save className="w-4 h-4" />
              In Mannschaft speichern
            </button>
          </div>
        </header>

        {/* Status- & Fehlermeldungen */}
        {statusMessage && (
          <div className="bg-sky-500/10 border border-sky-500/30 text-sky-200 rounded-xl p-3.5 text-xs font-medium flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl p-3.5 text-xs font-medium">
            {errorMessage}
          </div>
        )}

        {/* Mannschafts-Auswahl & Live-Kader-Anwesenheit */}
        <section className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-sky-400" />
                Aktive Mannschaft:
              </span>

              <select
                value={activeTeamId}
                onChange={(e) => setActiveTeamId(e.target.value)}
                className="bg-slate-950 border border-sky-500/40 text-white rounded-xl px-3.5 py-2 text-xs font-semibold min-w-[220px] focus:outline-none focus:border-sky-500"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.age_group})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowNewTeamForm(!showNewTeamForm)}
                className="bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 px-3 py-2 rounded-xl text-xs font-medium transition"
              >
                + Neue Mannschaft
              </button>
            </div>

            {/* Live-Kaderzähler */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="px-3 py-1 rounded-lg bg-sky-500/10 border border-sky-500/25 text-sky-300 font-semibold flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" />
                Anwesend: {presentFieldPlayersCount} Feld + {effectiveGkCount} TW
              </span>
              {injuredPlayersList.length > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300 font-medium">
                  Reha/Angeschlagen: {injuredPlayersList.length}
                </span>
              )}
              {absentPlayersList.length > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-300 font-medium">
                  Abwesend: {absentPlayersList.length}
                </span>
              )}
            </div>
          </div>

          {/* Neues Team Formular */}
          {showNewTeamForm && (
            <form
              onSubmit={handleCreateTeam}
              className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex flex-wrap items-end gap-3"
            >
              <div className="flex-1 min-w-[200px]">
                <label className="block text-[11px] text-slate-400 mb-1">Mannschaftsname</label>
                <input
                  type="text"
                  placeholder="z. B. U17 Junioren oder 2. Mannschaft"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Altersklasse</label>
                <input
                  type="text"
                  value={newTeamAgeGroup}
                  onChange={(e) => setNewTeamAgeGroup(e.target.value)}
                  className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <button
                type="submit"
                className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold px-4 py-2 rounded-xl text-xs"
              >
                Team anlegen
              </button>
            </form>
          )}

          {/* Kader-Anwesenheitscheck (Wer ist da, wer nicht?) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">
                Kader-Anwesenheit für diese Einheit (Anklicken zum Wechseln: Anwesend → Reha → Abwesend):
              </span>
              <button
                type="button"
                onClick={() => setShowAddPlayerForm(!showAddPlayerForm)}
                className="text-xs font-medium text-sky-400 hover:text-sky-300"
              >
                + Spieler zum Kader hinzufügen
              </button>
            </div>

            {showAddPlayerForm && (
              <form
                onSubmit={handleQuickAddPlayer}
                className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  placeholder="Nr."
                  value={newPlayerNum}
                  onChange={(e) => setNewPlayerNum(e.target.value)}
                  className="w-16 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Vorname"
                  value={newPlayerFirst}
                  onChange={(e) => setNewPlayerFirst(e.target.value)}
                  className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs"
                  required
                />
                <input
                  type="text"
                  placeholder="Nachname"
                  value={newPlayerLast}
                  onChange={(e) => setNewPlayerLast(e.target.value)}
                  className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs"
                  required
                />
                <select
                  value={newPlayerPos}
                  onChange={(e) => setNewPlayerPos(e.target.value)}
                  className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs"
                >
                  <option value="TW">TW (Torwart)</option>
                  <option value="IV">IV / AV (Abwehr)</option>
                  <option value="MF">MF (Mittelfeld)</option>
                  <option value="ST">ST (Sturm)</option>
                </select>
                <button
                  type="submit"
                  className="bg-sky-500 text-slate-950 font-semibold px-3.5 py-1.5 rounded-lg text-xs"
                >
                  Hinzufügen
                </button>
              </form>
            )}

            {players.length === 0 ? (
              <p className="text-xs text-slate-500">
                Noch keine Spieler in diesem Team hinterlegt. Füge oben rechts Spieler hinzu oder plane direkt mit der Standard-Kaderstärke.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {players.map((p) => {
                  const status = attendance[p.id] || 'present';
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => cyclePlayerAttendance(p.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-2 transition ${
                        status === 'present'
                          ? 'bg-slate-950 border-sky-500/35 text-slate-100 hover:border-sky-400'
                          : status === 'injured'
                          ? 'bg-amber-950/30 border-amber-500/35 text-amber-300'
                          : 'bg-slate-950/40 border-slate-800 text-slate-500 line-through'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          status === 'present'
                            ? 'bg-sky-400'
                            : status === 'injured'
                            ? 'bg-amber-400'
                            : 'bg-rose-500'
                        }`}
                      />
                      {p.jersey_number && (
                        <span className="text-[10px] text-slate-400 font-bold">#{p.jersey_number}</span>
                      )}
                      <span>
                        {p.first_name} {p.last_name}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">
                        {p.position || 'MF'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Einheits-Konfigurator */}
        <section className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 flex-1">
              <div className="md:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">Trainingsschwerpunkt</label>
                <input
                  type="text"
                  value={focusTopic}
                  onChange={(e) => setFocusTopic(e.target.value)}
                  placeholder="z. B. Spielaufbau gegen hohes Pressing"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1 flex items-center gap-1">
                  <Video className="w-3 h-3 text-sky-400" />
                  Spielanalyse verknüpfen
                </label>
                <select
                  value={linkedVideoSessionId}
                  onChange={(e) => setLinkedVideoSessionId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                >
                  <option value="">Kein Spiel verknüpft</option>
                  {videoSessions.map((vs) => (
                    <option key={vs.id} value={vs.id}>
                      {vs.title} ({vs.session_date})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-end gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Dauer</label>
                <select
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200"
                >
                  <option value={60}>60 Min.</option>
                  <option value={75}>75 Min.</option>
                  <option value={90}>90 Min.</option>
                  <option value={105}>105 Min.</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Belastung</label>
                <select
                  value={intensity}
                  onChange={(e) => setIntensity(e.target.value as 'Niedrig' | 'Mittel' | 'Hoch')}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200"
                >
                  <option value="Niedrig">Niedrig</option>
                  <option value="Mittel">Mittel</option>
                  <option value="Hoch">Hoch</option>
                </select>
              </div>

              <button
                type="button"
                disabled={generating}
                onClick={generateTrainingPlan}
                className="bg-sky-500 hover:bg-sky-400 text-slate-950 px-5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition disabled:opacity-50"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generiere...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Einheit für {presentFieldPlayersCount + effectiveGkCount} Spieler erstellen</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => setFocusTopic(topic)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                  focusTopic === topic
                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {topic}
              </button>
            ))}
          </div>
        </section>

        {/* 3-Spalten-Arbeitsbereich: Gespeicherte Pläne | Detaillierte Übungen | Interaktives Taktikfeld */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Spalte 1 (3/12): Gespeicherte Einheiten der Mannschaft */}
          <div className="lg:col-span-3 bg-slate-900/60 border border-slate-800/90 rounded-2xl p-4 space-y-3 h-fit">
            <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <FolderOpen className="w-3.5 h-3.5 text-sky-400" />
              Pläne: {activeTeam?.name} ({savedTrainings.length})
            </h3>

            {savedTrainings.length === 0 ? (
              <p className="text-xs text-slate-500">
                Für diese Mannschaft sind noch keine Trainingspläne gespeichert.
              </p>
            ) : (
              <div className="space-y-2 max-h-[650px] overflow-y-auto pr-1">
                {savedTrainings.map((item) => {
                  const isCurrent = item.id === activeTrainingId;
                  return (
                    <div
                      key={item.id}
                      onClick={() => loadTrainingIntoEditor(item)}
                      className={`p-3 rounded-xl border cursor-pointer transition space-y-1 ${
                        isCurrent
                          ? 'bg-sky-500/10 border-sky-500/40'
                          : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] text-slate-400 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {item.training_date}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteTraining(item.id);
                          }}
                          className="text-slate-600 hover:text-rose-400 p-0.5"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="text-xs font-semibold text-slate-100 line-clamp-1">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {item.duration_minutes} Min. • {item.intensity}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Spalte 2 (5/12): Detaillierte Übungsbausteine */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-4 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="md:col-span-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm font-semibold text-white focus:outline-none focus:border-sky-500"
                />
                <input
                  type="date"
                  value={trainingDate}
                  onChange={(e) => setTrainingDate(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300"
                />
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-sky-400" />
                  Gesamt: <strong className="text-slate-200">{totalPlannedMinutes} Min.</strong>
                </span>
                <button
                  type="button"
                  onClick={addCustomExercise}
                  className="text-sky-400 hover:text-sky-300 font-medium flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Übung hinzufügen
                </button>
              </div>
            </div>

            {exercises.length === 0 ? (
              <div className="bg-slate-900/40 border border-dashed border-slate-800 rounded-2xl p-8 text-center space-y-2">
                <Target className="w-8 h-8 text-slate-600 mx-auto" />
                <p className="text-xs text-slate-400">
                  Klicke oben auf <strong>„Einheit erstellen“</strong> oder füge manuell einen Übungsbaustein hinzu.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {exercises.map((ex, idx) => {
                  const isSelected = idx === selectedExerciseIdx;
                  return (
                    <div
                      key={idx}
                      onClick={() => setSelectedExerciseIdx(idx)}
                      className={`rounded-2xl p-4 border cursor-pointer transition space-y-3 ${
                        isSelected
                          ? 'bg-slate-900 border-sky-500/50 shadow-sm'
                          : 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 border border-sky-500/20">
                            {ex.phase}
                          </span>
                          <span className="text-xs text-slate-400">{ex.duration_min} Min.</span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeExercise(idx);
                          }}
                          className="text-slate-600 hover:text-rose-400 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <input
                        type="text"
                        value={ex.title}
                        onChange={(e) => updateExerciseField(idx, 'title', e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-white focus:outline-none focus:border-sky-500"
                      />

                      {/* Feldmaße & Material */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5 bg-slate-950/70 border border-slate-800/80 rounded-lg px-2.5 py-1.5 text-slate-300">
                          <Maximize2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          <input
                            type="text"
                            value={ex.field_size}
                            onChange={(e) => updateExerciseField(idx, 'field_size', e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-transparent focus:outline-none w-full"
                          />
                        </div>
                        <div className="flex items-center gap-1.5 bg-slate-950/70 border border-slate-800/80 rounded-lg px-2.5 py-1.5 text-slate-300">
                          <Package className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <input
                            type="text"
                            value={ex.material || ''}
                            placeholder="Material..."
                            onChange={(e) => updateExerciseField(idx, 'material', e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-transparent focus:outline-none w-full"
                          />
                        </div>
                      </div>

                      {/* Aufbau & Organisation */}
                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold text-slate-400">Aufbau & Organisation:</div>
                        <textarea
                          rows={2}
                          value={ex.organization}
                          onChange={(e) => updateExerciseField(idx, 'organization', e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          className="w-full bg-slate-950/80 border border-slate-800 rounded-xl p-2 text-xs text-slate-300 leading-relaxed focus:outline-none focus:border-sky-500"
                        />
                      </div>

                      {/* Ablauf & Regeln */}
                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold text-slate-400">Ablauf & Provokationsregeln:</div>
                        <textarea
                          rows={2}
                          value={ex.rules_and_flow || ''}
                          placeholder="Ablauf & Regeln..."
                          onChange={(e) => updateExerciseField(idx, 'rules_and_flow', e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          className="w-full bg-slate-950/80 border border-slate-800 rounded-xl p-2 text-xs text-slate-300 leading-relaxed focus:outline-none focus:border-sky-500"
                        />
                      </div>

                      {/* Variation / Steigerung */}
                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                          <Sliders className="w-3 h-3 text-sky-400" />
                          Variation / Progression:
                        </div>
                        <input
                          type="text"
                          value={ex.progression || ''}
                          placeholder="Steigerung..."
                          onChange={(e) => updateExerciseField(idx, 'progression', e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          className="w-full bg-slate-950/80 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-sky-500"
                        />
                      </div>

                      {ex.coaching_points && ex.coaching_points.length > 0 && (
                        <div className="space-y-1 pt-1 border-t border-slate-800/80">
                          <div className="text-[11px] font-semibold text-slate-400">
                            Coaching-Punkte:
                          </div>
                          <ul className="space-y-1">
                            {ex.coaching_points.map((pt, pIdx) => (
                              <li
                                key={pIdx}
                                className="text-xs text-slate-300 flex items-start gap-1.5"
                              >
                                <span className="text-sky-400 mt-0.5">•</span>
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Spalte 3 (4/12): Interaktives Taktik-Spielfeld (Drag & Drop + Zeichnen) */}
          <div className="lg:col-span-4 bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4 h-fit sticky top-6">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-sky-400" />
                Interaktives Taktikfeld
              </h3>
              {/* Feldansicht-Umschalter */}
              <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-lg p-0.5 text-[10px]">
                {[
                  { id: 'full', label: 'Ganzfeld' },
                  { id: 'half', label: 'Halbfeld' },
                  { id: 'box', label: 'Strafraum' },
                ].map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setFieldView(v.id as 'full' | 'half' | 'box')}
                    className={`px-2 py-0.5 rounded font-medium transition ${
                      fieldView === v.id ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-400'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Werkzeugleiste für das Spielfeld */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 bg-slate-950 border border-slate-800 rounded-xl p-2 text-[11px]">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setBoardTool('move')}
                  className={`px-2 py-1 rounded-lg flex items-center gap-1 ${
                    boardTool === 'move' ? 'bg-slate-800 text-white font-semibold' : 'text-slate-400'
                  }`}
                >
                  <Move className="w-3 h-3" />
                  Verschieben
                </button>
                <button
                  type="button"
                  onClick={() => setBoardTool('pass')}
                  className={`px-2 py-1 rounded-lg flex items-center gap-1 ${
                    boardTool === 'pass' ? 'bg-slate-800 text-white font-semibold' : 'text-slate-400'
                  }`}
                >
                  <Pencil className="w-3 h-3 text-slate-200" />
                  Passweg
                </button>
                <button
                  type="button"
                  onClick={() => setBoardTool('run')}
                  className={`px-2 py-1 rounded-lg flex items-center gap-1 ${
                    boardTool === 'run' ? 'bg-slate-800 text-amber-300 font-semibold' : 'text-slate-400'
                  }`}
                >
                  <Pencil className="w-3 h-3 text-amber-400" />
                  Laufweg
                </button>
              </div>

              <button
                type="button"
                onClick={clearBoardLines}
                className="text-slate-500 hover:text-slate-300 p-1"
                title="Linien löschen"
              >
                <Eraser className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Elemente hinzufügen */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => addBoardElement('player', 'home')}
                className="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/30 hover:bg-sky-500/25 font-medium"
              >
                + Heimspieler
              </button>
              <button
                type="button"
                onClick={() => addBoardElement('player', 'opp')}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 font-medium"
              >
                + Gegner
              </button>
              <button
                type="button"
                onClick={() => addBoardElement('cone', 'neutral')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 font-medium flex items-center gap-1"
              >
                <Triangle className="w-3 h-3 text-orange-400" />
                Hütchen
              </button>
              <button
                type="button"
                onClick={() => addBoardElement('ball', 'neutral')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 font-medium flex items-center gap-1"
              >
                <CircleDot className="w-3 h-3 text-white" />
                Ball
              </button>
            </div>

            {/* Interaktives SVG-Fußballfeld */}
            <div className="bg-[#0b1914] border border-slate-800 rounded-xl p-2.5 select-none">
              <svg
                ref={svgRef}
                viewBox="0 0 300 200"
                onPointerDown={handleBoardPointerDown}
                onPointerMove={handleBoardPointerMove}
                onPointerUp={handleBoardPointerUp}
                className={`w-full h-auto rounded-lg touch-none ${
                  boardTool === 'move' ? 'cursor-default' : 'cursor-crosshair'
                }`}
              >
                <defs>
                  <marker
                    id="arrow-white"
                    markerWidth="6"
                    markerHeight="6"
                    refX="5"
                    refY="3"
                    orient="auto"
                  >
                    <path d="M0,0 L6,3 L0,6 Z" fill="#f8fafc" />
                  </marker>
                  <marker
                    id="arrow-amber"
                    markerWidth="6"
                    markerHeight="6"
                    refX="5"
                    refY="3"
                    orient="auto"
                  >
                    <path d="M0,0 L6,3 L0,6 Z" fill="#f59e0b" />
                  </marker>
                </defs>

                {/* Rasen & Streifen */}
                <rect x="0" y="0" width="300" height="200" fill="#0d2019" />
                <rect x="10" y="10" width="280" height="180" fill="none" stroke="#2c5e4c" strokeWidth="1.5" />

                {fieldView === 'full' && (
                  <>
                    <line x1="150" y1="10" x2="150" y2="190" stroke="#2c5e4c" strokeWidth="1.5" />
                    <circle cx="150" cy="100" r="26" fill="none" stroke="#2c5e4c" strokeWidth="1.5" />
                    <rect x="10" y="52" width="44" height="96" fill="none" stroke="#2c5e4c" strokeWidth="1.5" />
                    <rect x="10" y="76" width="16" height="48" fill="none" stroke="#2c5e4c" strokeWidth="1.5" />
                    <rect x="246" y="52" width="44" height="96" fill="none" stroke="#2c5e4c" strokeWidth="1.5" />
                    <rect x="274" y="76" width="16" height="48" fill="none" stroke="#2c5e4c" strokeWidth="1.5" />
                  </>
                )}

                {fieldView === 'half' && (
                  <>
                    <rect x="10" y="42" width="68" height="116" fill="none" stroke="#2c5e4c" strokeWidth="1.5" />
                    <rect x="10" y="72" width="24" height="56" fill="none" stroke="#2c5e4c" strokeWidth="1.5" />
                    <path d="M 290 70 A 30 30 0 0 0 290 130" fill="none" stroke="#2c5e4c" strokeWidth="1.5" />
                  </>
                )}

                {fieldView === 'box' && (
                  <>
                    <rect x="10" y="30" width="110" height="140" fill="none" stroke="#2c5e4c" strokeWidth="1.5" />
                    <rect x="10" y="66" width="38" height="68" fill="none" stroke="#2c5e4c" strokeWidth="1.5" />
                    <circle cx="82" cy="100" r="2" fill="#2c5e4c" />
                  </>
                )}

                {/* Gezeichnete Pass- und Laufwege */}
                {(activeExercise?.board_lines || []).map((line) => {
                  const x1 = 10 + (line.x1 / 100) * 280;
                  const y1 = 10 + (line.y1 / 100) * 180;
                  const x2 = 10 + (line.x2 / 100) * 280;
                  const y2 = 10 + (line.y2 / 100) * 180;
                  return (
                    <line
                      key={line.id}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={line.color}
                      strokeWidth="1.8"
                      strokeDasharray={line.style === 'run' ? '4,3' : undefined}
                      markerEnd={line.style === 'pass' ? 'url(#arrow-white)' : 'url(#arrow-amber)'}
                    />
                  );
                })}

                {/* Verschiebbare Spieler, Hütchen & Bälle */}
                {(activeExercise?.board_items || []).map((item) => {
                  const cx = 10 + (Math.min(100, Math.max(0, item.x)) / 100) * 280;
                  const cy = 10 + (Math.min(100, Math.max(0, item.y)) / 100) * 180;

                  if (item.type === 'cone') {
                    return (
                      <polygon
                        key={item.id}
                        points={`${cx},${cy - 5} ${cx - 4.5},${cy + 4} ${cx + 4.5},${cy + 4}`}
                        fill="#f97316"
                        stroke="#090d16"
                        strokeWidth="1"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          if (boardTool === 'move') setDraggingItemId(item.id);
                        }}
                        className="cursor-grab active:cursor-grabbing"
                      />
                    );
                  }

                  if (item.type === 'ball') {
                    return (
                      <circle
                        key={item.id}
                        cx={cx}
                        cy={cy}
                        r="4"
                        fill="#ffffff"
                        stroke="#090d16"
                        strokeWidth="1.2"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          if (boardTool === 'move') setDraggingItemId(item.id);
                        }}
                        className="cursor-grab active:cursor-grabbing"
                      />
                    );
                  }

                  const fill =
                    item.team === 'home'
                      ? '#38bdf8'
                      : item.team === 'opp'
                      ? '#f59e0b'
                      : '#f8fafc';

                  return (
                    <g
                      key={item.id}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        if (boardTool === 'move') setDraggingItemId(item.id);
                      }}
                      className="cursor-grab active:cursor-grabbing"
                    >
                      <circle cx={cx} cy={cy} r="8.5" fill={fill} stroke="#090d16" strokeWidth="1.5" />
                      <text
                        x={cx}
                        y={cy + 0.5}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill="#090d16"
                        fontSize="7"
                        fontWeight="700"
                      >
                        {item.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="text-[11px] text-slate-400 flex items-center justify-between">
              <span>Spieler & Hütchen per Drag & Drop verschieben</span>
              <span className="text-sky-400">{activeExercise?.phase || ''}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}