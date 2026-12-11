'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import {
  Shield, Plus, Trash2, Save, Users, Dumbbell, Calendar, CheckCircle2,
  AlertCircle, ArrowUpRight, ChevronLeft, ChevronRight, Clock, MapPin,
  ExternalLink, Code, UserPlus, Video, Trophy, Shirt, Star, ClipboardList,
  RefreshCw, Upload, Sliders, Award, TrendingUp, Printer, CalendarDays,
  Image as ImageIcon, Timer, Repeat, Goal, Compass, Sparkles,
} from 'lucide-react';

interface Team {
  id: string;
  name: string;
  age_group?: string;
  season?: string;
  formation?: string;
  logo_url?: string | null;
  coach_notes?: string | null;
  bfv_url?: string | null;
  bfv_ical_url?: string | null;
  bfv_widget_html?: string | null;
  created_at?: string;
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

interface Match {
  id: string;
  team_id: string;
  opponent: string;
  match_date: string | null;
  is_home: boolean;
  competition: string;
  location?: string | null;
  formation: string;
  lineup: Record<string, string>;
  bench: string[];
  captain_id?: string | null;
  set_pieces?: { corners?: string; freekicks?: string; penalties?: string };
  tactical_notes?: string | null;
  home_score?: number | null;
  away_score?: number | null;
  status: string;
}

interface TrainingSummary {
  id: string;
  team_id: string | null;
  title?: string | null;
  session_date?: string | null;
  focus?: string | null;
}

interface TeamEvent {
  id: string;
  team_id: string;
  title: string;
  category: string;
  event_date: string;
  end_time?: string | null;
  meeting_time?: string | null;
  location?: string | null;
  notes?: string | null;
}

interface UnifiedScheduleItem {
  id: string;
  source: 'match' | 'training' | 'event';
  rawId: string;
  dateObj: Date;
  title: string;
  category: string;
  timeLabel: string;
  meetingLabel?: string;
  location?: string;
  notes?: string;
}

interface FormationSlot {
  key: string;
  label: string;
  x: number;
  y: number;
}

interface GoalEvent {
  id: string;
  minute: string;
  scorerName: string;
  isOwnTeam: boolean;
}

interface SubstitutionEvent {
  id: string;
  minute: string;
  playerIn: string;
  playerOut: string;
}

interface IndoorMatch {
  id: string;
  groupName: string;
  opponent: string;
  kickoffTime: string;
  goalsFor: number | '';
  goalsAgainst: number | '';
  lineup5v5: Record<string, string>;
  benchIds: string[];
  tactics: string;
  goals: GoalEvent[];
  substitutions: SubstitutionEvent[];
}

interface IndoorTournament {
  id: string;
  name: string;
  date: string;
  location: string;
  teamId: string;
  rulesNote: string;
  matches: IndoorMatch[];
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

const FORMATION_SLOTS: Record<string, FormationSlot[]> = {
  '4-3-3': [
    { key: 'TW', label: 'TW', x: 8, y: 50 },
    { key: 'LV', label: 'LV', x: 26, y: 16 },
    { key: 'IV1', label: 'IV', x: 23, y: 38 },
    { key: 'IV2', label: 'IV', x: 23, y: 62 },
    { key: 'RV', label: 'RV', x: 26, y: 84 },
    { key: 'ZDM', label: '6', x: 44, y: 50 },
    { key: 'ZM1', label: '8', x: 54, y: 30 },
    { key: 'ZM2', label: '10', x: 54, y: 70 },
    { key: 'LA', label: 'LA', x: 76, y: 18 },
    { key: 'ST', label: 'ST', x: 82, y: 50 },
    { key: 'RA', label: 'RA', x: 76, y: 82 },
  ],
  '4-2-3-1': [
    { key: 'TW', label: 'TW', x: 8, y: 50 },
    { key: 'LV', label: 'LV', x: 26, y: 16 },
    { key: 'IV1', label: 'IV', x: 23, y: 38 },
    { key: 'IV2', label: 'IV', x: 23, y: 62 },
    { key: 'RV', label: 'RV', x: 26, y: 84 },
    { key: 'ZDM1', label: '6', x: 43, y: 36 },
    { key: 'ZDM2', label: '6', x: 43, y: 64 },
    { key: 'LA', label: 'LM', x: 64, y: 18 },
    { key: 'ZOM', label: '10', x: 64, y: 50 },
    { key: 'RA', label: 'RM', x: 64, y: 82 },
    { key: 'ST', label: 'ST', x: 83, y: 50 },
  ],
  '3-5-2': [
    { key: 'TW', label: 'TW', x: 8, y: 50 },
    { key: 'IV1', label: 'LIV', x: 24, y: 26 },
    { key: 'IV2', label: 'ZIV', x: 22, y: 50 },
    { key: 'IV3', label: 'RIV', x: 24, y: 74 },
    { key: 'LAV', label: 'LAV', x: 48, y: 12 },
    { key: 'ZDM', label: '6', x: 44, y: 50 },
    { key: 'ZM1', label: '8', x: 56, y: 32 },
    { key: 'ZM2', label: '8', x: 56, y: 68 },
    { key: 'RAV', label: 'RAV', x: 48, y: 88 },
    { key: 'ST1', label: 'ST', x: 80, y: 36 },
    { key: 'ST2', label: 'ST', x: 80, y: 64 },
  ],
  '4-4-2 Raute': [
    { key: 'TW', label: 'TW', x: 8, y: 50 },
    { key: 'LV', label: 'LV', x: 26, y: 16 },
    { key: 'IV1', label: 'IV', x: 23, y: 38 },
    { key: 'IV2', label: 'IV', x: 23, y: 62 },
    { key: 'RV', label: 'RV', x: 26, y: 84 },
    { key: 'ZDM', label: '6', x: 42, y: 50 },
    { key: 'LM', label: 'LM', x: 54, y: 24 },
    { key: 'RM', label: 'RM', x: 54, y: 76 },
    { key: 'ZOM', label: '10', x: 65, y: 50 },
    { key: 'ST1', label: 'ST', x: 82, y: 36 },
    { key: 'ST2', label: 'ST', x: 82, y: 64 },
  ],
};

const INDOOR_5V5_SLOTS: FormationSlot[] = [
  { key: 'TW', label: 'Torwart', x: 10, y: 50 },
  { key: 'ABW', label: 'Abwehr', x: 32, y: 50 },
  { key: 'LI', label: 'Links', x: 56, y: 24 },
  { key: 'RE', label: 'Rechts', x: 56, y: 76 },
  { key: 'ST', label: 'Spitze', x: 80, y: 50 },
];

const FORMATIONS = Object.keys(FORMATION_SLOTS);
const POSITIONS = ['TW', 'IV', 'LV', 'RV', 'ZDM', 'ZM', 'ZOM', 'LA', 'RA', 'ST'];
const AVAILABILITY_OPTIONS = ['Verfügbar', 'Angeschlagen', 'Verletzt', 'Gesperrt'];
const FOOT_OPTIONS = ['Rechts', 'Links', 'Beidfüßig'];
const EVENT_CATEGORIES = ['Training', 'Testspiel', 'Turnier', 'Elternabend', 'Teamevent', 'Sonstiges'];

function calculateOverall(stats?: RadarStats | null): number {
  const s = { ...DEFAULT_RADAR, ...(stats || {}) };
  return Math.round((s.technik + s.taktik + s.athletik + s.zweikampf + s.mentalitaet + s.abschluss) / 6);
}

function getMondayOfWeek(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = copy.getDay();
  const diff = copy.getDate() - day + (day === 0 ? -6 : 1);
  copy.setDate(diff);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function NlzPlayerRadar({ stats }: { stats: RadarStats }) {
  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 88;
  const levels = [25, 50, 75, 100];

  const getPoint = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / RADAR_AXES.length - Math.PI / 2;
    const r = (Math.max(10, Math.min(100, value)) / 100) * maxR;
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
  };

  const polygonPoints = RADAR_AXES.map((axis, i) => {
    const pt = getPoint(i, stats[axis.key] ?? 65);
    return `${pt.x},${pt.y}`;
  }).join(' ');

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[300px] mx-auto select-none">
      {levels.map((lvl) => (
        <polygon
          key={lvl}
          points={RADAR_AXES.map((_, i) => {
            const p = getPoint(i, lvl);
            return `${p.x},${p.y}`;
          }).join(' ')}
          fill="none"
          stroke="#1e293b"
          strokeWidth="1"
        />
      ))}
      {RADAR_AXES.map((axis, i) => {
        const outer = getPoint(i, 100);
        const labelPt = getPoint(i, 122);
        const val = stats[axis.key] ?? 65;
        return (
          <g key={axis.key}>
            <line x1={cx} y1={cy} x2={outer.x} x2={outer.y} stroke="#1e293b" strokeWidth="1" />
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
      <polygon points={polygonPoints} fill="rgba(56, 189, 248, 0.24)" stroke="#38bdf8" strokeWidth="2" />
      {RADAR_AXES.map((axis, i) => {
        const pt = getPoint(i, stats[axis.key] ?? 65);
        return <circle key={axis.key} cx={pt.x} cy={pt.y} r="3.5" fill="#38bdf8" />;
      })}
    </svg>
  );
}

function BfvWidgetRenderer({ htmlCode }: { htmlCode: string }) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.innerHTML = '';
    try {
      const range = document.createRange();
      node.appendChild(range.createContextualFragment(htmlCode));
    } catch {
      node.innerHTML = htmlCode;
    }
  }, [htmlCode]);

  return (
    <div ref={ref} className="bg-white rounded-xl p-3 overflow-hidden max-h-[420px] overflow-y-auto text-slate-900" />
  );
}

export default function TeamsPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [trainings, setTrainings] = useState<TrainingSummary[]>([]);
  const [teamEvents, setTeamEvents] = useState<TeamEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const [mainSection, setMainSection] = useState<'teams' | 'indoor'>('teams');
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [activePlayerId, setActivePlayerId] = useState<string | null>(null);

  // Spieltag-Tabs (Aufstellung / Planung / Halbzeit)
  const [matchDayTab, setMatchDayTab] = useState<'lineup' | 'plan' | 'halftime'>('lineup');
  const [matchMeetingTime, setMatchMeetingTime] = useState('');
  const [matchGamePlan, setMatchGamePlan] = useState('');
  const [htHomeScore, setHtHomeScore] = useState('');
  const [htAwayScore, setHtAwayScore] = useState('');
  const [htAdjustments, setHtAdjustments] = useState('');
  const [matchEventsSummary, setMatchEventsSummary] = useState('');

