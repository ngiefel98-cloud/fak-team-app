'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Video,
  ThumbsUp,
  ThumbsDown,
  Lightbulb,
  Pencil,
  Trash2,
  Play,
  Upload,
  CloudUpload,
  Eraser,
  Sparkles,
  Loader2,
  ScanSearch,
  AlertCircle,
  Shirt,
  Compass,
  ChevronDown,
  ChevronRight,
  FolderPlus,
  Trophy,
  Dumbbell,
  Save,
  FolderOpen,
  CheckCircle2,
  Calendar,
  Square,
  Activity,
  Zap,
} from 'lucide-react';

interface Player {
  id: string;
  first_name: string;
  last_name: string;
}

interface VideoSession {
  id: string;
  title: string;
  session_type: 'Spiel' | 'Training';
  session_date: string;
  own_team_color: string;
  opponent_team_color: string;
  attack_direction?: 'auto' | 'link' | 'recht';
  video_file_name?: string | null;
  analysis_status?: string;
  created_at: string;
}

interface VideoClip {
  id: string;
  session_id: string | null;
  title: string;
  video_url: string;
  start_time: number;
  end_time: number | null;
  tag_type: string;
  comment: string;
  player_id: string | null;
  created_at: string;
}

interface MatchMetrics {
  homePossessionSamples: number;
  oppPossessionSamples: number;
  homePasses: number;
  oppPasses: number;
  homeRecoveries: number[];
  oppRecoveries: number[];
}

const QUICK_COLORS = ['Weiß', 'Blau', 'Rot', 'Schwarz', 'Gelb', 'Grün', 'Orange'];

const EVENT_CATEGORIES = [
  'ALLE',
  'Tor Heim',
  'Tor Gegner',
  'Torschuss',
  'Eckball',
  'Abstoß',
  'Anstoß',
  'Einwurf',
  'Freistoß',
  'Elfmeter',
  'Abseits',
  'Spielaufbau',
  'Pressing',
  'Umschalten',
];

const METRIC_MARKER_PREFIX = '<!--METRICS:';