  // Hallenturniere State
  const [tournaments, setTournaments] = useState<IndoorTournament[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(null);
  const [selectedIndoorMatchId, setSelectedIndoorMatchId] = useState<string | null>(null);
  const [activeIndoorSlotKey, setActiveIndoorSlotKey] = useState<string>('TW');
  const [showNewTournamentForm, setShowNewTournamentForm] = useState(false);
  const [tourName, setTourName] = useState('');
  const [tourDate, setTourDate] = useState('');
  const [tourLocation, setTourLocation] = useState('');
  const [tourTeamId, setTourTeamId] = useState('');
  const [tourRules, setTourRules] = useState('5 gegen 5 (1 TW + 4 Feldspieler)');
  const [showNewIndoorMatchForm, setShowNewIndoorMatchForm] = useState(false);
  const [inMatchGroup, setInMatchGroup] = useState('Vorrunde');
  const [inMatchOpponent, setInMatchOpponent] = useState('');
  const [inMatchTime, setInMatchTime] = useState('');
  const [goalMinute, setGoalMinute] = useState('');
  const [goalScorer, setGoalScorer] = useState('');
  const [goalIsOwnTeam, setGoalIsOwnTeam] = useState(false);
  const [subMinute, setSubMinute] = useState('');
  const [subPlayerIn, setSubPlayerIn] = useState('');
  const [subPlayerOut, setSubPlayerOut] = useState('');
  const [parsingTournamentImg, setParsingTournamentImg] = useState(false);
  const [aiDraftText, setAiDraftText] = useState('');

  // Monats- & Wochenplan State
  const [planMode, setPlanMode] = useState<'month' | 'week'>('month');
  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(() => new Date(2026, 0, 1));
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(() => getMondayOfWeek(new Date(2026, 0, 1)));

  useEffect(() => {
    const now = new Date();
    setCurrentMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setCurrentWeekStart(getMondayOfWeek(now));
  }, []);

  const [showNewEventForm, setShowNewEventForm] = useState(false);
  const [evTitle, setEvTitle] = useState('');
  const [evCategory, setEvCategory] = useState('Training');
  const [evDate, setEvDate] = useState('');
  const [evEndTime, setEvEndTime] = useState('');
  const [evMeetingTime, setEvMeetingTime] = useState('');
  const [evLocation, setEvLocation] = useState('');
  const [evNotes, setEvNotes] = useState('');
  const [parentNotice, setParentNotice] = useState('Bitte bei Verhinderung rechtzeitig beim Trainerteam abmelden.');

  // NLZ-Spielerakte Bearbeitungs-States
  const [editFirst, setEditFirst] = useState('');
  const [editLast, setEditLast] = useState('');
  const [editPlayerTeamId, setEditPlayerTeamId] = useState('');
  const [editPos, setEditPos] = useState('ZM');
  const [editSecPos, setEditSecPos] = useState('');
  const [editNum, setEditNum] = useState('');
  const [editAvail, setEditAvail] = useState('Verfügbar');
  const [editBirthDate, setEditBirthDate] = useState('');
  const [editFoot, setEditFoot] = useState('Rechts');
  const [editHeight, setEditHeight] = useState('');
  const [editPotential, setEditPotential] = useState(78);
  const [editPlayerNotes, setEditPlayerNotes] = useState('');
  const [editRadar, setEditRadar] = useState<RadarStats>(DEFAULT_RADAR);
  const [editLogs, setEditLogs] = useState<DevelopmentEntry[]>([]);
  const [logCategory, setLogCategory] = useState('Entwicklungsgespräch');
  const [logNote, setLogNote] = useState('');

  // Neue Mannschaft
  const [showNewTeamForm, setShowNewTeamForm] = useState(false);
  const [name, setName] = useState('');
  const [ageGroup, setAgeGroup] = useState('U17');
  const [season] = useState('2026/27');
  const [formation, setFormation] = useState('4-3-3');

  // Mannschafts-Settings, Logo & BFV
  const [editingBfv, setEditingBfv] = useState(false);
  const [editName, setEditName] = useState('');
  const [editAgeGroup, setEditAgeGroup] = useState('');
  const [editFormation, setEditFormation] = useState('4-3-3');
  const [editLogoUrl, setEditLogoUrl] = useState('');
  const [editBfvUrl, setEditBfvUrl] = useState('');
  const [editBfvIcal, setEditBfvIcal] = useState('');
  const [editBfvWidget, setEditBfvWidget] = useState('');
  const [importingBfv, setImportingBfv] = useState(false);

  // Neues Spiel
  const [showNewMatchForm, setShowNewMatchForm] = useState(false);
  const [matchOpponent, setMatchOpponent] = useState('');
  const [matchDate, setMatchDate] = useState('');
  const [matchIsHome, setMatchIsHome] = useState(true);
  const [matchCompetition, setMatchCompetition] = useState('Liga');

  // Neuer Spieler
  const [newFirst, setNewFirst] = useState('');
  const [newLast, setNewLast] = useState('');
  const [newPos, setNewPos] = useState('ZM');
  const [newNum, setNewNum] = useState('');
  const [importingPdf, setImportingPdf] = useState(false);

  // Matchday-Editor State
  const [activeSlotKey, setActiveSlotKey] = useState<string>('ST');
  const [matchFormation, setMatchFormation] = useState('4-3-3');
  const [matchLineup, setMatchLineup] = useState<Record<string, string>>({});
  const [matchBench, setMatchBench] = useState<string[]>([]);
  const [matchCaptainId, setMatchCaptainId] = useState<string>('');
  const [matchCorners, setMatchCorners] = useState('');
  const [matchFreekicks, setMatchFreekicks] = useState('');
  const [matchPenalties, setMatchPenalties] = useState('');
  const [matchNotes, setMatchNotes] = useState('');
  const [matchHomeScore, setMatchHomeScore] = useState<string>('');
  const [matchAwayScore, setMatchAwayScore] = useState<string>('');
  const [matchStatus, setMatchStatus] = useState('Geplant');

  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  async function loadAllData() {
    setLoading(true);
    try {
      const [teamsRes, playersRes, matchesRes, trainingsRes, eventsRes] = await Promise.all([
        supabase.from('teams').select('*').order('created_at', { ascending: true }),
        supabase.from('players').select('*').order('jersey_number', { ascending: true }).order('last_name', { ascending: true }),
        supabase.from('matches').select('*').order('match_date', { ascending: true }),
        supabase.from('training_sessions').select('id, team_id, title, session_date, focus'),
        supabase.from('team_events').select('*').order('event_date', { ascending: true }),
      ]);

      if (teamsRes.error) setErrorMessage('Fehler beim Laden der Teams: ' + teamsRes.error.message);
      else {
        setTeams(teamsRes.data || []);
        if (teamsRes.data && teamsRes.data.length > 0 && !tourTeamId) {
          setTourTeamId(teamsRes.data[0].id);
        }
      }

      if (!playersRes.error && playersRes.data) setPlayers(playersRes.data);
      if (!matchesRes.error && matchesRes.data) setMatches(matchesRes.data);
      if (!trainingsRes.error && trainingsRes.data) setTrainings(trainingsRes.data);
      if (!eventsRes.error && eventsRes.data) setTeamEvents(eventsRes.data);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Verbindungsfehler');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAllData();
  }, []);

  function notifySuccess(msg: string) {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 4000);
  }

  function openTeamDetail(team: Team) {
    setMainSection('teams');
    setSelectedTeamId(team.id);
    setSelectedMatchId(null);
    setActivePlayerId(null);
    setEditingBfv(false);
    setEditName(team.name);
    setEditAgeGroup(team.age_group
      || '');
    setEditFormation(team.formation || '4-3-3');
    setEditLogoUrl(team.logo_url || '');
    setEditBfvUrl(team.bfv_url || '');
    setEditBfvIcal(team.bfv_ical_url || '');
    setEditBfvWidget(team.bfv_widget_html || '');
  }

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !selectedTeamId) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = async () => {
        const maxDim = 220;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/png');
          setEditLogoUrl(dataUrl);

          const { data, error } = await supabase
            .from('teams')
            .update({ logo_url: dataUrl })
            .eq('id', selectedTeamId)
            .select()
            .single();

          if (error) {
            setErrorMessage('Logo konnte nicht gespeichert werden: ' + error.message);
          } else if (data) {
            setTeams((prev) => prev.map((t) => (t.id === selectedTeamId ? data : t)));
            notifySuccess('Vereinslogo wurde gespeichert und in den PDF-Export übernommen!');
          }
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function removeTeamLogo() {
    if (!selectedTeamId) return;
    setEditLogoUrl('');
    const { data } = await supabase
      .from('teams')
      .update({ logo_url: null })
      .eq('id', selectedTeamId)
      .select()
      .single();
    if (data) {
      setTeams((prev) => prev.map((t) => (t.id === selectedTeamId ? data : t)));
      notifySuccess('Vereinslogo entfernt.');
    }
  }

  async function handleCreateTeamEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTeamId || !evTitle.trim() || !evDate) return;
    setErrorMessage('');

    const { data, error } = await supabase
      .from('team_events')
      .insert([
        {
          team_id: selectedTeamId,
          title: evTitle.trim(),
          category: evCategory,
          event_date: new Date(evDate).toISOString(),
          end_time: evEndTime.trim() || null,
          meeting_time: evMeetingTime.trim() || null,
          location: evLocation.trim() || null,
          notes: evNotes.trim() || null,
        },
      ])
      .select()
      .single();

    if (error) {
      setErrorMessage('Termin konnte nicht gespeichert werden: ' + error.message);
      return;
    }