export default function VideoAnalysisPage() {
  const [sessions, setSessions] = useState<VideoSession[]>([]);
  const [clipCountsBySession, setClipCountsBySession] = useState<Record<string, number>>({});
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [showNewSessionForm, setShowNewSessionForm] = useState(false);
  const [showProjectLibrary, setShowProjectLibrary] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState('');

  // Aktives Projekt editierbar
  const [sessionTitleInput, setSessionTitleInput] = useState('');
  const [sessionTypeInput, setSessionTypeInput] = useState<'Spiel' | 'Training'>('Spiel');
  const [sessionDateInput, setSessionDateInput] = useState('');

  // Neues Spiel / Training anlegen
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [newSessionType, setNewSessionType] = useState<'Spiel' | 'Training'>('Spiel');
 const [newSessionDate, setNewSessionDate] = useState('2026-01-01');

  useEffect(() => {
    setNewSessionDate(new Date().toISOString().split('T')[0]);
  }, []);

  const [clips, setClips] = useState<VideoClip[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);

  // Video-Quelle & Cloud-Upload
  const [videoSrc, setVideoSrc] = useState<string>('');
  const [videoFileName, setVideoFileName] = useState<string>('');
  const [expectedVideoFileName, setExpectedVideoFileName] = useState<string>('');
  const [cloudUploading, setCloudUploading] = useState(false);

  // Teamfarben & Angriffsrichtung
  const [ownTeamColor, setOwnTeamColor] = useState('Weiß');
  const [opponentTeamColor, setOpponentTeamColor] = useState('Blau');
  const [attackDirection, setAttackDirection] = useState<'auto' | 'link' | 'recht'>('auto');

  // Filter & aufgeklappte Szenen
  const [eventFilter, setEventFilter] = useState('ALLE');
  const [expandedClipIds, setExpandedClipIds] = useState<Record<string, boolean>>({});

  // Marker-Formular
  const [selectedEventType, setSelectedEventType] = useState('Torschuss');
  const [title, setTitle] = useState('');
  const [tagType, setTagType] = useState<'Gut' | 'Schlecht' | 'Taktik'>('Taktik');
  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [comment, setComment] = useState('');

  // Analyse & Scanner-Status
  const [aiFocus, setAiFocus] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [aiStatusText, setAiStatusText] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [telestratorHint, setTelestratorHint] = useState('');
  const stopScanRef = useRef(false);

  // Telestrator
  const [drawMode, setDrawMode] = useState(false);
  const [drawColor, setDrawColor] = useState('#38bdf8');
  const [isDrawing, setIsDrawing] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  async function refreshClipCounts() {
    const { data } = await supabase.from('video_clips').select('session_id');
    if (data) {
      const counts: Record<string, number> = {};
      for (const row of data) {
        if (row.session_id) {
          counts[row.session_id] = (counts[row.session_id] || 0) + 1;
        }
      }
      setClipCountsBySession(counts);
    }
  }

  async function loadSessionsAndPlayers() {
    const [{ data: sessionData, error: sessErr }, { data: playersData }] = await Promise.all([
      supabase
        .from('video_sessions')
        .select('*')
        .order('session_date', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase.from('players').select('id, first_name, last_name').order('last_name'),
    ]);

    if (sessErr) {
      setErrorBanner('Fehler beim Laden der Spiele/Trainings: ' + sessErr.message);
    }

    if (playersData) setPlayers(playersData);
    await refreshClipCounts();

    if (sessionData && sessionData.length > 0) {
      setSessions(sessionData);
      if (!activeSessionId) {
        selectSession(sessionData[0]);
      }
    } else {
      const { data: created } = await supabase
        .from('video_sessions')
        .insert([
          {
            title: 'Meisterschaftsspiel #1',
            session_type: 'Spiel',
            own_team_color: 'Weiß',
            opponent_team_color: 'Blau',
            attack_direction: 'auto',
          },
        ])
        .select()
        .single();

      if (created) {
        setSessions([created]);
        selectSession(created);
      }
    }
  }

  function selectSession(session: VideoSession) {
    setActiveSessionId(session.id);
    setSessionTitleInput(session.title);
    setSessionTypeInput(session.session_type || 'Spiel');
    setSessionDateInput(session.session_date || new Date().toISOString().split('T')[0]);
    setOwnTeamColor(session.own_team_color || 'Weiß');
    setOpponentTeamColor(session.opponent_team_color || 'Blau');
    setAttackDirection(session.attack_direction || 'auto');
    setExpectedVideoFileName(session.video_file_name || '');
    setVideoSrc('');
    setVideoFileName('');
    setEventFilter('ALLE');
    setExpandedClipIds({});
    setTelestratorHint('');
    setErrorBanner('');
    setSaveSuccessMessage('');
    clearCanvas();
  }

  async function loadClipsForSession(sessionId: string) {
    if (!sessionId) return;
    const { data, error } = await supabase
      .from('video_clips')
      .select('*')
      .eq('session_id', sessionId)
      .order('start_time', { ascending: true });

    if (error) {
      setErrorBanner('Fehler beim Laden der Szenen: ' + error.message);
    } else if (data) {
      setClips(data);
    }
    await refreshClipCounts();
  }

  useEffect(() => {
    loadSessionsAndPlayers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (activeSessionId) {
      loadClipsForSession(activeSessionId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSessionId]);

  async function saveCurrentProject() {
    if (!activeSessionId) return;
    setErrorBanner('');

    const updatedPayload = {
      title: sessionTitleInput.trim() || 'Unbenanntes Projekt',
      session_type: sessionTypeInput,
      session_date: sessionDateInput,
      own_team_color: ownTeamColor,
      opponent_team_color: opponentTeamColor,
      attack_direction: attackDirection,
      video_file_name: videoFileName || expectedVideoFileName || null,
    };

    const { data, error } = await supabase
      .from('video_sessions')
      .update(updatedPayload)
      .eq('id', activeSessionId)
      .select()
      .single();

    if (error) {
      setErrorBanner('Projekt konnte nicht gespeichert werden: ' + error.message);
      return;
    }

    if (data) {
      setSessions((prev) => prev.map((s) => (s.id === activeSessionId ? data : s)));
      if (videoFileName) setExpectedVideoFileName(videoFileName);
      setSaveSuccessMessage('Projekt & alle Spieldaten wurden gespeichert.');
      setTimeout(() => setSaveSuccessMessage(''), 4000);
    }
  }

  async function createNewSession(e: React.FormEvent) {
    e.preventDefault();
    if (!newSessionTitle.trim()) return;

    const { data, error } = await supabase
      .from('video_sessions')
      .insert([
        {
          title: newSessionTitle.trim(),
          session_type: newSessionType,
          session_date: newSessionDate,
          own_team_color: ownTeamColor,
          opponent_team_color: opponentTeamColor,
          attack_direction: attackDirection,
        },
      ])
      .select()
      .single();

    if (error) {
      setErrorBanner('Konnte Spiel/Training nicht anlegen: ' + error.message);
      return;
    }

    if (data) {
      setSessions((prev) => [data, ...prev]);
      selectSession(data);
      setNewSessionTitle('');
      setShowNewSessionForm(false);
    }
  }

  async function deleteSessionById(id: string) {
    const target = sessions.find((s) => s.id === id);
    if (!confirm(`Möchtest du "${target?.title}" inklusive aller Szenen löschen?`)) {
      return;
    }

    await supabase.from('video_sessions').delete().eq('id', id);
    const remaining = sessions.filter((s) => s.id !== id);
    setSessions(remaining);
    if (remaining.length > 0) {
      if (id === activeSessionId) selectSession(remaining[0]);
    } else {
      setActiveSessionId('');
      setClips([]);
      loadSessionsAndPlayers();
    }
    await refreshClipCounts();
  }

  function toggleClipDetails(id: string) {
    setExpandedClipIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function handleLocalFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      const objectUrl = URL.createObjectURL(file);
      setVideoSrc(objectUrl);
      setVideoFileName(file.name);
      setExpectedVideoFileName(file.name);
      setErrorBanner('');
      setTelestratorHint('');
      clearCanvas();

      if (activeSessionId) {
        await supabase
          .from('video_sessions')
          .update({ video_file_name: file.name })
          .eq('id', activeSessionId);
      }
    }
  }

  async function handleCloudBackgroundUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !activeSessionId) return;

    setErrorBanner('');
    setCloudUploading(true);
    setAiStatusText(`Übertrage "${file.name}" in die Cloud...`);

    try {
      const initRes = await fetch('/api/gemini-file/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || 'video/mp4',
          fileSize: file.size,
        }),
      });
      const initData = await initRes.json();
      if (!initRes.ok) throw new Error(initData.error || 'Upload-Start fehlgeschlagen');

      const uploadRes = await fetch(initData.uploadUrl, {
        method: 'POST',
        headers: {
          'Content-Length': String(file.size),
          'X-Goog-Upload-Offset': '0',
          'X-Goog-Upload-Command': 'upload, finalize',
        },
        body: file,
      });

      const uploadResult = await uploadRes.json();
      const fileUri = uploadResult.file?.uri;
      if (!fileUri) throw new Error('Keine File-URI erhalten.');

      await supabase
        .from('video_sessions')
        .update({
          gemini_file_uri: fileUri,
          video_file_name: file.name,
          analysis_status: 'processing',
        })
        .eq('id', activeSessionId);

      setVideoSrc(URL.createObjectURL(file));
      setVideoFileName(file.name);
      setExpectedVideoFileName(file.name);

      fetch('/api/gemini-file/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: activeSessionId,
          fileUri,
          fileName: file.name,
          ownTeamColor,
          opponentTeamColor,
          attackDirection,
          focusPrompt: aiFocus,
        }),
      }).then(() => {
        loadClipsForSession(activeSessionId);
      });

      setSaveSuccessMessage(
        'Upload abgeschlossen. Die Auswertung läuft im Hintergrund auf dem Server – du kannst den Browser schließen.'
      );
    } catch (err: unknown) {
      setErrorBanner('Cloud-Upload Fehler: ' + (err instanceof Error ? err.message : 'Unbekannt'));
    } finally {
      setCloudUploading(false);
      setAiStatusText('');
    }
  }

  function grabSingleFrame(width = 800, quality = 0.75): string | null {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return null;

    try {
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = width;
      tempCanvas.height = Math.round((video.videoHeight / video.videoWidth) * width);
      const ctx = tempCanvas.getContext('2d');
      if (!ctx) return null;

      ctx.drawImage(video, 0, 0, tempCanvas.width, tempCanvas.height);
      return tempCanvas.toDataURL('image/jpeg', quality);
    } catch {
      return null;
    }
  }

  function computeFrameDifference(imgA: ImageData, imgB: ImageData): number {
    let diff = 0;
    const len = imgA.data.length;
    for (let i = 0; i < len; i += 16) {
      diff +=
        Math.abs(imgA.data[i] - imgB.data[i]) +
        Math.abs(imgA.data[i + 1] - imgB.data[i + 1]) +
        Math.abs(imgA.data[i + 2] - imgB.data[i + 2]);
    }
    return diff / (len / 16);
  }

  function grabSmallImageData(): ImageData | null {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return null;
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 90;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, 160, 90);
    return ctx.getImageData(0, 0, 160, 90);
  }

  async function seekVideoTo(targetSec: number) {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = targetSec;
    await new Promise<void>((resolve) => {
      const onSeeked = () => {
        video.removeEventListener('seeked', onSeeked);
        resolve();
      };
      video.addEventListener('seeked', onSeeked);
    });
  }

  async function captureSequenceFrames(startSec: number, frameCount = 4): Promise<string[]> {
    const video = videoRef.current;
    if (!video || !video.duration) return [];

    const frames: string[] = [];
    const maxDuration = Math.floor(video.duration);

    for (let offset = 0; offset < frameCount; offset++) {
      const target = Math.min(maxDuration, startSec + offset);
      await seekVideoTo(target);
      const frame = grabSingleFrame();
      if (frame) frames.push(frame);
    }

    return frames;
  }

  function attachMetricsToComment(cleanComment: string, result: Record<string, unknown>) {
    const metricsPayload = {
      possession: result.possession_team || 'Neutral',
      homePasses: Number(result.home_passes || 0),
      oppPasses: Number(result.opp_passes || 0),
      homeRecovery: result.home_recovery_seconds ? Number(result.home_recovery_seconds) : null,
      oppRecovery: result.opp_recovery_seconds ? Number(result.opp_recovery_seconds) : null,
    };
    return `${cleanComment}\n${METRIC_MARKER_PREFIX}${JSON.stringify(metricsPayload)}-->`;
  }

  function parseCleanComment(rawComment: string): string {
    return rawComment.replace(/\n?<!--METRICS:[\s\S]*?-->/g, '').trim();
  }

  async function analyzeCurrentScene() {
    setErrorBanner('');
    const video = videoRef.current;

    if (!videoSrc || !video) {
      setErrorBanner('Bitte lade zuerst oben rechts ein MP4-Video.');
      return;
    }

    video.pause();
    const startSec = Math.floor(video.currentTime);
    setAiLoading(true);
    setAiStatusText('Erfasse 4-Sekunden-Sequenz...');

    try {
      const frames = await captureSequenceFrames(startSec, 4);
      await seekVideoTo(startSec);

      if (frames.length === 0) {
        throw new Error('Videobilder konnten nicht gelesen werden. Starte das Video kurz für 1 Sekunde.');
      }

      setAiStatusText('Analysiere Ballbesitz, Pässe & Spielsituation...');

      const res = await fetch('/api/analyze-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          framesBase64: frames,
          timestampSeconds: startSec,
          focusPrompt: aiFocus,
          ownTeamColor,
          opponentTeamColor,
          attackDirection,
        }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Analyse fehlgeschlagen');

      const eventLabel = result.event_type || 'Spielaufbau';
      const actorInfo = result.actor ? ` • ${result.actor}` : '';
      const formattedTitle = `[${eventLabel.toUpperCase()}] ${result.title || eventLabel}${actorInfo}`;
      const detectedTag = ['Gut', 'Schlecht', 'Taktik'].includes(result.tag_type)
        ? result.tag_type
        : 'Taktik';
      const rawTextComment = result.comment || '';
      const storedComment = attachMetricsToComment(rawTextComment, result);

      setSelectedEventType(eventLabel);
      setTitle(result.title || eventLabel);
      setTagType(detectedTag);
      setComment(rawTextComment);
      setTelestratorHint(result.telestrator_hint || '');

      const { error: dbErr } = await supabase.from('video_clips').insert([
        {
          session_id: activeSessionId || null,
          title: formattedTitle,
          video_url: videoFileName || 'Lokales Video',
          start_time: startSec,
          tag_type: detectedTag,
          player_id: selectedPlayerId || null,
          comment: storedComment,
        },
      ]);

      if (dbErr) {
        setErrorBanner('Speichern schlug fehl: ' + dbErr.message);
      } else {
        await loadClipsForSession(activeSessionId);
      }
    } catch (err: unknown) {
      setErrorBanner('Analyse-Fehler: ' + (err instanceof Error ? err.message : 'Unbekannter Fehler'));
    } finally {
      setAiLoading(false);
      setAiStatusText('');
    }
  }

  async function runFullMatchScanner(turboMode = false) {
    setErrorBanner('');
    const video = videoRef.current;

    if (!videoSrc || !video || !video.duration || isNaN(video.duration)) {
      setErrorBanner('Bitte lade zuerst oben rechts dein Spielvideo (.mp4) von deinem PC.');
      return;
    }

    video.pause();
    stopScanRef.current = false;
    setAiLoading(true);
    setScanProgress(2);

    const totalDuration = Math.floor(video.duration);

    try {
      const sampleStep = turboMode
        ? Math.max(12, Math.floor(totalDuration / 90))
        : Math.max(8, Math.floor(totalDuration / 180));
      const candidates: { sec: number; score: number }[] = [];
      let prevImg: ImageData | null = null;

      for (let sec = 5; sec < totalDuration - 5; sec += sampleStep) {
        if (stopScanRef.current) break;
        const pct = Math.round((sec / totalDuration) * 35);
        setScanProgress(pct);
        setAiStatusText(
          `${turboMode ? 'Halbzeit-Turbo' : 'Schritt 1/2'}: Scanne Minute ${Math.floor(sec / 60)}' (${formatTime(sec)})...`
        );

        await seekVideoTo(sec);
        const currentImg = grabSmallImageData();
        if (currentImg && prevImg) {
          const motionScore = computeFrameDifference(prevImg, currentImg);
          candidates.push({ sec, score: motionScore });
        } else if (currentImg) {
          candidates.push({ sec, score: 15 });
        }
        prevImg = currentImg;
      }

      if (stopScanRef.current) {
        setAiStatusText('Scan gestoppt.');
        return;
      }

      const maxAiCalls = turboMode
        ? Math.min(16, Math.max(4, candidates.length))
        : totalDuration > 1800
        ? 36
        : Math.min(20, Math.max(4, candidates.length));

      const topScenes = [...candidates]
        .sort((a, b) => b.score - a.score)
        .slice(0, maxAiCalls)
        .sort((a, b) => a.sec - b.sec);

      for (let i = 0; i < topScenes.length; i++) {
        if (stopScanRef.current) break;

        const targetSec = topScenes[i].sec;
        const progress = 35 + Math.round(((i + 1) / topScenes.length) * 65);
        setScanProgress(progress);
        setAiStatusText(
          `${turboMode ? 'Halbzeit-Turbo' : 'Auswertung'}: Szene ${i + 1}/${topScenes.length} (${formatTime(targetSec)})...`
        );

        const frames = await captureSequenceFrames(targetSec, turboMode ? 3 : 4);
        if (frames.length === 0) continue;

        const res = await fetch('/api/analyze-video', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            framesBase64: frames,
            timestampSeconds: targetSec,
            focusPrompt: aiFocus,
            ownTeamColor,
            opponentTeamColor,
            attackDirection,
          }),
        });

        const result = await res.json();
        if (!res.ok) {
          if (res.status === 429 || res.status === 503) {
            await new Promise((r) => setTimeout(r, 2500));
            continue;
          }
          throw new Error(result.error || 'Fehler bei der Auswertung');
        }

        if (result.event_type || result.title) {
          const eventLabel = result.event_type || 'Spielaufbau';
          const actorInfo = result.actor ? ` • ${result.actor}` : '';
          const formattedTitle = `[${eventLabel.toUpperCase()}] ${result.title || eventLabel}${actorInfo}`;
          const baseText = `${result.comment || ''}${
            result.telestrator_hint ? ` | Zeichen-Tipp: ${result.telestrator_hint}` : ''
          }`;
          const storedComment = attachMetricsToComment(baseText, result);

          await supabase.from('video_clips').insert([
            {
              session_id: activeSessionId || null,
              title: formattedTitle,
              video_url: videoFileName || 'Lokales Video',
              start_time: targetSec,
              tag_type: ['Gut', 'Schlecht', 'Taktik'].includes(result.tag_type)
                ? result.tag_type
                : 'Taktik',
              player_id: selectedPlayerId || null,
              comment: storedComment,
            },
          ]);

          await loadClipsForSession(activeSessionId);
        }

        await new Promise((r) => setTimeout(r, turboMode ? 550 : 1200));
      }

      setScanProgress(100);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Fehler beim Vollspiel-Scan');
    } finally {
      setAiLoading(false);
      setAiStatusText('');
      setScanProgress(0);
    }
  }

  async function saveClipMarker(e: React.FormEvent) {
    e.preventDefault();
    setErrorBanner('');
    const currentSeconds = videoRef.current ? Math.floor(videoRef.current.currentTime) : 0;
    const formattedTitle = `[${selectedEventType.toUpperCase()}] ${
      title.trim() || selectedEventType
    }`;

    const { error } = await supabase.from('video_clips').insert([
      {
        session_id: activeSessionId || null,
        title: formattedTitle,
        video_url: videoFileName || 'Lokales Video',
        start_time: currentSeconds,
        tag_type: tagType,
        player_id: selectedPlayerId || null,
        comment,
      },
    ]);

    if (!error) {
      setTitle('');
      setComment('');
      setTelestratorHint('');
      loadClipsForSession(activeSessionId);
    } else {
      setErrorBanner('Fehler beim Speichern: ' + error.message);
    }
  }

  async function deleteClip(id: string) {
    await supabase.from('video_clips').delete().eq('id', id);
    loadClipsForSession(activeSessionId);
  }

  function jumpToTime(seconds: number) {
    if (videoRef.current) {
      videoRef.current.currentTime = seconds;
      videoRef.current.play();
    }
  }

  function formatTime(sec: number) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function startDrawing(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!drawMode || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = canvasRef.current.width / rect.width;
    const scaleY = canvasRef.current.height / rect.height;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;

    ctx.strokeStyle = drawColor;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo((e.clientX - rect.left) * scaleX, (e.clientY - rect.top) * scaleY);
    setIsDrawing(true);
  }

  function draw(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!isDrawing || !drawMode || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = canvasRef.current.width / rect.width;
    const scaleY = canvasRef.current.height / rect.height;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;

    ctx.lineTo((e.clientX - rect.left) * scaleX, (e.clientY - rect.top) * scaleY);
    ctx.stroke();
  }

  function stopDrawing() {
    setIsDrawing(false);
  }

  function clearCanvas() {
    if (!canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  }

  const getPlayerName = (id: string | null) => {
    const p = players.find((pl) => pl.id === id);
    return p ? `${p.first_name} ${p.last_name}` : null;
  };

  const extractEventBadge = (clipTitle: string) => {
    const match = clipTitle.match(/^\[([^\]]+)\]/);
    return match ? match[1] : 'SZENE';
  };

  const stripEventBadge = (clipTitle: string) => {
    return clipTitle.replace(/^\[[^\]]+\]\s*/, '');
  };

  const countForCategory = (cat: string) => {
    if (cat === 'ALLE') return clips.length;
    return clips.filter((c) => c.title.toLowerCase().includes(cat.toLowerCase())).length;
  };

  const filteredClips = clips.filter((clip) => {
    if (eventFilter === 'ALLE') return true;
    return clip.title.toLowerCase().includes(eventFilter.toLowerCase());
  });

  const matchStats = (() => {
    const acc: MatchMetrics = {
      homePossessionSamples: 0,
      oppPossessionSamples: 0,
      homePasses: 0,
      oppPasses: 0,
      homeRecoveries: [],
      oppRecoveries: [],
    };

    let homeShots = 0;
    let oppShots = 0;
    let homeCorners = 0;
    let oppCorners = 0;
    let homeOffsides = 0;
    let oppOffsides = 0;
    let homeGoals = 0;
    let oppGoals = 0;

    for (const c of clips) {
      const lowerTitle = c.title.toLowerCase();
      const isOppActor = lowerTitle.includes('gegner');

      if (lowerTitle.includes('tor heim')) {
        homeGoals++;
        homeShots++;
      } else if (lowerTitle.includes('tor gegner')) {
        oppGoals++;
        oppShots++;
      } else if (lowerTitle.includes('torschuss')) {
        if (isOppActor) oppShots++;
        else homeShots++;
      } else if (lowerTitle.includes('eckball')) {
        if (isOppActor) oppCorners++;
        else homeCorners++;
      } else if (lowerTitle.includes('abseits')) {
        if (isOppActor) oppOffsides++;
        else homeOffsides++;
      }

      const match = c.comment?.match(/<!--METRICS:([\s\S]*?)-->/);
      if (match) {
        try {
          const parsed = JSON.parse(match[1]);
          if (parsed.possession === 'Heim') acc.homePossessionSamples++;
          else if (parsed.possession === 'Gegner') acc.oppPossessionSamples++;

          acc.homePasses += Number(parsed.homePasses || 0);
          acc.oppPasses += Number(parsed.oppPasses || 0);

          if (parsed.homeRecovery) acc.homeRecoveries.push(Number(parsed.homeRecovery));
          if (parsed.oppRecovery) acc.oppRecoveries.push(Number(parsed.oppRecovery));
        } catch {
          // Manuelle Clips ohne Metrik überspringen
        }
      } else {
        if (isOppActor) acc.oppPossessionSamples++;
        else acc.homePossessionSamples++;
      }
    }

    const totalPoss = acc.homePossessionSamples + acc.oppPossessionSamples;
    const homePossPct = totalPoss > 0 ? Math.round((acc.homePossessionSamples / totalPoss) * 100) : 50;
    const oppPossPct = totalPoss > 0 ? 100 - homePossPct : 50;

    const avgHomeRecovery =
      acc.homeRecoveries.length > 0
        ? (acc.homeRecoveries.reduce((a, b) => a + b, 0) / acc.homeRecoveries.length).toFixed(1)
        : '—';

    const avgOppRecovery =
      acc.oppRecoveries.length > 0
        ? (acc.oppRecoveries.reduce((a, b) => a + b, 0) / acc.oppRecoveries.length).toFixed(1)
        : '—';

    const homePressScore =
      acc.homeRecoveries.length > 0
        ? Math.max(20, Math.min(100, Math.round(100 - (Number(avgHomeRecovery) - 3) * 6)))
        : 50;
    const oppPressScore =
      acc.oppRecoveries.length > 0
        ? Math.max(20, Math.min(100, Math.round(100 - (Number(avgOppRecovery) - 3) * 6)))
        : 50;

    return {
      homeGoals,
      oppGoals,
      homePossPct,
      oppPossPct,
      homePasses: acc.homePasses,
      oppPasses: acc.oppPasses,
      homeShots,
      oppShots,
      homeCorners,
      oppCorners,
      homeOffsides,
      oppOffsides,
      avgHomeRecovery,
      avgOppRecovery,
      homePressScore,
      oppPressScore,
    };
  })();

  const radarAxes = [
    { label: 'Ballbesitz', home: matchStats.homePossPct, opp: matchStats.oppPossPct },
    {
      label: 'Pässe',
      home: Math.min(
        100,
        Math.round(
          (matchStats.homePasses / Math.max(1, matchStats.homePasses + matchStats.oppPasses)) * 100
        )
      ),
      opp: Math.min(
        100,
        Math.round(
          (matchStats.oppPasses / Math.max(1, matchStats.homePasses + matchStats.oppPasses)) * 100
        )
      ),
    },
    {
      label: 'Torschüsse',
      home: Math.min(100, matchStats.homeShots * 15),
      opp: Math.min(100, matchStats.oppShots * 15),
    },
    {
      label: 'Gegenpressing',
      home: matchStats.homePressScore,
      opp: matchStats.oppPressScore,
    },
    {
      label: 'Eckbälle',
      home: Math.min(100, matchStats.homeCorners * 20),
      opp: Math.min(100, matchStats.oppCorners * 20),
    },
    {
      label: 'Abseits-Linie',
      home: Math.min(100, matchStats.homeOffsides * 25),
      opp: Math.min(100, matchStats.oppOffsides * 25),
    },
  ];

  function buildRadarPolygon(values: number[], radius = 78, cx = 115, cy = 110) {
    return values
      .map((val, idx) => {
        const angle = (Math.PI * 2 * idx) / values.length - Math.PI / 2;
        const r = (Math.max(10, val) / 100) * radius;
        const x = cx + r * Math.cos(angle);
        const y = cy + r * Math.sin(angle);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }

  const activeSession = sessions.find((s) => s.id === activeSessionId);

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400">
                <Video className="w-5 h-5" />
              </span>
              Videoanalyse
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Spiel- & Trainingsauswertung, automatische Szenenerkennung und Leistungsvergleich.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowProjectLibrary(!showProjectLibrary)}
              className={`px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-2 border transition ${
                showProjectLibrary
                  ? 'bg-slate-800 text-white border-slate-600'
                  : 'bg-slate-900/90 hover:bg-slate-800/90 text-slate-300 border-slate-800'
              }`}
            >
              <FolderOpen className="w-4 h-4 text-slate-400" />
              Projekte ({sessions.length})
            </button>

            <button
              type="button"
              onClick={saveCurrentProject}
              className="bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-800 px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-2 transition"
            >
              <Save className="w-4 h-4 text-sky-400" />
              Speichern
            </button>

            <label className="bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-800 px-4 py-2 rounded-xl text-xs font-medium cursor-pointer flex items-center gap-2 transition">
              <CloudUpload className="w-4 h-4 text-sky-400" />
              <span>{cloudUploading ? 'Überträgt...' : 'Cloud-Upload'}</span>
              <input
                type="file"
                accept="video/*"
                disabled={cloudUploading}
                onChange={handleCloudBackgroundUpload}
                className="hidden"
              />
            </label>

            <label className="bg-sky-500 hover:bg-sky-400 text-slate-950 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-2 shadow-sm transition">
              <Upload className="w-4 h-4" />
              <span>{videoFileName ? videoFileName : 'Video laden (.mp4)'}</span>
              <input type="file" accept="video/*" onChange={handleLocalFile} className="hidden" />
            </label>
          </div>
        </header>

        {/* Speicher-Bestätigung */}
        {saveSuccessMessage && (
          <div className="bg-sky-500/10 border border-sky-500/30 text-sky-200 rounded-xl p-3.5 text-xs font-medium flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
            <span>{saveSuccessMessage}</span>
          </div>
        )}

        {/* Aufklappbare Projekt-Bibliothek */}
        {showProjectLibrary && (
          <section className="bg-slate-900/70 backdrop-blur-sm border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-sky-400" />
                Gespeicherte Spiele & Trainingseinheiten ({sessions.length})
              </h2>
              <button
                type="button"
                onClick={() => setShowNewSessionForm(true)}
                className="text-xs font-medium text-sky-400 hover:text-sky-300"
              >
                + Neues Projekt anlegen
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {sessions.map((sess) => {
                const isSelected = sess.id === activeSessionId;
                const count = clipCountsBySession[sess.id] || 0;

                return (
                  <div
                    key={sess.id}
                    onClick={() => {
                      selectSession(sess);
                      setShowProjectLibrary(false);
                    }}
                    className={`cursor-pointer rounded-xl p-4 border transition flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'bg-sky-500/10 border-sky-500/40'
                        : 'bg-slate-950/80 border-slate-800/90 hover:border-slate-700'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 uppercase tracking-wide">
                          {sess.session_type}
                        </span>
                        <span className="text-[11px] text-slate-500 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {sess.session_date}
                        </span>
                      </div>

                      <div className="font-semibold text-sm text-slate-100">{sess.title}</div>

                      <div className="text-[11px] text-slate-400">
                        Trikots: <span className="text-sky-400">{sess.own_team_color}</span> vs.{' '}
                        <span className="text-amber-400">{sess.opponent_team_color}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                      <span className="text-xs font-medium text-slate-300">
                        {count} Szenen
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSessionById(sess.id);
                        }}
                        className="text-slate-600 hover:text-rose-400 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Aktives Projekt & Schnellwechsel-Leiste */}
        <section className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-4 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <span className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                {sessionTypeInput === 'Training' ? (
                  <Dumbbell className="w-4 h-4 text-sky-400" />
                ) : (
                  <Trophy className="w-4 h-4 text-sky-400" />
                )}
                Projekt:
              </span>

              <select
                value={activeSessionId}
                onChange={(e) => {
                  const found = sessions.find((s) => s.id === e.target.value);
                  if (found) selectSession(found);
                }}
                className="bg-slate-950 border border-slate-800 text-slate-100 rounded-xl px-3 py-2 text-xs font-medium min-w-[230px] focus:outline-none focus:border-sky-500"
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.session_type}] {s.title} ({s.session_date})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowNewSessionForm(!showNewSessionForm)}
                className="bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition"
              >
                <FolderPlus className="w-3.5 h-3.5 text-sky-400" />
                + Neues Projekt
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={sessionTypeInput}
                onChange={(e) => setSessionTypeInput(e.target.value as 'Spiel' | 'Training')}
                className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-200"
              >
                <option value="Spiel">Spiel</option>
                <option value="Training">Training</option>
              </select>

              <input
                type="text"
                value={sessionTitleInput}
                onChange={(e) => setSessionTitleInput(e.target.value)}
                placeholder="Projektname..."
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-100 w-48 focus:outline-none focus:border-sky-500"
              />

              <input
                type="date"
                value={sessionDateInput}
                onChange={(e) => setSessionDateInput(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-300"
              />

              <button
                type="button"
                onClick={saveCurrentProject}
                className="bg-slate-800 hover:bg-slate-700 text-white font-medium px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition"
              >
                <Save className="w-3.5 h-3.5 text-sky-400" />
                Übernehmen
              </button>
            </div>
          </div>

          {showNewSessionForm && (
            <form
              onSubmit={createNewSession}
              className="bg-slate-950 border border-slate-800 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
            >
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Typ</label>
                <select
                  value={newSessionType}
                  onChange={(e) => setNewSessionType(e.target.value as 'Spiel' | 'Training')}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-medium"
                >
                  <option value="Spiel">Spiel</option>
                  <option value="Training">Trainingseinheit</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">
                  Bezeichnung
                </label>
                <input
                  type="text"
                  placeholder="z. B. U17 vs. TSV 1860"
                  value={newSessionTitle}
                  onChange={(e) => setNewSessionTitle(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-sky-500"
                  required
                />
              </div>

              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] text-slate-400 mb-1">Datum</label>
                  <input
                    type="date"
                    value={newSessionDate}
                    onChange={(e) => setNewSessionDate(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold rounded-xl px-4 py-2 text-xs transition self-end"
                >
                  Anlegen
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Hinweis-/Fehler-Anzeige */}
        {errorBanner && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl p-4 text-sm flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Hinweis:</div>
              <div className="text-xs mt-0.5">{errorBanner}</div>
            </div>
          </div>
        )}

        {/* Steuerzentrale */}
        <section className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-slate-200 font-semibold text-sm">
              <Sparkles className="w-4 h-4 text-sky-400" />
              <span>Szenen- & Spielauswertung</span>
            </div>
            {aiStatusText && (
              <div className="flex items-center gap-2 text-xs text-sky-300 bg-sky-500/10 border border-sky-500/20 px-3 py-1 rounded-full">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{aiStatusText}</span>
              </div>
            )}
          </div>

          {/* Fortschrittsbalken während des Scans */}
          {aiLoading && scanProgress > 0 && (
            <div className="space-y-1.5">
              <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
                <div
                  className="bg-sky-500 h-full transition-all duration-300"
                  style={{ width: `${scanProgress}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Auswertung läuft...</span>
                <span>{scanProgress}%</span>
              </div>
            </div>
          )}

          {/* Trikotfarben */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center gap-2">
                <Shirt className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="text-xs font-medium text-slate-300 shrink-0">Heimteam (Wir):</span>
                <input
                  type="text"
                  value={ownTeamColor}
                  onChange={(e) => setOwnTeamColor(e.target.value)}
                  placeholder="Farbe eingeben (z. B. Weiß)"
                  className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-100 w-full focus:outline-none focus:border-sky-500"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_COLORS.map((color) => (
                  <button
                    key={`own-${color}`}
                    type="button"
                    onClick={() => setOwnTeamColor(color)}
                    className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium transition ${
                      ownTeamColor === color
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                    }`}
                  >
                    {color}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center gap-2">
                <Shirt className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-xs font-medium text-slate-300 shrink-0">Gegner:</span>
                <input
                  type="text"
                  value={opponentTeamColor}
                  onChange={(e) => setOpponentTeamColor(e.target.value)}
                  placeholder="Farbe eingeben (z. B. Blau)"
                  className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-100 w-full focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_COLORS.map((color) => (
                  <button
                    key={`opp-${color}`}
                    type="button"
                    onClick={() => setOpponentTeamColor(color)}
                    className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium transition ${
                      opponentTeamColor === color
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                    }`}
                  >
                    {color}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Angriffsrichtung */}
          <div className="bg-slate-950/90 border border-slate-800 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-sky-400" />
              Angriffsrichtung Heimteam ({ownTeamColor}):
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'auto', label: 'Automatisch' },
                { id: 'link', label: '← Linkes Tor' },
                { id: 'recht', label: 'Rechtes Tor →' },
              ].map((dir) => (
                <button
                  key={dir.id}
                  type="button"
                  onClick={() => setAttackDirection(dir.id as 'auto' | 'link' | 'recht')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                    attackDirection === dir.id
                      ? 'bg-slate-800 text-white border border-slate-600'
                      : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                  }`}
                >
                  {dir.label}
                </button>
              ))}
            </div>
          </div>

          {/* Fokus-Prompt & Start-/Stopp-Buttons */}
          <div className="flex flex-col lg:flex-row gap-3">
            <input
              type="text"
              placeholder="Optionaler Fokus (z. B. 'Ballbesitz, Gegenpressing, Torschüsse & Standards')"
              value={aiFocus}
              onChange={(e) => setAiFocus(e.target.value)}
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
            />

            <button
              type="button"
              disabled={aiLoading}
              onClick={analyzeCurrentScene}
              className="bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 px-4 py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-400" />
              Szene (4 Sek.) auswerten
            </button>

            {!aiLoading ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => runFullMatchScanner(true)}
                  className="bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 px-3.5 py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition"
                  title="Analysiert eine 45-Minuten-Halbzeit in ca. 15 Sekunden"
                >
                  <Zap className="w-3.5 h-3.5" />
                  Halbzeit-Turbo (~15 Sek.)
                </button>

                <button
                  type="button"
                  onClick={() => runFullMatchScanner(false)}
                  className="bg-sky-500 hover:bg-sky-400 text-slate-950 px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition"
                >
                  <ScanSearch className="w-4 h-4" />
                  90-Min-Vollspiel-Analyse
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  stopScanRef.current = true;
                }}
                className="bg-rose-500 hover:bg-rose-600 text-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition"
              >
                <Square className="w-3.5 h-3.5" />
                Stoppen
              </button>
            )}
          </div>

          {telestratorHint && (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-300 flex items-center justify-between gap-3">
              <span>
                <strong className="text-sky-400">Zeichenempfehlung:</strong> {telestratorHint}
              </span>
              <button
                type="button"
                onClick={() => setDrawMode(true)}
                className="bg-slate-800 hover:bg-slate-700 text-sky-400 px-2.5 py-1 rounded-lg font-medium shrink-0"
              >
                Stift aktivieren
              </button>
            </div>
          )}
        </section>

        {/* SPIEL-RADAR */}
        <section className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-800/80 pb-4">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-sky-400" />
              <h2 className="text-base font-semibold text-white">
                Spiel-Radar: {ownTeamColor} (Heim) vs. {opponentTeamColor} (Gegner)
              </h2>
            </div>

            <div className="flex items-center gap-5 text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-sky-400">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
                Heim ({ownTeamColor}): {matchStats.homeGoals} Tore
              </span>
              <span className="flex items-center gap-1.5 text-amber-400">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                Gegner ({opponentTeamColor}): {matchStats.oppGoals} Tore
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 flex flex-col items-center justify-center">
              <svg viewBox="0 0 230 220" className="w-full max-w-[260px] h-auto">
                {[25, 50, 75, 100].map((lvl) => (
                  <polygon
                    key={lvl}
                    points={buildRadarPolygon([lvl, lvl, lvl, lvl, lvl, lvl])}
                    fill="none"
                    stroke="#1e293b"
                    strokeWidth="1"
                  />
                ))}

                {radarAxes.map((axis, idx) => {
                  const angle = (Math.PI * 2 * idx) / radarAxes.length - Math.PI / 2;
                  const x2 = 115 + 78 * Math.cos(angle);
                  const y2 = 110 + 78 * Math.sin(angle);
                  const lx = 115 + 96 * Math.cos(angle);
                  const ly = 110 + 96 * Math.sin(angle);
                  return (
                    <g key={axis.label}>
                      <line x1="115" y1="110" x2={x2} y2={y2} stroke="#1e293b" strokeWidth="1" />
                      <text
                        x={lx}
                        y={ly}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill="#94a3b8"
                        fontSize="8.5"
                        fontWeight="500"
                      >
                        {axis.label}
                      </text>
                    </g>
                  );
                })}

                {/* Gegner-Fläche (Amber) */}
                <polygon
                  points={buildRadarPolygon(radarAxes.map((a) => a.opp))}
                  fill="rgba(245, 158, 11, 0.18)"
                  stroke="#f59e0b"
                  strokeWidth="2"
                />

                {/* Heim-Fläche (Sky Blue) */}
                <polygon
                  points={buildRadarPolygon(radarAxes.map((a) => a.home))}
                  fill="rgba(56, 189, 248, 0.24)"
                  stroke="#38bdf8"
                  strokeWidth="2"
                />
              </svg>
              <div className="text-[11px] text-slate-400 mt-1">
                Leistungsprofil ({clips.length} ausgewertete Szenen)
              </div>
            </div>

            <div className="lg:col-span-2 space-y-3.5">
              {[
                {
                  label: 'Ballbesitz (%)',
                  homeVal: `${matchStats.homePossPct}%`,
                  oppVal: `${matchStats.oppPossPct}%`,
                  homeNum: matchStats.homePossPct,
                  oppNum: matchStats.oppPossPct,
                },
                {
                  label: 'Gespielte Pässe (erkannte Szenen)',
                  homeVal: String(matchStats.homePasses),
                  oppVal: String(matchStats.oppPasses),
                  homeNum: matchStats.homePasses,
                  oppNum: matchStats.oppPasses,
                },
                {
                  label: 'Ø Zeit bis Wiederballeroberung (Sek.)',
                  homeVal: matchStats.avgHomeRecovery === '—' ? '—' : `${matchStats.avgHomeRecovery}s`,
                  oppVal: matchStats.avgOppRecovery === '—' ? '—' : `${matchStats.avgOppRecovery}s`,
                  homeNum: matchStats.homePressScore,
                  oppNum: matchStats.oppPressScore,
                },
                {
                  label: 'Torschüsse',
                  homeVal: String(matchStats.homeShots),
                  oppVal: String(matchStats.oppShots),
                  homeNum: matchStats.homeShots,
                  oppNum: matchStats.oppShots,
                },
                {
                  label: 'Eckbälle',
                  homeVal: String(matchStats.homeCorners),
                  oppVal: String(matchStats.oppCorners),
                  homeNum: matchStats.homeCorners,
                  oppNum: matchStats.oppCorners,
                },
                {
                  label: 'Abseits',
                  homeVal: String(matchStats.homeOffsides),
                  oppVal: String(matchStats.oppOffsides),
                  homeNum: matchStats.homeOffsides,
                  oppNum: matchStats.oppOffsides,
                },
              ].map((row) => {
                const total = row.homeNum + row.oppNum;
                const homeWidth = total > 0 ? Math.round((row.homeNum / total) * 100) : 50;
                const oppWidth = 100 - homeWidth;

                return (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-sky-400">{row.homeVal}</span>
                      <span className="text-slate-300 font-medium">{row.label}</span>
                      <span className="text-amber-400">{row.oppVal}</span>
                    </div>
                    <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden flex border border-slate-800/80">
                      <div
                        className="bg-sky-400 h-full transition-all duration-500"
                        style={{ width: `${homeWidth}%` }}
                      />
                      <div
                        className="bg-amber-400 h-full transition-all duration-500"
                        style={{ width: `${oppWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Hauptbereich: Player + Event-Log */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            {/* Zeichen-Toolbar */}
            <div className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDrawMode(!drawMode)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
                    drawMode
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {drawMode ? 'Zeichenmodus aktiv' : 'Taktik-Stift'}
                </button>

                {drawMode && (
                  <div className="flex items-center gap-1.5 pl-2 border-l border-slate-700">
                    {[
                      { label: 'Blau', hex: '#38bdf8' },
                      { label: 'Amber', hex: '#f59e0b' },
                      { label: 'Rot', hex: '#f43f5e' },
                      { label: 'Weiß', hex: '#f8fafc' },
                    ].map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setDrawColor(c.hex)}
                        style={{ backgroundColor: c.hex }}
                        className={`w-5 h-5 rounded-full border-2 ${
                          drawColor === c.hex ? 'border-white scale-110' : 'border-transparent'
                        }`}
                        title={c.label}
                      />
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={clearCanvas}
                className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1 px-2 py-1"
              >
                <Eraser className="w-3.5 h-3.5" />
                Zeichnung löschen
              </button>
            </div>

            {/* Video + Canvas Overlay */}
            <div className="relative bg-black rounded-2xl overflow-hidden border border-slate-800 aspect-video flex items-center justify-center shadow-lg">
              {!videoSrc ? (
                <div className="text-center p-6 space-y-2.5 max-w-md">
                  <Video className="w-10 h-10 text-slate-600 mx-auto" />
                  <p className="text-sm text-slate-200 font-semibold">
                    {activeSession?.title}
                  </p>
                  {expectedVideoFileName ? (
                    <p className="text-xs text-slate-300 bg-slate-900 border border-slate-800 rounded-xl p-3">
                      Zuletzt verwendete Datei: <strong>{expectedVideoFileName}</strong>. Wähle sie oben rechts über „Video laden (.mp4)“ aus.
                    </p>
                  ) : (
                    <p className="text-xs text-slate-400">
                      Klicke oben rechts auf <strong>„Cloud-Upload“</strong> oder <strong>„Video laden (.mp4)“</strong>.
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    src={videoSrc}
                    controls={!drawMode}
                    className="w-full h-full object-contain"
                  />
                  <canvas
                    ref={canvasRef}
                    width={1280}
                    height={720}
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    className={`absolute inset-0 w-full h-full ${
                      drawMode ? 'cursor-crosshair pointer-events-auto' : 'pointer-events-none'
                    }`}
                  />
                </>
              )}
            </div>

            {/* Manueller Event-Tagging-Block */}
            <form
              onSubmit={saveClipMarker}
              className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 space-y-4"
            >
              <h3 className="text-sm font-semibold text-slate-200">
                Manuelles Event hinzufügen
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <select
                  value={selectedEventType}
                  onChange={(e) => setSelectedEventType(e.target.value)}
                  className="bg-slate-950 border border-slate-800 text-sky-400 rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  {EVENT_CATEGORIES.filter((c) => c !== 'ALLE').map((ev) => (
                    <option key={ev} value={ev}>
                      {ev}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  placeholder="Kurztitel (optional)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-sky-500"
                />

                <select
                  value={tagType}
                  onChange={(e) => setTagType(e.target.value as 'Gut' | 'Schlecht' | 'Taktik')}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-medium"
                >
                  <option value="Gut">Gut gelöst</option>
                  <option value="Schlecht">Fehler / Gegentor</option>
                  <option value="Taktik">Taktik-Hinweis</option>
                </select>

                <select
                  value={selectedPlayerId}
                  onChange={(e) => setSelectedPlayerId(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs"
                >
                  <option value="">Team-Aktion</option>
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.first_name} {p.last_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col md:flex-row gap-3">
                <input
                  type="text"
                  placeholder="Notiz zur Szene..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-sky-500"
                />
                <button
                  type="submit"
                  className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold rounded-xl px-5 py-2 text-xs transition shrink-0"
                >
                  + Speichern
                </button>
              </div>
            </form>
          </div>

          {/* Rechte Spalte: Event-Übersicht & Kompakte Aufklapp-Szenen */}
          <div className="bg-slate-900/60 border border-slate-800/90 rounded-2xl p-5 flex flex-col h-full space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-sm text-white truncate pr-2">
                  {activeSession?.title || 'Spielszenen'}
                </h2>
                <span className="text-xs text-slate-400 shrink-0">{filteredClips.length} Clips</span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {EVENT_CATEGORIES.map((ev) => {
                  const count = countForCategory(ev);
                  const isGoalHome = ev === 'Tor Heim';
                  const isGoalOpp = ev === 'Tor Gegner';

                  return (
                    <button
                      key={ev}
                      type="button"
                      onClick={() => setEventFilter(ev)}
                      className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium border transition ${
                        eventFilter === ev
                          ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                          : isGoalHome
                          ? 'bg-sky-950/30 text-sky-300 border-sky-500/20 hover:bg-sky-950/50'
                          : isGoalOpp
                          ? 'bg-amber-950/30 text-amber-300 border-amber-500/20 hover:bg-amber-950/50'
                          : 'bg-slate-950/80 text-slate-300 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <span className="truncate">{ev}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                          eventFilter === ev
                            ? 'bg-slate-950/20 text-slate-950 font-bold'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-800/80 pt-3 flex-1">
              {filteredClips.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Keine Szenen für „{eventFilter}“ vorhanden.
                </p>
              ) : (
                <div className="space-y-2 overflow-y-auto max-h-[580px] pr-1">
                  {filteredClips.map((clip) => {
                    const isExpanded = !!expandedClipIds[clip.id];
                    const eventBadge = extractEventBadge(clip.title);
                    const cleanTitle = stripEventBadge(clip.title);
                    const cleanText = parseCleanComment(clip.comment || '');
                    const playerName = getPlayerName(clip.player_id);

                    return (
                      <div
                        key={clip.id}
                        className="bg-slate-950/90 border border-slate-800 rounded-xl overflow-hidden hover:border-slate-700 transition"
                      >
                        <div className="p-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              onClick={() => jumpToTime(clip.start_time)}
                              className="inline-flex items-center gap-1 bg-sky-500/10 text-sky-400 hover:bg-sky-500/20 border border-sky-500/20 px-2 py-1 rounded-lg text-[11px] font-semibold shrink-0"
                              title="Szene abspielen"
                            >
                              <Play className="w-3 h-3" />
                              {formatTime(clip.start_time)}
                            </button>

                            <button
                              type="button"
                              onClick={() => toggleClipDetails(clip.id)}
                              className="flex items-center gap-1.5 text-left min-w-0 flex-1 group"
                            >
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-md uppercase shrink-0 ${
                                  eventBadge.includes('TOR HEIM')
                                    ? 'bg-sky-500 text-slate-950'
                                    : eventBadge.includes('TOR GEGNER')
                                    ? 'bg-amber-500 text-slate-950'
                                    : 'bg-slate-800 text-slate-200'
                                }`}
                              >
                                {eventBadge}
                              </span>
                              <span className="text-xs text-slate-400 truncate group-hover:text-slate-200">
                                {cleanTitle}
                              </span>
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`p-1 rounded ${
                                clip.tag_type === 'Gut'
                                  ? 'text-sky-400'
                                  : clip.tag_type === 'Schlecht'
                                  ? 'text-rose-400'
                                  : 'text-slate-400'
                              }`}
                              title={clip.tag_type}
                            >
                              {clip.tag_type === 'Gut' && <ThumbsUp className="w-3.5 h-3.5" />}
                              {clip.tag_type === 'Schlecht' && <ThumbsDown className="w-3.5 h-3.5" />}
                              {clip.tag_type === 'Taktik' && <Lightbulb className="w-3.5 h-3.5" />}
                            </span>

                            <button
                              type="button"
                              onClick={() => toggleClipDetails(clip.id)}
                              className="text-slate-400 hover:text-slate-200 p-0.5"
                              title="Details ein-/ausklappen"
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => deleteClip(clip.id)}
                              className="text-slate-600 hover:text-rose-400 p-0.5"
                              title="Löschen"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="px-3 pb-3 pt-2 border-t border-slate-800/80 bg-slate-900/50 space-y-1.5">
                            <div className="text-xs font-semibold text-slate-200">{cleanTitle}</div>
                            {playerName && (
                              <div className="text-[11px] text-sky-400 font-medium">
                                Spieler: {playerName}
                              </div>
                            )}
                            {cleanText ? (
                              <p className="text-xs text-slate-300 leading-relaxed">{cleanText}</p>
                            ) : (
                              <p className="text-xs text-slate-500 italic">Kein Kommentar hinterlegt.</p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}