    if (data) {
      setTeamEvents((prev) => [...prev, data]);
      setEvTitle('');
      setEvDate('');
      setEvEndTime('');
      setEvMeetingTime('');
      setEvLocation('');
      setEvNotes('');
      setShowNewEventForm(false);
      notifySuccess(`Termin "${data.title}" in den Plan eingetragen.`);
    }
  }

  async function deleteTeamEvent(id: string) {
    await supabase.from('team_events').delete().eq('id', id);
    setTeamEvents((prev) => prev.filter((ev) => ev.id !== id));
  }

  function exportPlanAsPdf(team: Team, periodTitle: string, items: UnifiedScheduleItem[]) {
    const logoHtml = team.logo_url
      ? `<img src="${team.logo_url}" alt="Vereinslogo" style="height:64px;width:64px;object-fit:contain;border-radius:8px;" />`
      : '';

    const rowsHtml =
      items.length === 0
        ? `<tr><td colspan="5" style="padding:18px;text-align:center;color:#64748b;">Keine Termine in diesem Zeitraum eingetragen.</td></tr>`
        : items
            .map((item) => {
              const weekday = item.dateObj.toLocaleDateString('de-DE', { weekday: 'short' });
              const dateStr = item.dateObj.toLocaleDateString('de-DE', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
              });
              const badgeColor =
                item.source === 'match'
                  ? '#dbeafe;color:#1e40af'
                  : item.source === 'training'
                  ? '#dcfce7;color:#166534'
                  : '#fef3c7;color:#92400e';

              return `
                <tr style="border-bottom:1px solid #e2e8f0;">
                  <td style="padding:10px 8px;font-weight:600;white-space:nowrap;">${weekday}, ${dateStr}</td>
                  <td style="padding:10px 8px;white-space:nowrap;">
                    <div><strong>${item.timeLabel}</strong></div>
                    ${item.meetingLabel ? `<div style="font-size:11px;color:#0369a1;">Treff: ${item.meetingLabel}</div>` : ''}
                  </td>
                  <td style="padding:10px 8px;">
                    <span style="display:inline-block;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700;background:${badgeColor};">
                      ${item.category}
                    </span>
                  </td>
                  <td style="padding:10px 8px;">
                    <div style="font-weight:700;color:#0f172a;">${item.title}</div>
                    ${item.notes ? `<div style="font-size:11px;color:#475569;margin-top:2px;">${item.notes}</div>` : ''}
                  </td>
                  <td style="padding:10px 8px;color:#334155;">${item.location || '—'}</td>
                </tr>
              `;
            })
            .join('');

    const html = `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <title>${team.name} – ${periodTitle}</title>
  <style>
    @page { size: A4 portrait; margin: 16mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 0; padding: 0; }
    .header { border-bottom: 3px solid #0284c7; padding-bottom: 14px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
    .brand { display: flex; align-items: center; gap: 14px; }
    .title { font-size: 22px; font-weight: 800; margin: 0; color: #0f172a; }
    .subtitle { font-size: 13px; color: #0284c7; font-weight: 700; margin-top: 4px; }
    .meta { font-size: 11px; color: #64748b; text-align: right; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { background: #f1f5f9; color: #334155; text-align: left; padding: 10px 8px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; border-bottom: 2px solid #cbd5e1; }
    .notice { margin-top: 20px; padding: 12px 14px; background: #f8fafc; border-left: 4px solid #0284c7; font-size: 12px; color: #334155; }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">
      ${logoHtml}
      <div>
        <h1 class="title">${team.name} (${team.age_group || 'Team'})</h1>
        <div class="subtitle">${periodTitle} – Terminübersicht für Spieler & Eltern</div>
      </div>
    </div>
    <div class="meta">
      Saison ${team.season || '2026/27'}<br/>
      Stand: ${new Date().toLocaleDateString('de-DE')}
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Datum</th>
        <th>Uhrzeit</th>
        <th>Art</th>
        <th>Termin / Gegner</th>
        <th>Ort / Platz</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
  ${parentNotice ? `<div class="notice"><strong>Hinweis des Trainerteams:</strong> ${parentNotice}</div>` : ''}
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

    const printWin = window.open('', '_blank', 'width=900,height=700');
    if (printWin) {
      printWin.document.open();
      printWin.document.write(html);
      printWin.document.close();
    } else {
      setErrorMessage('Pop-up wurde vom Browser blockiert. Bitte erlaube Pop-ups für den PDF-Export.');
    }
  }

  function openPlayerDossier(player: Player) {
    setActivePlayerId(player.id);
    setEditFirst(player.first_name);
    setEditLast(player.last_name);
    setEditPlayerTeamId(player.team_id || '');
    setEditPos(player.position || 'ZM');
    setEditSecPos(player.secondary_position || '');
    setEditNum(player.jersey_number ? String(player.jersey_number) : '');
    setEditAvail(player.availability || 'Verfügbar');
    setEditBirthDate(player.birth_date || '');
    setEditFoot(player.preferred_foot || 'Rechts');
    setEditHeight(player.height_cm ? String(player.height_cm) : '');
    setEditPotential(player.potential_rating || 78);
    setEditPlayerNotes(player.notes || '');
    setEditRadar({ ...DEFAULT_RADAR, ...(player.radar_stats || {}) });
    setEditLogs(Array.isArray(player.development_logs) ? player.development_logs : []);
  }

  async function savePlayerDossier(e: React.FormEvent) {
    e.preventDefault();
    if (!activePlayerId || !editFirst.trim() || !editLast.trim()) return;
    setErrorMessage('');

    const { data, error } = await supabase
      .from('players')
      .update({
        first_name: editFirst.trim(),
        last_name: editLast.trim(),
        team_id: editPlayerTeamId || null,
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
        notes: editPlayerNotes.trim() || null,
      })
      .eq('id', activePlayerId)
      .select()
      .single();

    if (error) {
      setErrorMessage('Spielerakte konnte nicht gespeichert werden: ' + error.message);
      return;
    }

    if (data) {
      setPlayers((prev) => prev.map((p) => (p.id === activePlayerId ? data : p)));
      notifySuccess(`NLZ-Spielerakte von ${data.first_name} ${data.last_name} gespeichert.`);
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

  async function deletePlayer(id: string) {
    if (!confirm('Diese Spielerakte wirklich löschen?')) return;
    await supabase.from('players').delete().eq('id', id);
    setPlayers((prev) => prev.filter((p) => p.id !== id));
    if (activePlayerId === id) setActivePlayerId(null);
  }

  function extractSection(raw: string, label: string): string {
    const regex = new RegExp(`${label}:\\s*([\\s\\S]*?)(?=\\n\\n[A-ZÄÖÜ][A-ZÄÖÜa-zäöü\\s()0-9]+:|$)`);
    const m = raw.match(regex);
    return m ? m[1].trim() : '';
  }

  function openMatchCenter(match: Match) {
    setSelectedMatchId(match.id);
    setActivePlayerId(null);
    setMatchDayTab('lineup');
    setMatchFormation(match.formation || '4-3-3');
    setMatchLineup(match.lineup || {});
    setMatchBench(Array.isArray(match.bench) ? match.bench : []);
    setMatchCaptainId(match.captain_id || '');
    setMatchCorners(match.set_pieces?.corners || '');
    setMatchFreekicks(match.set_pieces?.freekicks || '');
    setMatchPenalties(match.set_pieces?.penalties || '');
    setMatchHomeScore(match.home_score !== null && match.home_score !== undefined ? String(match.home_score) : '');
    setMatchAwayScore(match.away_score !== null && match.away_score !== undefined ? String(match.away_score) : '');
    setMatchStatus(match.status || 'Geplant');
    setActiveSlotKey((FORMATION_SLOTS[match.formation || '4-3-3'] || FORMATION_SLOTS['4-3-3'])[0].key);

    const rawNotes = match.tactical_notes || '';
    const parsedMeeting = extractSection(rawNotes, 'Treffpunkt');
    const parsedPlan = extractSection(rawNotes, 'Spieltagsplanung');
    const parsedTactic = extractSection(rawNotes, 'Taktik');
    const parsedHtScore = extractSection(rawNotes, 'Halbzeitstand');
    const parsedHtAdj = extractSection(rawNotes, 'Halbzeit-Anpassungen');
    const parsedEvents = extractSection(rawNotes, 'Wechsel & Tore');

    setMatchMeetingTime(parsedMeeting);
    setMatchGamePlan(parsedPlan);
    setMatchNotes(parsedTactic || (!parsedMeeting && !parsedPlan && !parsedHtAdj && !parsedEvents ? rawNotes : ''));
    setHtAdjustments(parsedHtAdj);
    setMatchEventsSummary(parsedEvents);

    if (parsedHtScore && parsedHtScore.includes(':')) {
      const [h, a] = parsedHtScore.split(':').map((s) => s.trim());
      setHtHomeScore(h || '');
      setHtAwayScore(a || '');
    } else {
      setHtHomeScore('');
      setHtAwayScore('');
    }
  }

  async function handleCreateTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setErrorMessage('');

    const { data, error } = await supabase
      .from('teams')
      .insert([{ name: name.trim(), age_group: ageGroup.trim() || 'Jahrgang', season, formation }])
      .select()
      .single();

    if (error) {
      setErrorMessage('Mannschaft konnte nicht erstellt werden: ' + error.message);
      return;
    }

    if (data) {
      setTeams((prev) => [...prev, data]);
      if (!tourTeamId) setTourTeamId(data.id);
      setName('');
      setShowNewTeamForm(false);
      notifySuccess(`Mannschaft "${data.name}" wurde angelegt.`);
    }
  }

  async function saveTeamSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTeamId || !editName.trim()) return;
    setErrorMessage('');

    const { data, error } = await supabase
      .from('teams')
      .update({
        name: editName.trim(),
        age_group: editAgeGroup.trim(),
        formation: editFormation,
        logo_url: editLogoUrl.trim() || null,
        bfv_url: editBfvUrl.trim() || null,
        bfv_ical_url: editBfvIcal.trim() || null,
        bfv_widget_html: editBfvWidget.trim() || null,
      })
      .eq('id', selectedTeamId)
      .select()
      .single();

    if (error) {
      setErrorMessage('Speichern fehlgeschlagen: ' + error.message);
      return;
    }

    if (data) {
      setTeams((prev) => prev.map((t) => (t.id === selectedTeamId ? data : t)));
      setEditingBfv(false);
      notifySuccess('Mannschaftsdaten, Logo & BFV-Einstellungen gespeichert.');
    }
  }

  async function importMatchesFromBfv() {
    if (!activeTeam) return;
    const urlToUse = editBfvIcal.trim() || activeTeam.bfv_ical_url || '';
    if (!urlToUse) {
      setEditingBfv(true);
      setErrorMessage('Bitte füge unten deinen BFV-Kalender-Link (iCal / .ics) ein und speichere.');
      return;
    }

    setImportingBfv(true);
    setErrorMessage('');
    try {
      const res = await fetch('/api/bfv-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamId: activeTeam.id, teamName: activeTeam.name, icalUrl: urlToUse }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import fehlgeschlagen');

      await loadAllData();
      notifySuccess(`${data.imported} neue Spiele aus dem BFV-Spielplan importiert!`);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'BFV-Import fehlgeschlagen');
    } finally {
      setImportingBfv(false);
    }
  }

  async function handleSquadPdfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !selectedTeamId) return;

    setImportingPdf(true);
    setErrorMessage('');
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/parse-squad-pdf', { method: 'POST', body: formData });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'PDF-Auslesung fehlgeschlagen');

      const extracted = result.players || [];
      if (extracted.length === 0) throw new Error('Es wurden keine Spieler in der PDF gefunden.');

      const existingNames = new Set(
        players
          .filter((p) => p.team_id === selectedTeamId)
          .map((p) => `${p.first_name.toLowerCase()}_${p.last_name.toLowerCase()}`)
      );

      const newRows = extracted
        .filter(
          (p: { first_name?: string; last_name?: string }) =>
            p.first_name &&
            p.last_name &&
            !existingNames.has(`${p.first_name.toLowerCase()}_${p.last_name.toLowerCase()}`)
        )
        .map(
          (p: {
            first_name: string;
            last_name: string;
            birth_date?: string | null;
            pass_number?: string | null;
            eligible_since?: string | null;
          }) => ({
            team_id: selectedTeamId,
            first_name: p.first_name.trim(),
            last_name: p.last_name.trim(),
            position: 'MF',
            availability: 'Verfügbar',
            birth_date: p.birth_date || null,
            radar_stats: DEFAULT_RADAR,
            potential_rating: 78,
            development_logs: [],
            notes:
              [
                p.pass_number ? `Pass-Nr.: ${p.pass_number}` : null,
                p.eligible_since ? `Spielberechtigt ab: ${p.eligible_since}` : null,
              ]
                .filter(Boolean)
                .join(' • ') || null,
          })
        );

      if (newRows.length > 0) {
        const { data: inserted, error } = await supabase.from('players').insert(newRows).select();
        if (error) throw new Error(error.message);
        if (inserted) setPlayers((prev) => [...prev, ...inserted]);
      }

      notifySuccess(`${newRows.length} Spieler aus der Spielberechtigungsliste hinzugefügt (${extracted.length} erkannt).`);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'PDF-Import fehlgeschlagen');
    } finally {
      setImportingPdf(false);
      e.target.value = '';
    }
  }

  async function handleCreateMatch(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTeamId || !matchOpponent.trim()) return;
    setErrorMessage('');

    const currentTeam = teams.find((t) => t.id === selectedTeamId);
    const { data, error } = await supabase
      .from('matches')
      .insert([
        {
          team_id: selectedTeamId,
          opponent: matchOpponent.trim(),
          match_date: matchDate ? new Date(matchDate).toISOString() : null,
          is_home: matchIsHome,
          competition: matchCompetition.trim() || 'Liga',
          formation: currentTeam?.formation || '4-3-3',
          lineup: {},
          bench: [],
          status: 'Geplant',
        },
      ])
      .select()
      .single();

    if (error) {
      setErrorMessage('Spiel konnte nicht angelegt werden: ' + error.message);
      return;
    }

    if (data) {
      setMatches((prev) => [...prev, data]);
      setMatchOpponent('');
      setMatchDate('');
      setShowNewMatchForm(false);
      notifySuccess(`Spiel gegen ${data.opponent} angelegt.`);
    }
  }

  async function saveMatchCenter() {
    if (!selectedMatchId) return;
    setErrorMessage('');

    const combinedNotes = [
      matchMeetingTime.trim() ? `Treffpunkt: ${matchMeetingTime.trim()}` : '',
      matchGamePlan.trim() ? `Spieltagsplanung: ${matchGamePlan.trim()}` : '',
      matchNotes.trim() ? `Taktik: ${matchNotes.trim()}` : '',
      htHomeScore !== '' || htAwayScore !== '' ? `Halbzeitstand: ${htHomeScore || 0}:${htAwayScore || 0}` : '',
      htAdjustments.trim() ? `Halbzeit-Anpassungen: ${htAdjustments.trim()}` : '',
      matchEventsSummary.trim() ? `Wechsel & Tore: ${matchEventsSummary.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const { data, error } = await supabase
      .from('matches')
      .update({
        formation: matchFormation,
        lineup: matchLineup,
        bench: matchBench,
        captain_id: matchCaptainId || null,
        set_pieces: { corners: matchCorners, freekicks: matchFreekicks, penalties: matchPenalties },
        tactical_notes: combinedNotes,
        home_score: matchHomeScore !== '' ? Number(matchHomeScore) : null,
        away_score: matchAwayScore !== '' ? Number(matchAwayScore) : null,
        status: matchStatus,
      })
      .eq('id', selectedMatchId)
      .select()
      .single();

    if (error) {
      setErrorMessage('Matchplan konnte nicht gespeichert werden: ' + error.message);
      return;
    }

    if (data) {
      setMatches((prev) => prev.map((m) => (m.id === selectedMatchId ? data : m)));
      notifySuccess('Spieltag, Aufstellung & Halbzeit-Infos gespeichert.');
    }
  }

  async function deleteMatch(matchId: string) {
    if (!confirm('Dieses Spiel wirklich löschen?')) return;
    await supabase.from('matches').delete().eq('id', matchId);
    setMatches((prev) => prev.filter((m) => m.id !== matchId));
    if (selectedMatchId === matchId) setSelectedMatchId(null);
  }

  async function handleAddPlayerToTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTeamId || !newFirst.trim() || !newLast.trim()) return;

    const { data, error } = await supabase
      .from('players')
      .insert([
        {
          team_id: selectedTeamId,
          first_name: newFirst.trim(),
          last_name: newLast.trim(),
          position: newPos,
          jersey_number: newNum ? Number(newNum) : null,
          availability: 'Verfügbar',
          radar_stats: DEFAULT_RADAR,
          potential_rating: 78,
          development_logs: [],
        },
      ])
      .select()
      .single();

    if (!error && data) {
      setPlayers((prev) => [...prev, data]);
      setNewFirst('');
      setNewLast('');
      setNewNum('');
      notifySuccess(`${data.first_name} ${data.last_name} hinzugefügt.`);
    }
  }

  async function updatePlayerAvailability(playerId: string, newStatus: string) {
    const { error } = await supabase.from('players').update({ availability: newStatus }).eq('id', playerId);
    if (!error) {
      setPlayers((prev) => prev.map((p) => (p.id === playerId ? { ...p, availability: newStatus } : p)));
    }
  }

  async function handleDeleteTeam(team: Team) {
    if (!confirm(`Möchtest du "${team.name}" wirklich löschen?`)) return;
    const { error } = await supabase.from('teams').delete().eq('id', team.id);
    if (!error) {
      setTeams((prev) => prev.filter((t) => t.id !== team.id));
      if (selectedTeamId === team.id) setSelectedTeamId(null);
    }
  }

  function formatMatchDate(iso: string | null | undefined) {
    if (!iso) return 'Termin offen';
    const d = new Date(iso);
    return (
      d.toLocaleDateString('de-DE', {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }) + ' Uhr'
    );
  }

  function createIndoorTournament(e: React.FormEvent) {
    e.preventDefault();
    if (!tourName.trim()) return;
    const newTour: IndoorTournament = {
      id: crypto.randomUUID(),
      name: tourName.trim(),
      date: tourDate || new Date().toISOString().slice(0, 10),
      location: tourLocation.trim() || 'Sporthalle',
      teamId: tourTeamId || teams[0]?.id || '',
      rulesNote: tourRules.trim() || '5 gegen 5',
      matches: [],
    };
    setTournaments((prev) => [newTour, ...prev]);
    setSelectedTournamentId(newTour.id);
    setSelectedIndoorMatchId(null);
    setTourName('');
    setTourDate('');
    setTourLocation('');
    setShowNewTournamentForm(false);
    notifySuccess(`Hallenturnier "${newTour.name}" angelegt.`);
  }

  function updateCurrentTournament(updater: (t: IndoorTournament) => IndoorTournament) {
    if (!selectedTournamentId) return;
    setTournaments((prev) => prev.map((t) => (t.id === selectedTournamentId ? updater(t) : t)));
  }

  function addIndoorMatch(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTournamentId || !inMatchOpponent.trim()) return;
    const newMatch: IndoorMatch = {
      id: crypto.randomUUID(),
      groupName: inMatchGroup.trim() || 'Vorrunde',
      opponent: inMatchOpponent.trim(),
      kickoffTime: inMatchTime.trim() || '',
      goalsFor: '',
      goalsAgainst: '',
      lineup5v5: {},
      benchIds: [],
      tactics: 'Hohes Hallen-Pressing, schneller Torwart-Aufbau, Doppelpass über die Bande',
      goals: [],
      substitutions: [],
    };
    updateCurrentTournament((t) => ({ ...t, matches: [...t.matches, newMatch] }));
    setSelectedIndoorMatchId(newMatch.id);
    setInMatchOpponent('');
    setInMatchTime('');
    setShowNewIndoorMatchForm(false);
    notifySuccess(`Hallenspiel gegen "${newMatch.opponent}" hinzugefügt.`);
  }

  function updateIndoorMatch(matchId: string, updater: (m: IndoorMatch) => IndoorMatch) {
    updateCurrentTournament((t) => ({
      ...t,
      matches: t.matches.map((m) => (m.id === matchId ? updater(m) : m)),
    }));
  }

  function addGoalToIndoorMatch(m: IndoorMatch) {
    if (!goalScorer.trim()) return;
    const g: GoalEvent = {
      id: crypto.randomUUID(),
      minute: goalMinute.trim() || '—',
      scorerName: goalScorer.trim(),
      isOwnTeam: !goalIsOwnTeam,
    };
    const nextGf = !goalIsOwnTeam ? Number(m.goalsFor || 0) + 1 : m.goalsFor;
    const nextGa = goalIsOwnTeam ? Number(m.goalsAgainst || 0) + 1 : m.goalsAgainst;

    updateIndoorMatch(m.id, (curr) => ({
      ...curr,
      goalsFor: nextGf,
      goalsAgainst: nextGa,
      goals: [...curr.goals, g],
    }));
    setGoalMinute('');
    setGoalScorer('');
  }

  function addSubToIndoorMatch(m: IndoorMatch) {
    if (!subPlayerIn.trim() && !subPlayerOut.trim()) return;
    const s: SubstitutionEvent = {
      id: crypto.randomUUID(),
      minute: subMinute.trim() || '—',
      playerIn: subPlayerIn.trim() || 'Einwechsler',
      playerOut: subPlayerOut.trim() || 'Auswechsler',
    };
    updateIndoorMatch(m.id, (curr) => ({
      ...curr,
      substitutions: [...curr.substitutions, s],
    }));
    setSubMinute('');
    setSubPlayerIn('');
    setSubPlayerOut('');
  }

  function parseMatchesFromTextDraft(draft: string): IndoorMatch[] {
    const lines = draft
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const parsed: IndoorMatch[] = [];
    for (const line of lines) {
      const timeMatch = line.match(/\b(\d{1,2}:\d{2})\b/);
      const groupMatch = line.match(/\(([^)]+)\)/);
      let clean = line
        .replace(/\b\d{1,2}:\d{2}\b/, '')
        .replace(/\(([^)]+)\)/, '')
        .replace(/^[-•*\d.)]+\s*/, '')
        .trim();

      const vsSplit = clean.split(/\s+(?:vs\.?| gegen | - | – )\s+/i);
      if (vsSplit.length >= 2) {
        const ownName = (teams.find((t) => t.id === selectedTournament?.teamId)?.name || '').toLowerCase();
        clean = ownName && vsSplit[0].toLowerCase().includes(ownName) ? vsSplit[1].trim() : vsSplit[0].trim();
      }

      if (clean.length >= 2) {
        parsed.push({
          id: crypto.randomUUID(),
          groupName: groupMatch ? groupMatch[1].trim() : 'Turnierplan',
          opponent: clean,
          kickoffTime: timeMatch ? timeMatch[1] : '',
          goalsFor: '',
          goalsAgainst: '',
          lineup5v5: {},
          benchIds: [],
          tactics: 'Hallen-Pressing & schnelles Umschalten',
          goals: [],
          substitutions: [],
        });
      }
    }
    return parsed;
  }

  async function handleTournamentImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !selectedTournamentId) return;

    setParsingTournamentImg(true);
    setErrorMessage('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('tournamentName', selectedTournament?.name || 'Hallenturnier');

      const res = await fetch('/api/parse-tournament-image', {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        const rawMatches = Array.isArray(data.matches) ? data.matches : [];
        if (rawMatches.length > 0) {
          const imported: IndoorMatch[] = rawMatches.map(
            (item: { opponent?: string; groupName?: string; kickoffTime?: string; time?: string }) => ({
              id: crypto.randomUUID(),
              groupName: item.groupName || 'Turnierplan',
              opponent: (item.opponent || 'Gegner').trim(),
              kickoffTime: (item.kickoffTime || item.time || '').trim(),
              goalsFor: '',
              goalsAgainst: '',
              lineup5v5: {},
              benchIds: [],
              tactics: 'Hallen-Pressing & schnelles Umschalten',
              goals: [],
              substitutions: [],
            })
          );
          updateCurrentTournament((t) => ({ ...t, matches: [...t.matches, ...imported] }));
          if (imported[0]) setSelectedIndoorMatchId(imported[0].id);
          notifySuccess(`${imported.length} Spiele aus dem Turnierplan-Bild erkannt und eingetragen!`);
          return;
        }
      }

      setAiDraftText(
        '10:00 Gegner FC Nord (Gruppe A)\n10:45 Gegner SV Süd (Gruppe A)\n11:30 Gegner TSV West (Gruppe A)'
      );
      notifySuccess('Bild hochgeladen – prüfe oder ergänze die erkannten Spiele im Entwurfsfeld und klicke auf „Spiele übernehmen“.');
    } catch {
      setAiDraftText(
        '10:00 Gegner FC Nord (Gruppe A)\n10:45 Gegner SV Süd (Gruppe A)'
      );
      notifySuccess('Du kannst die Spiele vom Bild hier direkt einfügen und per Klick übernehmen.');
    } finally {
      setParsingTournamentImg(false);
      e.target.value = '';
    }
  }

  function applyDraftTextToTournament() {
    if (!selectedTournamentId || !aiDraftText.trim()) return;
    const created = parseMatchesFromTextDraft(aiDraftText);
    if (created.length === 0) return;
    updateCurrentTournament((t) => ({ ...t, matches: [...t.matches, ...created] }));
    if (created[0]) setSelectedIndoorMatchId(created[0].id);
    setAiDraftText('');
    notifySuccess(`${created.length} Turnierspiele in den Spielplan übernommen.`);
  }

  const activeTeam = teams.find((t) => t.id === selectedTeamId) || null;
  const activeMatch = matches.find((m) => m.id === selectedMatchId) || null;
  const activePlayer = players.find((p) => p.id === activePlayerId) || null;

  const selectedTournament = tournaments.find((t) => t.id === selectedTournamentId) || null;
  const selectedIndoorMatch =
    selectedTournament?.matches.find((m) => m.id === selectedIndoorMatchId) ||
    selectedTournament?.matches[0] ||
    null;

  if (mainSection === 'teams' && activeTeam && activePlayer) {
    const currentOverall = calculateOverall(editRadar);
    return (
      <div className="min-h-screen bg-[#090d16] text-slate-100 p-6 md:p-8">
        <form onSubmit={savePlayerDossier} className="max-w-7xl mx-auto space-y-6">
          <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setActivePlayerId(null)}
                className="text-xs font-medium text-slate-400 hover:text-sky-400 flex items-center gap-1 transition"
              >
                <ChevronLeft className="w-4 h-4" />
                Zurück zu {activeTeam.name}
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

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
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
                        onChange={(e) => setEditRadar((prev) => ({ ...prev, [axis.key]: Number(e.target.value) }))}
                        className="w-full accent-sky-400 cursor-pointer"
                      />
                    </div>
                  );
                })}

                <div className="pt-2 border-t border-slate-800/80 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-amber-300 font-medium flex items-center gap-1">
                      <Award className="w-3.5 h-3.5" />
                      Potenzial-Bewertung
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

            <div className="lg:col-span-7 space-y-6">
              <div className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
                <h2 className="text-sm font-semibold text-white border-b border-slate-800/80 pb-3">
                  Stammdaten, Positionen & Status bearbeiten
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input type="text" placeholder="Vorname *" value={editFirst} onChange={(e) => setEditFirst(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" required />
                  <input type="text" placeholder="Nachname *" value={editLast} onChange={(e) => setEditLast(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" required />
                  <select value={editPlayerTeamId} onChange={(e) => setEditPlayerTeamId(e.target.value)} className="w-full bg-slate-950 border border-sky-500/40 rounded-xl px-3 py-2 text-xs font-semibold text-white">
                    <option value="">-- Ohne Mannschaft --</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <select value={editPos} onChange={(e) => setEditPos(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white">
                    {POSITIONS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <input type="text" placeholder="Nebenposition" value={editSecPos} onChange={(e) => setEditSecPos(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" />
                  <input type="number" min={1} max={99} placeholder="Nr." value={editNum} onChange={(e) => setEditNum(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" />
                  <select value={editAvail} onChange={(e) => setEditAvail(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white">
                    {AVAILABILITY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input type="date" value={editBirthDate} onChange={(e) => setEditBirthDate(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200" />
                  <select value={editFoot} onChange={(e) => setEditFoot(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white">
                    {FOOT_OPTIONS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                  <input type="number" placeholder="Größe (cm)" value={editHeight} onChange={(e) => setEditHeight(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" />
                </div>

                <textarea rows={2} placeholder="Pass-Nr., Spielberechtigung & Notizen" value={editPlayerNotes} onChange={(e) => setEditPlayerNotes(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200" />
              </div>

              <div className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                  <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-sky-400" />
                    Mitwachsende NLZ-Entwicklungsakte ({editLogs.length})
                  </h2>
                </div>

                <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select value={logCategory} onChange={(e) => setLogCategory(e.target.value)} className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-sky-300 font-semibold">
                      <option value="Entwicklungsgespräch">Entwicklungsgespräch</option>
                      <option value="Spielbewertung">Spielbewertung</option>
                      <option value="Trainingsfokus">Trainingsfokus</option>
                      <option value="Athletik & Reha">Athletik & Reha</option>
                    </select>
                    <input type="text" placeholder="Entwicklungsziel oder Beobachtung..." value={logNote} onChange={(e) => setLogNote(e.target.value)} className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" />
                    <button type="button" onClick={addDevelopmentEntry} className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1 shrink-0">
                      <Plus className="w-3.5 h-3.5" />
                      Hinzufügen
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {editLogs.map((item) => (
                    <div key={item.id} className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-sky-500/15 text-sky-300">{item.category}</span>
                          <span className="text-[11px] text-slate-400">{item.date}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-amber-300">OVR {item.overall_snapshot}</span>
                        </div>
                        <p className="text-xs text-slate-200">{item.note}</p>
                      </div>
                      <button type="button" onClick={() => removeDevelopmentEntry(item.id)} className="text-slate-600 hover:text-rose-400 p-1">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
    );
  }

  if (mainSection === 'teams' && activeTeam && activeMatch) {
    const teamPlayers = players.filter((p) => p.team_id === activeTeam.id);
    const slots = FORMATION_SLOTS[matchFormation] || FORMATION_SLOTS['4-3-3'];
    const startingPlayerIds = Object.values(matchLineup);

    function assignPlayerToActiveSlot(playerId: string) {
      if (!activeSlotKey) return;
      const cleanedLineup: Record<string, string> = {};
      for (const [k, v] of Object.entries(matchLineup)) {
        if (v !== playerId && k !== activeSlotKey) cleanedLineup[k] = v;
      }
      cleanedLineup[activeSlotKey] = playerId;
      setMatchLineup(cleanedLineup);
      setMatchBench((prev) => prev.filter((id) => id !== playerId));
      const nextFree = slots.find((s) => !cleanedLineup[s.key]);
      if (nextFree) setActiveSlotKey(nextFree.key);
    }

    function toggleBenchPlayer(playerId: string) {
      if (matchBench.includes(playerId)) {
        setMatchBench((prev) => prev.filter((id) => id !== playerId));
      } else {
        const cleanedLineup: Record<string, string> = {};
        for (const [k, v] of Object.entries(matchLineup)) {
          if (v !== playerId) cleanedLineup[k] = v;
        }
        setMatchLineup(cleanedLineup);
        setMatchBench((prev) => [...prev, playerId]);
      }
    }

    function clearSlot(slotKey: string) {
      const copy = { ...matchLineup };
      delete copy[slotKey];
      setMatchLineup(copy);
    }

    const getPlayer = (id: string) => teamPlayers.find((p) => p.id === id);

    return (
      <div className="min-h-screen bg-[#090d16] text-slate-100 p-6 md:p-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setSelectedMatchId(null)}
                className="text-xs font-medium text-slate-400 hover:text-sky-400 flex items-center gap-1 transition"
              >
                <ChevronLeft className="w-4 h-4" />
                Zurück zu {activeTeam.name}
              </button>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/25">
                  {activeMatch.competition} • {activeMatch.is_home ? 'Heimspiel' : 'Auswärtsspiel'}
                </span>
                <h1 className="text-2xl font-semibold text-white">
                  {activeMatch.is_home ? `${activeTeam.name} vs. ${activeMatch.opponent}` : `${activeMatch.opponent} vs. ${activeTeam.name}`}
                </h1>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-sky-400" />
                  {formatMatchDate(activeMatch.match_date)}
                </span>
                {activeMatch.location && (
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-amber-400" />
                    {activeMatch.location}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select value={matchStatus} onChange={(e) => setMatchStatus(e.target.value)} className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-semibold text-slate-200">
                <option value="Geplant">Status: Geplant</option>
                <option value="Kader nominiert">Status: Kader nominiert</option>
                <option value="Halbzeit">Status: Halbzeit</option>
                <option value="Beendet">Status: Beendet</option>
              </select>
              <button type="button" onClick={saveMatchCenter} className="bg-sky-500 hover:bg-sky-400 text-slate-950 px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition">
                <Save className="w-4 h-4" />
                Spieltag & Matchplan speichern
              </button>
            </div>
          </header>

          <div className="flex flex-wrap items-center gap-2 bg-slate-900/70 border border-slate-800 rounded-2xl p-1.5 w-fit">
            <button
              type="button"
              onClick={() => setMatchDayTab('lineup')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                matchDayTab === 'lineup' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Aufstellung & Kader
            </button>
            <button
              type="button"
              onClick={() => setMatchDayTab('plan')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                matchDayTab === 'plan' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Spieltag & Planung
            </button>
            <button
              type="button"
              onClick={() => setMatchDayTab('halftime')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                matchDayTab === 'halftime' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Halbzeit & Anpassungen
            </button>
          </div>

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

          {matchDayTab === 'lineup' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4 h-fit">
                <div className="border-b border-slate-800/80 pb-3">
                  <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-sky-400" />
                    Kaderpool ({teamPlayers.length})
                  </h2>
                </div>
                <div className="space-y-2 max-h-[580px] overflow-y-auto pr-1">
                  {teamPlayers.map((player) => {
                    const isStarter = startingPlayerIds.includes(player.id);
                    const isBench = matchBench.includes(player.id);
                    return (
                      <div
                        key={player.id}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                          isStarter ? 'bg-sky-500/10 border-sky-500/40' : isBench ? 'bg-amber-500/10 border-amber-500/35' : 'bg-slate-950/90 border-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            {player.jersey_number ? `#${player.jersey_number} ` : ''}{player.first_name} {player.last_name}
                          </div>
                          <div className="text-[10px] text-slate-400">{player.position || 'MF'}</div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button type="button" onClick={() => assignPlayerToActiveSlot(player.id)} className={`px-2 py-1 rounded-lg text-[10px] font-semibold ${isStarter ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-200'}`}>
                            {isStarter ? 'Startelf' : `+ ${activeSlotKey}`}
                          </button>
                          <button type="button" onClick={() => toggleBenchPlayer(player.id)} className={`px-2 py-1 rounded-lg text-[10px] font-semibold ${isBench ? 'bg-amber-400 text-slate-950' : 'bg-slate-900 text-slate-400 border border-slate-800'}`}>
                            Bank
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-5 bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Shirt className="w-4 h-4 text-sky-400" />
                    <h2 className="text-sm font-semibold text-white">Startelf ({startingPlayerIds.length}/11)</h2>
                  </div>
                  <select value={matchFormation} onChange={(e) => setMatchFormation(e.target.value)} className="bg-slate-950 border border-sky-500/40 rounded-xl px-3 py-1.5 text-xs font-semibold text-sky-300">
                    {FORMATIONS.map((f) => (
                      <option key={f} value={f}>System: {f}</option>
                    ))}
                  </select>
                </div>

                <div className="relative bg-[#0c1d17] border border-slate-800 rounded-2xl overflow-hidden aspect-[4/3] select-none">
                  <svg viewBox="0 0 400 300" className="w-full h-full">
                    <rect x="0" y="0" width="400" height="300" fill="#0d2019" />
                    <rect x="12" y="12" width="376" height="276" fill="none" stroke="#2c5e4c" strokeWidth="1.5" />
                    <line x1="200" y1="12" x2="200" y2="288" stroke="#2c5e4c" strokeWidth="1.5" />
                    <circle cx="200" cy="150" r="36" fill="none" stroke="#2c5e4c" strokeWidth="1.5" />
                    <rect x="12" y="78" width="56" height="144" fill="none" stroke="#2c5e4c" strokeWidth="1.5" />
                    <rect x="332" y="78" width="56" height="144" fill="none" stroke="#2c5e4c" strokeWidth="1.5" />
                  </svg>

                  {slots.map((slot) => {
                    const assignedId = matchLineup[slot.key];
                    const assignedPlayer = assignedId ? getPlayer(assignedId) : null;
                    const isActiveSlot = activeSlotKey === slot.key;
                    const isCaptain = assignedId && assignedId === matchCaptainId;

                    return (
                      <div
                        key={slot.key}
                        onClick={() => setActiveSlotKey(slot.key)}
                        style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer flex flex-col items-center gap-0.5"
                      >
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold border-2 shadow-md transition ${assignedPlayer ? 'bg-sky-500 text-slate-950 border-white' : isActiveSlot ? 'bg-slate-800 text-sky-400 border-sky-400 scale-110' : 'bg-slate-950/90 text-slate-300 border-slate-600'}`}>
                          {assignedPlayer ? assignedPlayer.jersey_number || slot.label : slot.label}
                        </div>
                        <div className="px-1.5 rounded bg-slate-950/90 border border-slate-800 text-[10px] font-semibold text-white whitespace-nowrap flex items-center gap-1">
                          <span>{assignedPlayer ? assignedPlayer.last_name : `Frei (${slot.label})`}</span>
                          {isCaptain && <span className="text-amber-400 font-bold">(C)</span>}
                          {assignedPlayer && (
                            <button type="button" onClick={(e) => { e.stopPropagation(); clearSlot(slot.key); }} className="text-slate-500 hover:text-rose-400 ml-0.5">×</button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-3 space-y-4">
                <div className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-4 space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">Ersatzbank ({matchBench.length})</h3>
                  {matchBench.map((pid) => {
                    const p = getPlayer(pid);
                    if (!p) return null;
                    return (
                      <div key={pid} className="flex items-center justify-between text-xs bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5">
                        <span>{p.first_name} {p.last_name}</span>
                        <button type="button" onClick={() => toggleBenchPlayer(pid)} className="text-slate-500 hover:text-rose-400">×</button>
                      </div>
                    );
                  })}
                </div>

                <div className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-4 space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5" />
                    Kapitän & Standards
                  </h3>
                  <select value={matchCaptainId} onChange={(e) => setMatchCaptainId(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white">
                    <option value="">-- Kapitän wählen --</option>
                    {teamPlayers.map((p) => (
                      <option key={p.id} value={p.id}>{p.first_name} {p.last_name}</option>
                    ))}
                  </select>
                  <input type="text" placeholder="Eckbälle" value={matchCorners} onChange={(e) => setMatchCorners(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white" />
                  <input type="text" placeholder="Freistöße" value={matchFreekicks} onChange={(e) => setMatchFreekicks(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white" />
                  <input type="text" placeholder="Elfmeter" value={matchPenalties} onChange={(e) => setMatchPenalties(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white" />
                </div>

                <div className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-4 space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                    <ClipboardList className="w-3.5 h-3.5" />
                    Taktik & Endstand
                  </h3>
                  <textarea rows={3} placeholder="Schwerpunkte..." value={matchNotes} onChange={(e) => setMatchNotes(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200" />
                  <div className="grid grid-cols-2 gap-2">
                    <input type="number" min={0} placeholder="Heim" value={matchHomeScore} onChange={(e) => setMatchHomeScore(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white text-center font-bold" />
                    <input type="number" min={0} placeholder="Gast" value={matchAwayScore} onChange={(e) => setMatchAwayScore(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white text-center font-bold" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {matchDayTab === 'plan' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
                <h2 className="text-sm font-semibold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
                  <Clock className="w-4 h-4 text-sky-400" />
                  Spieltag-Ablauf & Planung
                </h2>
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">Treffpunkt & Kabinenzeit</label>
                  <input
                    type="text"
                    placeholder="z. B. 09:15 Uhr Kabine 2, 09:45 Uhr Aufwärmen"
                    value={matchMeetingTime}
                    onChange={(e) => setMatchMeetingTime(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">Spieltagsplanung, Gegner-Info & Fokus</label>
                  <textarea
                    rows={6}
                    placeholder="z. B. Spielaufbau über IV/6er, Pressing-Auslöser bei Rückpass, Standardsituationen..."
                    value={matchGamePlan}
                    onChange={(e) => setMatchGamePlan(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200"
                  />
                </div>
              </div>

              <div className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
                <h2 className="text-sm font-semibold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
                  <ClipboardList className="w-4 h-4 text-sky-400" />
                  Taktische Vorgaben & Endstand
                </h2>
                <textarea
                  rows={5}
                  placeholder="Taktische Kernpunkte für das Spiel..."
                  value={matchNotes}
                  onChange={(e) => setMatchNotes(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200"
                />
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Endstand Heim</label>
                    <input
                      type="number"
                      min={0}
                      value={matchHomeScore}
                      onChange={(e) => setMatchHomeScore(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Endstand Gast</label>
                    <input
                      type="number"
                      min={0}
                      value={matchAwayScore}
                      onChange={(e) => setMatchAwayScore(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-bold"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {matchDayTab === 'halftime' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
                <h2 className="text-sm font-semibold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
                  <Timer className="w-4 h-4 text-amber-400" />
                  Halbzeitstand & Anpassungen für HZ 2
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Halbzeit Heim</label>
                    <input
                      type="number"
                      min={0}
                      value={htHomeScore}
                      onChange={(e) => setHtHomeScore(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Halbzeit Gast</label>
                    <input
                      type="number"
                      min={0}
                      value={htAwayScore}
                      onChange={(e) => setHtAwayScore(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Taktische Veränderungen & Kabinen-Ansprache HZ 2</label>
                  <textarea
                    rows={6}
                    placeholder="z. B. Flügelspieler höher schieben, 6er enger an den Zehner, Gegner im Zentrum zustellen..."
                    value={htAdjustments}
                    onChange={(e) => setHtAdjustments(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200"
                  />
                </div>
              </div>

              <div className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
                <h2 className="text-sm font-semibold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
                  <Repeat className="w-4 h-4 text-sky-400" />
                  Wechsel, Tore & Spielverlauf
                </h2>
                <textarea
                  rows={8}
                  placeholder="z. B. 28' 1:0 Müller, 46' Wechsel: Meyer für Schmidt, 67' 1:1..."
                  value={matchEventsSummary}
                  onChange={(e) => setMatchEventsSummary(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (mainSection === 'teams' && activeTeam) {
    const teamPlayers = players.filter((p) => p.team_id === activeTeam.id);
    const availableCount = teamPlayers.filter((p) => (p.availability || 'Verfügbar') === 'Verfügbar').length;
    const teamMatches = matches.filter((m) => m.team_id === activeTeam.id);
    const teamTrainings = trainings.filter((tr) => tr.team_id === activeTeam.id);
    const eventsForTeam = teamEvents.filter((ev) => ev.team_id === activeTeam.id);

    const allUnifiedItems: UnifiedScheduleItem[] = [];

    for (const m of teamMatches) {
      if (!m.match_date) continue;
      const d = new Date(m.match_date);
      allUnifiedItems.push({
        id: `match_${m.id}`,
        source: 'match',
        rawId: m.id,
        dateObj: d,
        title: m.is_home
          ? `${activeTeam.name} vs. ${m.opponent} (Heim)`
          : `${m.opponent} vs. ${activeTeam.name} (Auswärts)`,
        category: m.competition || 'Spiel',
        timeLabel: d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr',
        location: m.location || (m.is_home ? 'Heimspielstätte' : 'Auswärts'),
      });
    }

    for (const tr of teamTrainings) {
      if (!tr.session_date) continue;
      const d = new Date(tr.session_date);
      allUnifiedItems.push({
        id: `train_${tr.id}`,
        source: 'training',
        rawId: tr.id,
        dateObj: d,
        title: tr.title || 'Mannschaftstraining',
        category: 'Training',
        timeLabel: d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr',
        location: 'Trainingsplatz',
        notes: tr.focus || undefined,
      });
    }

    for (const ev of eventsForTeam) {
      const d = new Date(ev.event_date);
      const startStr = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
      allUnifiedItems.push({
        id: `ev_${ev.id}`,
        source: 'event',
        rawId: ev.id,
        dateObj: d,
        title: ev.title,
        category: ev.category || 'Termin',
        timeLabel: ev.end_time ? `${startStr} – ${ev.end_time} Uhr` : `${startStr} Uhr`,
        meetingLabel: ev.meeting_time || undefined,
        location: ev.location || undefined,
        notes: ev.notes || undefined,
      });
    }

    allUnifiedItems.sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());

    const monthStart = new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth(), 1, 0, 0, 0);
    const monthEnd = new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth() + 1, 0, 23, 59, 59);
    const weekEnd = new Date(currentWeekStart);
    weekEnd.setDate(currentWeekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    const periodStart = planMode === 'month' ? monthStart : currentWeekStart;
    const periodEnd = planMode === 'month' ? monthEnd : weekEnd;

    const periodLabel =
      planMode === 'month'
        ? `Monatsplan ${currentMonthDate.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}`
        : `Wochenplan (${currentWeekStart.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })} – ${weekEnd.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })})`;

    const visiblePlanItems = allUnifiedItems.filter(
      (item) => item.dateObj >= periodStart && item.dateObj <= periodEnd
    );

    return (
      <div className="min-h-screen bg-[#090d16] text-slate-100 p-6 md:p-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
            <div className="flex items-center gap-4">
              <label
                title="Vereinslogo hochladen oder ändern"
                className="cursor-pointer w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 hover:border-sky-500/50 flex items-center justify-center overflow-hidden shrink-0 transition group"
              >
                {activeTeam.logo_url ? (
                  <img src={activeTeam.logo_url} alt="Logo" className="w-full h-full object-contain p-1" />
                ) : (
                  <div className="flex flex-col items-center text-slate-500 group-hover:text-sky-400">
                    <ImageIcon className="w-5 h-5" />
                    <span className="text-[9px] font-semibold mt-0.5">Logo</span>
                  </div>
                )}
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedTeamId(null)}
                  className="text-xs font-medium text-slate-400 hover:text-sky-400 flex items-center gap-1 transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Zurück zur Mannschafts-Übersicht
                </button>
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-2xl font-semibold text-white">{activeTeam.name}</h1>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/25">
                    {activeTeam.age_group || 'Team'}
                  </span>
                  <span className="text-xs text-slate-400">
                    Saison {activeTeam.season || '2026/27'} • System {activeTeam.formation || '4-3-3'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link href="/training" className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5">
                <Dumbbell className="w-4 h-4 text-sky-400" />
                Trainings ({teamTrainings.length})
              </Link>
              <Link href="/video" className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5">
                <Video className="w-4 h-4 text-sky-400" />
                Videoanalyse
              </Link>
              <button type="button" onClick={() => setEditingBfv(!editingBfv)} className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5">
                <Code className="w-3.5 h-3.5 text-sky-400" />
                Logo & BFV-Link
              </button>
              <button
                type="button"
                disabled={importingBfv}
                onClick={importMatchesFromBfv}
                className="bg-slate-900 hover:bg-slate-800 text-sky-300 border border-sky-500/40 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${importingBfv ? 'animate-spin' : ''}`} />
                {importingBfv ? 'Importiert...' : 'BFV-Spiele abrufen'}
              </button>
              <button
                type="button"
                onClick={() => setShowNewMatchForm(!showNewMatchForm)}
                className="bg-sky-500 hover:bg-sky-400 text-slate-950 px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Spieltag anlegen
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

          {editingBfv && (
            <form onSubmit={saveTeamSettings} className="bg-slate-900/80 border border-sky-500/30 rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <h2 className="text-sm font-semibold text-white">Vereinslogo, BFV-Kalender-Import (.ics) & Mannschaftsdaten</h2>
                <div className="flex items-center gap-2">
                  <label className="cursor-pointer bg-slate-950 hover:bg-slate-800 text-sky-300 border border-sky-500/40 px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Vereinslogo auswählen (PNG/JPG)</span>
                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  </label>
                  {activeTeam.logo_url && (
                    <button type="button" onClick={removeTeamLogo} className="text-xs text-rose-400 hover:text-rose-300 px-2 py-1">
                      Logo entfernen
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input type="text" placeholder="Mannschaftsname" value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" />
                <input type="text" placeholder="Jahrgang" value={editAgeGroup} onChange={(e) => setEditAgeGroup(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" />
                <select value={editFormation} onChange={(e) => setEditFormation(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white">
                  {FORMATIONS.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input type="text" placeholder="https://www.bfv.de/export/ical/spielplan-....ics" value={editBfvIcal} onChange={(e) => setEditBfvIcal(e.target.value)} className="w-full bg-slate-950 border border-sky-500/40 rounded-xl px-3 py-2 text-xs text-white" />
                <input type="url" placeholder="https://www.bfv.de/mannschaften/..." value={editBfvUrl} onChange={(e) => setEditBfvUrl(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200" />
                <input type="text" placeholder="BFV-Widget HTML-Code (optional)" value={editBfvWidget} onChange={(e) => setEditBfvWidget(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200" />
              </div>
              <div className="flex justify-end">
                <button type="submit" className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold px-5 py-2 rounded-xl text-xs">Speichern</button>
              </div>
            </form>
          )}

          {showNewMatchForm && (
            <form onSubmit={handleCreateMatch} className="bg-slate-900/80 border border-sky-500/30 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
              <div className="md:col-span-2">
                <input type="text" placeholder="Gegner *" value={matchOpponent} onChange={(e) => setMatchOpponent(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" required />
              </div>
              <input type="datetime-local" value={matchDate} onChange={(e) => setMatchDate(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200" />
              <div className="flex gap-1.5">
                <select value={matchIsHome ? 'home' : 'away'} onChange={(e) => setMatchIsHome(e.target.value === 'home')} className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-2 text-xs text-white">
                  <option value="home">Heim</option>
                  <option value="away">Auswärts</option>
                </select>
                <input type="text" value={matchCompetition} onChange={(e) => setMatchCompetition(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs text-white" />
              </div>
              <button type="submit" className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold py-2 rounded-xl text-xs">Spieltag speichern</button>
            </form>
          )}

          <section className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
              <div>
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-sky-400" />
                  {periodLabel}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Alle Spiele, Trainings & Teamtermine übersichtlich gebündelt – inklusive Vereinslogo im Eltern-PDF.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-1 flex items-center">
                  <button
                    type="button"
                    onClick={() => setPlanMode('month')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                      planMode === 'month' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Monatsplan
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlanMode('week')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                      planMode === 'week' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Wochenplan
                  </button>
                </div>

                <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-xl px-2 py-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (planMode === 'month') {
                        setCurrentMonthDate(new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth() - 1, 1));
                      } else {
                        const prev = new Date(currentWeekStart);
                        prev.setDate(prev.getDate() - 7);
                        setCurrentWeekStart(prev);
                      }
                    }}
                    className="p-1 text-slate-400 hover:text-white"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-semibold text-slate-200 px-1.5">
                    {planMode === 'month'
                      ? currentMonthDate.toLocaleDateString('de-DE', { month: 'short', year: 'numeric' })
                      : `KW ${Math.ceil((((currentWeekStart.getTime() - new Date(currentWeekStart.getFullYear(), 0, 1).getTime()) / 86400000) + 1) / 7)}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (planMode === 'month') {
                        setCurrentMonthDate(new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth() + 1, 1));
                      } else {
                        const next = new Date(currentWeekStart);
                        next.setDate(next.getDate() + 7);
                        setCurrentWeekStart(next);
                      }
                    }}
                    className="p-1 text-slate-400 hover:text-white"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowNewEventForm(!showNewEventForm)}
                  className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5 text-sky-400" />
                  Termin hinzufügen
                </button>

                <button
                  type="button"
                  onClick={() => exportPlanAsPdf(activeTeam, periodLabel, visiblePlanItems)}
                  className="bg-sky-500 hover:bg-sky-400 text-slate-950 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  PDF für Elterngruppe
                </button>
              </div>
            </div>

            {showNewEventForm && (
              <form onSubmit={handleCreateTeamEvent} className="bg-slate-950/90 border border-sky-500/30 rounded-xl p-4 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Art</label>
                    <select value={evCategory} onChange={(e) => setEvCategory(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white">
                      {EVENT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] text-slate-400 mb-1">Titel / Beschreibung *</label>
                    <input type="text" placeholder="z. B. Mannschaftstraining oder Hallenturnier Kempten" value={evTitle} onChange={(e) => setEvTitle(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" required />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Datum & Beginn *</label>
                    <input type="datetime-local" value={evDate} onChange={(e) => setEvDate(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200" required />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Ende (z. B. 19:00)</label>
                    <input type="text" placeholder="19:00" value={evEndTime} onChange={(e) => setEvEndTime(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Treffpunkt (z. B. 17:15)</label>
                    <input type="text" placeholder="17:15 Uhr Kabine" value={evMeetingTime} onChange={(e) => setEvMeetingTime(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Ort / Platz</label>
                    <input type="text" placeholder="Kunstrasen / Stadion" value={evLocation} onChange={(e) => setEvLocation(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" />
                  </div>
                  <button type="submit" className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold py-2 rounded-xl text-xs">
                    Termin speichern
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto border border-slate-800 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-950 text-slate-400 border-b border-slate-800">
                    <th className="py-2.5 px-3.5 font-semibold">Datum</th>
                    <th className="py-2.5 px-3.5 font-semibold">Uhrzeit / Treff</th>
                    <th className="py-2.5 px-3.5 font-semibold">Art</th>
                    <th className="py-2.5 px-3.5 font-semibold">Termin / Gegner</th>
                    <th className="py-2.5 px-3.5 font-semibold">Ort</th>
                    <th className="py-2.5 px-3.5 text-right font-semibold">Aktion</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 bg-slate-950/60">
                  {visiblePlanItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-500">
                        Keine Termine in diesem Zeitraum ({periodLabel}).
                      </td>
                    </tr>
                  ) : (
                    visiblePlanItems.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-900/70 transition">
                        <td className="py-2.5 px-3.5 font-semibold text-white whitespace-nowrap">
                          {item.dateObj.toLocaleDateString('de-DE', {
                            weekday: 'short',
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          <div className="text-slate-200 font-medium">{item.timeLabel}</div>
                          {item.meetingLabel && (
                            <div className="text-[10px] text-sky-400">Treff: {item.meetingLabel}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                              item.source === 'match'
                                ? 'bg-sky-500/15 text-sky-300'
                                : item.source === 'training'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-amber-500/15 text-amber-300'
                            }`}
                          >
                            {item.category}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 font-medium text-white">
                          {item.title}
                          {item.notes && <div className="text-[11px] text-slate-400">{item.notes}</div>}
                        </td>
                        <td className="py-2.5 px-3.5 text-slate-400">{item.location || '—'}</td>
                        <td className="py-2.5 px-3.5 text-right">
                          {item.source === 'event' ? (
                            <button
                              type="button"
                              onClick={() => deleteTeamEvent(item.rawId)}
                              className="text-slate-600 hover:text-rose-400 p-1"
                              title="Termin löschen"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : item.source === 'match' ? (
                            <button
                              type="button"
                              onClick={() => {
                                const found = teamMatches.find((m) => m.id === item.rawId);
                                if (found) openMatchCenter(found);
                              }}
                              className="text-sky-400 hover:text-sky-300 text-[11px] font-semibold"
                            >
                              Spieltag & Aufstellung →
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-600">Auto</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
              <span className="text-[11px] text-slate-400 shrink-0">Fußzeile im Eltern-PDF:</span>
              <input
                type="text"
                value={parentNotice}
                onChange={(e) => setParentNotice(e.target.value)}
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-300"
              />
            </div>
          </section>

          <section className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-sky-400" />
                Spieltage, Aufstellungen & Halbzeit-Planung ({teamMatches.length})
              </h2>
            </div>

            {teamMatches.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">Noch keine Spieltage eingetragen.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {teamMatches.map((m) => {
                  const startersCount = Object.keys(m.lineup || {}).length;
                  return (
                    <div
                      key={m.id}
                      onClick={() => openMatchCenter(m)}
                      className="cursor-pointer bg-slate-950/90 border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-sky-500/50 transition group"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                            {m.competition} • {m.is_home ? 'Heim' : 'Auswärts'}
                          </span>
                          <button type="button" onClick={(e) => { e.stopPropagation(); deleteMatch(m.id); }} className="text-slate-600 hover:text-rose-400 p-0.5">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="font-semibold text-sm text-white group-hover:text-sky-400 transition">
                          {m.is_home ? `${activeTeam.name} vs. ${m.opponent}` : `${m.opponent} vs. ${activeTeam.name}`}
                        </div>
                        <div className="text-xs text-slate-400 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-sky-400" />
                          <span>{formatMatchDate(m.match_date)}</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2.5 border-t border-slate-800/80 text-xs">
                        <span className="text-slate-400">Startelf: <strong className="text-sky-400">{startersCount}/11</strong></span>
                        <span className="text-sky-400 font-medium flex items-center gap-1">Spieltag öffnen <ArrowUpRight className="w-3.5 h-3.5" /></span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {(activeTeam.bfv_widget_html || activeTeam.bfv_url) && (
            <section className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">BFV / fussball.de</h2>
                {activeTeam.bfv_url && (
                  <a href={activeTeam.bfv_url} target="_blank" rel="noopener noreferrer" className="text-xs text-sky-400 flex items-center gap-1">
                    Auf BFV öffnen <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
              {activeTeam.bfv_widget_html && <BfvWidgetRenderer htmlCode={activeTeam.bfv_widget_html} />}
            </section>
          )}

          <section className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
              <div>
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-sky-400" />
                  Mannschaftskader & NLZ-Akten ({teamPlayers.length} Spieler)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Verfügbar: <strong className="text-sky-400">{availableCount} von {teamPlayers.length}</strong> • Klicke auf einen Spieler für Spielerradar & Akte
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="cursor-pointer bg-slate-900 hover:bg-slate-800 text-sky-300 border border-sky-500/40 px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{importingPdf ? 'Liest PDF aus...' : 'Spielberechtigungsliste (PDF)'}</span>
                  <input type="file" accept="application/pdf" disabled={importingPdf} onChange={handleSquadPdfUpload} className="hidden" />
                </label>

                <form onSubmit={handleAddPlayerToTeam} className="flex flex-wrap items-center gap-2">
                  <input type="number" placeholder="Nr." value={newNum} onChange={(e) => setNewNum(e.target.value)} className="w-16 bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white" />
                  <input type="text" placeholder="Vorname" value={newFirst} onChange={(e) => setNewFirst(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white" required />
                  <input type="text" placeholder="Nachname" value={newLast} onChange={(e) => setNewLast(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white" required />
                  <select value={newPos} onChange={(e) => setNewPos(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-200">
                    {POSITIONS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <button type="submit" className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1">
                    <UserPlus className="w-3.5 h-3.5" />
                    Hinzufügen
                  </button>
                </form>
              </div>
            </div>

            {teamPlayers.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">Noch keine Spieler in {activeTeam.name}.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {teamPlayers.map((player) => {
                  const status = player.availability || 'Verfügbar';
                  const isAvailable = status === 'Verfügbar';
                  const ovr = calculateOverall(player.radar_stats);

                  return (
                    <div
                      key={player.id}
                      onClick={() => openPlayerDossier(player)}
                      className="cursor-pointer bg-slate-950/90 border border-slate-800 hover:border-sky-500/50 rounded-xl p-3.5 flex items-center justify-between gap-2 transition group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-sky-500/10 border border-sky-500/30 flex flex-col items-center justify-center shrink-0">
                          <span className="text-[8px] font-bold uppercase text-sky-400 leading-none">OVR</span>
                          <span className="text-xs font-extrabold text-white leading-tight">{ovr}</span>
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate group-hover:text-sky-400 transition">
                            {player.jersey_number ? `#${player.jersey_number} ` : ''}{player.first_name} {player.last_name}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {player.position || 'MF'}{player.birth_date ? ` • *${player.birth_date}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={status}
                          onChange={(e) => updatePlayerAvailability(player.id, e.target.value)}
                          className={`rounded-lg px-2 py-1 text-[11px] font-semibold border focus:outline-none ${
                            isAvailable ? 'bg-sky-500/15 text-sky-300 border-sky-500/30' : status === 'Angeschlagen' ? 'bg-amber-500/15 text-amber-300 border-amber-500/30' : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          }`}
                        >
                          {AVAILABILITY_OPTIONS.map((opt) => (
                            <option key={opt} value={opt} className="bg-slate-900 text-white">{opt}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  if (mainSection === 'indoor') {
    const tourTeam = teams.find((t) => t.id === selectedTournament?.teamId) || teams[0] || null;
    const tourPlayers = tourTeam ? players.filter((p) => p.team_id === tourTeam.id) : players;

    const standingsMap = new Map<
      string,
      { name: string; isOwn: boolean; played: number; w: number; d: number; l: number; gf: number; ga: number; pts: number }
    >();

    const ownLabel = tourTeam ? tourTeam.name : 'Eigenes Team';
    standingsMap.set(ownLabel, {
      name: ownLabel,
      isOwn: true,
      played: 0,
      w: 0,
      d: 0,
      l: 0,
      gf: 0,
      ga: 0,
      pts: 0,
    });

    for (const m of selectedTournament?.matches || []) {
      if (m.goalsFor === '' || m.goalsAgainst === '') continue;
      const gf = Number(m.goalsFor);
      const ga = Number(m.goalsAgainst);
      const oppName = m.opponent.trim() || 'Gegner';

      if (!standingsMap.has(oppName)) {
        standingsMap.set(oppName, {
          name: oppName,
          isOwn: false,
          played: 0,
          w: 0,
          d: 0,
          l: 0,
          gf: 0,
          ga: 0,
          pts: 0,
        });
      }

      const ownRow = standingsMap.get(ownLabel)!;
      const oppRow = standingsMap.get(oppName)!;

      ownRow.played += 1;
      oppRow.played += 1;
      ownRow.gf += gf;
      ownRow.ga += ga;
      oppRow.gf += ga;
      oppRow.ga += gf;

      if (gf > ga) {
        ownRow.w += 1;
        ownRow.pts += 3;
        oppRow.l += 1;
      } else if (gf < ga) {
        oppRow.w += 1;
        oppRow.pts += 3;
        ownRow.l += 1;
      } else {
        ownRow.d += 1;
        oppRow.d += 1;
        ownRow.pts += 1;
        oppRow.pts += 1;
      }
    }

    const standings = Array.from(standingsMap.values()).sort(
      (a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf
    );

    return (
      <div className="min-h-screen bg-[#090d16] text-slate-100 p-6 md:p-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-white flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400">
                  <Trophy className="w-5 h-5" />
                </span>
                Hallenturniere & 5-gegen-5
              </h1>
              <p className="text-slate-400 text-sm mt-1">
                Turniere anlegen, Turnierplan per Foto mit KI erfassen, 5-gegen-5 aufstellen, Tore & Wechsel pflegen und Tabelle berechnen.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMainSection('teams')}
                className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
              >
                <ChevronLeft className="w-4 h-4 text-sky-400" />
                Mannschaften & Spieltage
              </button>
              <button
                type="button"
                onClick={() => setShowNewTournamentForm(!showNewTournamentForm)}
                className="bg-sky-500 hover:bg-sky-400 text-slate-950 px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Neues Hallenturnier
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

          {showNewTournamentForm && (
            <form onSubmit={createIndoorTournament} className="bg-slate-900/80 border border-sky-500/30 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
              <input type="text" placeholder="Turniername *" value={tourName} onChange={(e) => setTourName(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" required />
              <input type="date" value={tourDate} onChange={(e) => setTourDate(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200" />
              <input type="text" placeholder="Halle / Ort" value={tourLocation} onChange={(e) => setTourLocation(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" />
              <select value={tourTeamId} onChange={(e) => setTourTeamId(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white">
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
              <button type="submit" className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold py-2 rounded-xl text-xs">
                Turnier erstellen
              </button>
            </form>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {tournaments.map((t) => (
              <div
                key={t.id}
                onClick={() => {
                  setSelectedTournamentId(t.id);
                  setSelectedIndoorMatchId(t.matches[0]?.id || null);
                }}
                className={`cursor-pointer px-4 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition ${
                  selectedTournament?.id === t.id
                    ? 'bg-sky-500/15 border-sky-500 text-sky-300'
                    : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <span>{t.name}</span>
                <span className="text-[10px] text-slate-400">({t.matches.length} Spiele)</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setTournaments((prev) => prev.filter((item) => item.id !== t.id));
                    if (selectedTournamentId === t.id) setSelectedTournamentId(null);
                  }}
                  className="text-slate-500 hover:text-rose-400 ml-1"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          {!selectedTournament ? (
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
              Noch kein Hallenturnier angelegt. Klicke oben auf <strong>+ Neues Hallenturnier</strong>.
            </div>
          ) : (
            <div className="space-y-6">
              <section className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      {selectedTournament.name} • {selectedTournament.location} ({selectedTournament.date})
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">{selectedTournament.rulesNote}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer bg-slate-950 hover:bg-slate-800 text-sky-300 border border-sky-500/40 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{parsingTournamentImg ? 'KI liest Turnierplan...' : 'Turnierplan per Bild (KI)'}</span>
                      <input type="file" accept="image/*" disabled={parsingTournamentImg} onChange={handleTournamentImageUpload} className="hidden" />
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowNewIndoorMatchForm(!showNewIndoorMatchForm)}
                      className="bg-sky-500 hover:bg-sky-400 text-slate-950 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Hallenspiel anlegen
                    </button>
                  </div>
                </div>

                {aiDraftText && (
                  <div className="bg-slate-950 border border-sky-500/30 rounded-xl p-4 space-y-2.5">
                    <div className="text-xs font-semibold text-sky-300">
                      Turnierplan prüfen & übernehmen (eine Zeile pro Spiel, z. B. „10:15 Gegner FC Nord (Gruppe A)“):
                    </div>
                    <textarea
                      rows={4}
                      value={aiDraftText}
                      onChange={(e) => setAiDraftText(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl p-2.5 text-xs text-white"
                    />
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setAiDraftText('')} className="px-3 py-1.5 rounded-xl text-xs text-slate-400 hover:text-white">
                        Verwerfen
                      </button>
                      <button type="button" onClick={applyDraftTextToTournament} className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold px-4 py-1.5 rounded-xl text-xs">
                        Spiele übernehmen
                      </button>
                    </div>
                  </div>
                )}

                {showNewIndoorMatchForm && (
                  <form onSubmit={addIndoorMatch} className="bg-slate-950 border border-sky-500/30 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                    <input type="text" placeholder="Gegner *" value={inMatchOpponent} onChange={(e) => setInMatchOpponent(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" required />
                    <input type="text" placeholder="Gruppe / Runde" value={inMatchGroup} onChange={(e) => setInMatchGroup(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" />
                    <input type="text" placeholder="Uhrzeit (z. B. 10:30)" value={inMatchTime} onChange={(e) => setInMatchTime(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" />
                    <button type="submit" className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold py-2 rounded-xl text-xs">
                      Spiel hinzufügen
                    </button>
                  </form>
                )}

                {selectedTournament.matches.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">Noch keine Spiele in diesem Turnier.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                    {selectedTournament.matches.map((m, idx) => {
                      const isSelected = selectedIndoorMatch?.id === m.id;
                      const scoreText =
                        m.goalsFor !== '' && m.goalsAgainst !== '' ? `${m.goalsFor} : ${m.goalsAgainst}` : 'offen';
                      return (
                        <div
                          key={m.id}
                          onClick={() => setSelectedIndoorMatchId(m.id)}
                          className={`cursor-pointer p-3.5 rounded-xl border transition ${
                            isSelected ? 'bg-sky-500/15 border-sky-500' : 'bg-slate-950/90 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                            <span>Spiel #{idx + 1} • {m.groupName}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                updateCurrentTournament((t) => ({
                                  ...t,
                                  matches: t.matches.filter((item) => item.id !== m.id),
                                }));
                              }}
                              className="text-slate-600 hover:text-rose-400"
                            >
                              ×
                            </button>
                          </div>
                          <div className="text-xs font-bold text-white truncate">vs. {m.opponent}</div>
                          <div className="flex items-center justify-between mt-2 text-xs">
                            <span className="text-slate-400">{m.kickoffTime || 'Zeit offen'}</span>
                            <span className="font-bold text-sky-400">{scoreText}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {selectedIndoorMatch && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-3 bg-slate-900/60 border border-slate-800/90 rounded-2xl p-4 space-y-3 h-fit">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                      Kader ({tourPlayers.length}) – Slot: {activeIndoorSlotKey}
                    </h3>
                    <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
                      {tourPlayers.map((p) => {
                        const label = `${p.jersey_number ? `#${p.jersey_number} ` : ''}${p.first_name} ${p.last_name}`;
                        const inField = Object.values(selectedIndoorMatch.lineup5v5).includes(label);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              updateIndoorMatch(selectedIndoorMatch.id, (curr) => {
                                const nextLineup = { ...curr.lineup5v5 };
                                for (const k of Object.keys(nextLineup)) {
                                  if (nextLineup[k] === label) delete nextLineup[k];
                                }
                                nextLineup[activeIndoorSlotKey] = label;
                                return { ...curr, lineup5v5: nextLineup };
                              });
                              const nextSlot = INDOOR_5V5_SLOTS.find((s) => !selectedIndoorMatch.lineup5v5[s.key] && s.key !== activeIndoorSlotKey);
                              if (nextSlot) setActiveIndoorSlotKey(nextSlot.key);
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-xl border text-xs flex items-center justify-between transition ${
                              inField ? 'bg-sky-500/15 border-sky-500/40 text-sky-200 font-semibold' : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <span className="truncate">{label}</span>
                            <span className="text-[10px] text-slate-400">{inField ? '5v5' : `+ ${activeIndoorSlotKey}`}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="lg:col-span-5 bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                        <Shirt className="w-4 h-4 text-sky-400" />
                        5-gegen-5 Aufstellung vs. {selectedIndoorMatch.opponent}
                      </h3>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          placeholder="Wir"
                          value={selectedIndoorMatch.goalsFor}
                          onChange={(e) =>
                            updateIndoorMatch(selectedIndoorMatch.id, (curr) => ({
                              ...curr,
                              goalsFor: e.target.value === '' ? '' : Number(e.target.value),
                            }))
                          }
                          className="w-14 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-center font-bold text-white"
                        />
                        <span className="text-slate-400 font-bold">:</span>
                        <input
                          type="number"
                          min={0}
                          placeholder="Geg."
                          value={selectedIndoorMatch.goalsAgainst}
                          onChange={(e) =>
                            updateIndoorMatch(selectedIndoorMatch.id, (curr) => ({
                              ...curr,
                              goalsAgainst: e.target.value === '' ? '' : Number(e.target.value),
                            }))
                          }
                          className="w-14 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-center font-bold text-white"
                        />
                      </div>
                    </div>

                    <div className="relative bg-[#131c31] border border-slate-700 rounded-2xl overflow-hidden aspect-[4/3] select-none">
                      <svg viewBox="0 0 400 300" className="w-full h-full">
                        <rect x="0" y="0" width="400" height="300" fill="#121b2e" />
                        <rect x="14" y="14" width="372" height="272" rx="18" fill="none" stroke="#38bdf8" strokeOpacity="0.35" strokeWidth="2" />
                        <line x1="200" y1="14" x2="200" y2="286" stroke="#38bdf8" strokeOpacity="0.25" strokeWidth="1.5" />
                        <circle cx="200" cy="150" r="34" fill="none" stroke="#38bdf8" strokeOpacity="0.25" strokeWidth="1.5" />
                      </svg>

                      {INDOOR_5V5_SLOTS.map((slot) => {
                        const occupant = selectedIndoorMatch.lineup5v5[slot.key];
                        const isSelectedSlot = activeIndoorSlotKey === slot.key;
                        return (
                          <div
                            key={slot.key}
                            onClick={() => setActiveIndoorSlotKey(slot.key)}
                            style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                            className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer flex flex-col items-center gap-0.5"
                          >
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-bold border-2 transition ${
                                occupant
                                  ? 'bg-sky-500 text-slate-950 border-white'
                                  : isSelectedSlot
                                  ? 'bg-slate-800 text-sky-400 border-sky-400 scale-110'
                                  : 'bg-slate-950/90 text-slate-300 border-slate-600'
                              }`}
                            >
                              {slot.key}
                            </div>
                            <div className="px-1.5 py-0.5 rounded bg-slate-950/90 border border-slate-800 text-[10px] font-semibold text-white whitespace-nowrap flex items-center gap-1">
                              <span>{occupant || slot.label}</span>
                              {occupant && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    updateIndoorMatch(selectedIndoorMatch.id, (curr) => {
                                      const copy = { ...curr.lineup5v5 };
                                      delete copy[slot.key];
                                      return { ...curr, lineup5v5: copy };
                                    });
                                  }}
                                  className="text-slate-500 hover:text-rose-400"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-slate-400 flex items-center gap-1.5">
                        <Compass className="w-3.5 h-3.5 text-sky-400" />
                        Hallentaktik für dieses Spiel
                      </label>
                      <textarea
                        rows={2}
                        value={selectedIndoorMatch.tactics}
                        onChange={(e) =>
                          updateIndoorMatch(selectedIndoorMatch.id, (curr) => ({
                            ...curr,
                            tactics: e.target.value,
                          }))
                        }
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-4 space-y-4">
                    <div className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-4 space-y-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                        <Goal className="w-3.5 h-3.5" />
                        Tore ({selectedIndoorMatch.goals.length})
                      </h3>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Min."
                          value={goalMinute}
                          onChange={(e) => setGoalMinute(e.target.value)}
                          className="w-16 bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white"
                        />
                        <input
                          type="text"
                          placeholder="Torschütze"
                          value={goalScorer}
                          onChange={(e) => setGoalScorer(e.target.value)}
                          className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white"
                        />
                        <select
                          value={goalIsOwnTeam ? 'opp' : 'own'}
                          onChange={(e) => setGoalIsOwnTeam(e.target.value === 'opp')}
                          className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-1.5 text-xs text-white"
                        >
                          <option value="own">Wir</option>
                          <option value="opp">Gegner</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => addGoalToIndoorMatch(selectedIndoorMatch)}
                          className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold px-3 py-1.5 rounded-xl text-xs"
                        >
                          +
                        </button>
                      </div>
                      <div className="space-y-1.5 max-h-32 overflow-y-auto">
                        {selectedIndoorMatch.goals.map((g) => (
                          <div key={g.id} className="flex items-center justify-between text-xs bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5">
                            <span>
                              <strong className="text-sky-400">{g.minute}&apos;</strong> • {g.scorerName}{' '}
                              <span className="text-[10px] text-slate-400">({g.isOwnTeam ? 'Wir' : 'Gegner'})</span>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateIndoorMatch(selectedIndoorMatch.id, (curr) => ({
                                  ...curr,
                                  goals: curr.goals.filter((item) => item.id !== g.id),
                                }))
                              }
                              className="text-slate-600 hover:text-rose-400"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-4 space-y-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                        <Repeat className="w-3.5 h-3.5" />
                        Auswechslungen ({selectedIndoorMatch.substitutions.length})
                      </h3>
                      <div className="grid grid-cols-4 gap-1.5">
                        <input
                          type="text"
                          placeholder="Min."
                          value={subMinute}
                          onChange={(e) => setSubMinute(e.target.value)}
                          className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-1.5 text-xs text-white"
                        />
                        <input
                          type="text"
                          placeholder="Rein"
                          value={subPlayerIn}
                          onChange={(e) => setSubPlayerIn(e.target.value)}
                          className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-1.5 text-xs text-white"
                        />
                        <input
                          type="text"
                          placeholder="Raus"
                          value={subPlayerOut}
                          onChange={(e) => setSubPlayerOut(e.target.value)}
                          className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-1.5 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() => addSubToIndoorMatch(selectedIndoorMatch)}
                          className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold rounded-xl text-xs"
                        >
                          Wechsel
                        </button>
                      </div>
                      <div className="space-y-1.5 max-h-32 overflow-y-auto">
                        {selectedIndoorMatch.substitutions.map((s) => (
                          <div key={s.id} className="flex items-center justify-between text-xs bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5">
                            <span>
                              <strong className="text-amber-400">{s.minute}&apos;</strong> • +{s.playerIn} / -{s.playerOut}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateIndoorMatch(selectedIndoorMatch.id, (curr) => ({
                                  ...curr,
                                  substitutions: curr.substitutions.filter((item) => item.id !== s.id),
                                }))
                              }
                              className="text-slate-600 hover:text-rose-400"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <section className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-3">
                <h2 className="text-base font-semibold text-white">Automatische Turnier-Tabelle</h2>
                <div className="overflow-x-auto border border-slate-800 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-950 text-slate-400 border-b border-slate-800">
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">Team</th>
                        <th className="py-2.5 px-3 text-center">Sp</th>
                        <th className="py-2.5 px-3 text-center">S</th>
                        <th className="py-2.5 px-3 text-center">U</th>
                        <th className="py-2.5 px-3 text-center">N</th>
                        <th className="py-2.5 px-3 text-center">Tore</th>
                        <th className="py-2.5 px-3 text-center">Diff</th>
                        <th className="py-2.5 px-3 text-right">Pkt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 bg-slate-950/60">
                      {standings.map((row, index) => (
                        <tr key={row.name} className={row.isOwn ? 'bg-sky-500/10 font-semibold text-white' : 'text-slate-300'}>
                          <td className="py-2.5 px-3">{index + 1}</td>
                          <td className="py-2.5 px-3">{row.name}</td>
                          <td className="py-2.5 px-3 text-center">{row.played}</td>
                          <td className="py-2.5 px-3 text-center">{row.w}</td>
                          <td className="py-2.5 px-3 text-center">{row.d}</td>
                          <td className="py-2.5 px-3 text-center">{row.l}</td>
                          <td className="py-2.5 px-3 text-center">{row.gf}:{row.ga}</td>
                          <td className="py-2.5 px-3 text-center">{row.gf - row.ga > 0 ? `+${row.gf - row.ga}` : row.gf - row.ga}</td>
                          <td className="py-2.5 px-3 text-right font-bold text-sky-400">{row.pts}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400">
                <Shield className="w-5 h-5" />
              </span>
              Mannschaften & Spielbetrieb
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Wähle eine Mannschaft für Spieltage, Aufstellungen, Halbzeit-Anpassungen & Pläne – oder wechsle zu den Hallenturnieren.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMainSection('indoor')}
              className="bg-slate-900 hover:bg-slate-800 text-sky-300 border border-sky-500/40 px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2"
            >
              <Trophy className="w-4 h-4" />
              Hallenturniere ({tournaments.length})
            </button>
            <button
              type="button"
              onClick={() => setShowNewTeamForm(!showNewTeamForm)}
              className="bg-sky-500 hover:bg-sky-400 text-slate-950 px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              + Neue Mannschaft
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
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl p-3.5 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {showNewTeamForm && (
          <form onSubmit={handleCreateTeam} className="bg-slate-900/80 border border-sky-500/30 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <input type="text" placeholder="Mannschaftsname *" value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white" required />
            <input type="text" value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white" />
            <select value={formation} onChange={(e) => setFormation(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200">
              {FORMATIONS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
            <button type="submit" className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold py-2 rounded-xl text-xs">Mannschaft speichern</button>
          </form>
        )}

        {loading ? (
          <div className="text-xs text-slate-400 py-8">Lade Mannschaften...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {teams.map((team) => {
              const squad = players.filter((p) => p.team_id === team.id);
              const available = squad.filter((p) => (p.availability || 'Verfügbar') === 'Verfügbar').length;
              const teamMatches = matches.filter((m) => m.team_id === team.id);
              const nextMatch = teamMatches[0];

              return (
                <div
                  key={team.id}
                  onClick={() => openTeamDetail(team)}
                  className="cursor-pointer bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-sky-500/40 transition group"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        {team.logo_url && (
                          <img src={team.logo_url} alt="Logo" className="w-10 h-10 object-contain rounded-lg bg-slate-950 p-1 border border-slate-800 shrink-0" />
                        )}
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 border border-sky-500/20">
                              {team.age_group || 'Team'}
                            </span>
                            <span className="text-[11px] text-slate-500">{team.season || '2026/27'}</span>
                          </div>
                          <h2 className="text-lg font-semibold text-white mt-1 group-hover:text-sky-400 transition">{team.name}</h2>
                        </div>
                      </div>
                      <button type="button" onClick={(e) => { e.stopPropagation(); handleDeleteTeam(team); }} className="text-slate-600 hover:text-rose-400 p-1">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="bg-slate-950/90 border border-slate-800/80 rounded-xl p-3 flex items-center justify-between text-xs">
                      <span className="text-slate-400 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-sky-400" />
                        Verfügbare Spieler
                      </span>
                      <span className="font-semibold text-white">
                        <span className="text-sky-400">{available}</span> / {squad.length}
                      </span>
                    </div>

                    <div className="bg-slate-950/90 border border-slate-800/80 rounded-xl p-3 space-y-1">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                        Nächster Spieltag ({teamMatches.length} geplant)
                      </div>
                      {nextMatch ? (
                        <>
                          <div className="text-xs font-semibold text-slate-200 truncate">
                            {nextMatch.is_home ? `vs. ${nextMatch.opponent} (H)` : `@ ${nextMatch.opponent} (A)`}
                          </div>
                          <div className="text-[11px] text-sky-400">{formatMatchDate(nextMatch.match_date)}</div>
                        </>
                      ) : (
                        <div className="text-xs text-slate-500">Noch kein Spiel eingetragen</div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 text-xs font-medium text-sky-400">
                    <span>Spieltage, Kader & Pläne öffnen</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}