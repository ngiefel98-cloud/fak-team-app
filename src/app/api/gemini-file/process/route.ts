import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];
const METRIC_MARKER_PREFIX = '<!--METRICS:';

export async function POST(req: Request) {
  const {
    sessionId,
    fileUri,
    fileName,
    ownTeamColor,
    opponentTeamColor,
    attackDirection,
    focusPrompt,
  } = await req.json();

  const apiKey = process.env.GEMINI_API_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!apiKey || !supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json({ error: 'API- oder Supabase-Keys fehlen.' }, { status: 500 });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);

  try {
    // 1. Auf Google-Videoverarbeitung (state === 'ACTIVE') warten
    const fileId = fileUri.split('/files/')[1];
    let isActive = false;

    for (let attempt = 0; attempt < 60; attempt++) {
      const checkRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/files/${fileId}?key=${apiKey}`
      );
      const fileInfo = await checkRes.json();

      if (fileInfo.state === 'ACTIVE') {
        isActive = true;
        break;
      }
      if (fileInfo.state === 'FAILED') {
        throw new Error('Google konnte die Videodatei nicht verarbeiten.');
      }

      await new Promise((r) => setTimeout(r, 4000));
    }

    if (!isActive) {
      throw new Error('Zeitüberschreitung bei der Videoverarbeitung.');
    }

    const own = ownTeamColor || 'Weiß';
    const opp = opponentTeamColor || 'Blau';

    const directionRule =
      attackDirection && attackDirection !== 'auto'
        ? `- ANGRIFFSRICHTUNG: Unser Heimteam (${own}) spielt auf das **${attackDirection.toUpperCase()}E TOR**!`
        : `- ANGRIFFSRICHTUNG: Bestimme die Angriffsrichtung anhand der Torhüter und Spielrichtung.`;

    const prompt = `Du bist ein DFB-A-Lizenz-Videoanalyst in einem Nachwuchsleistungszentrum (NLZ).
Analysiere dieses komplette Fußball-Video durchgehend von Anfang bis Ende!

TEAM-ZUORDNUNG:
- HEIMTEAM / UNSER TEAM: Trikotfarbe "${own}"
- GEGNER: Trikotfarbe "${opp}"
${directionRule}
${focusPrompt ? `- TRAINER-FOKUS: ${focusPrompt}` : ''}

REGELN FÜR DIE EVENT-ERKENNUNG:
- "Anstoß": NUR wenn Spiel komplett ruht, Ball exakt auf dem Mittelpunkt liegt und alle Spieler in ihrer eigenen Hälfte stehen!
- "Eckball": Ball an der Eckfahne (führt ${own} aus -> Offensiv-Aktion für uns!).
- "Abstoß": Ball ruht im Fünfmeterraum.
- "Einwurf" / "Freistoß" / "Elfmeter" / "Abseits": Ruhender Ball nach Unterbrechung.
- "Tor Heim" / "Tor Gegner" / "Torschuss": Torerfolg oder Torabschluss.
- "Spielaufbau" / "Pressing" / "Umschalten": Relevante Spielphasen im laufenden Spiel.

Gib eine Liste aller wichtigen Spielereignisse (mindestens 8, maximal 40 Ereignisse über die gesamte Videolänge verteilt) sowie eine Gesamtauswertung zurück.

Antworte AUSSCHLIESSLICH als valides JSON-Objekt ohne Markdown:
{
  "events": [
    {
      "timestamp_seconds": 42,
      "event_type": "Tor Heim" | "Tor Gegner" | "Torschuss" | "Eckball" | "Abstoß" | "Anstoß" | "Einwurf" | "Freistoß" | "Elfmeter" | "Abseits" | "Spielaufbau" | "Pressing" | "Umschalten",
      "actor": "Heim (${own})" oder "Gegner (${opp})",
      "possession_team": "Heim" | "Gegner" | "Neutral",
      "home_passes": 3,
      "opp_passes": 0,
      "home_recovery_seconds": null,
      "opp_recovery_seconds": null,
      "title": "Ultrakurzer Titel (max. 5 Wörter)",
      "tag_type": "Gut" | "Schlecht" | "Taktik",
      "comment": "Taktische Analyse aus Sicht von ${own} in 2 Sätzen.",
      "telestrator_hint": "Konkreter Zeichen-Tipp"
    }
  ]
}`;

    const requestBody = JSON.stringify({
      contents: [
        {
          parts: [
            {
              file_data: {
                mime_type: 'video/mp4',
                file_uri: fileUri,
              },
            },
            { text: prompt },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.15,
        responseMimeType: 'application/json',
      },
    });

    let parsedResult: { events?: Array<Record<string, unknown>> } | null = null;
    let lastError = 'KI-Analyse fehlgeschlagen.';

    for (const model of MODELS) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: requestBody,
        }
      );

      const data = await response.json();
      if (response.ok) {
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        parsedResult = JSON.parse(rawText);
        break;
      }
      lastError = data.error?.message || `Fehler bei ${model}`;
    }

    if (!parsedResult || !Array.isArray(parsedResult.events)) {
      throw new Error(lastError);
    }

    // Alle erkannten Events in Supabase speichern
    const rowsToInsert = parsedResult.events.map((ev) => {
      const eventLabel = String(ev.event_type || 'Spielaufbau');
      const actorInfo = ev.actor ? ` • ${ev.actor}` : '';
      const formattedTitle = `[${eventLabel.toUpperCase()}] ${ev.title || eventLabel}${actorInfo}`;
      const baseText = `${ev.comment || ''}${
        ev.telestrator_hint ? ` | Zeichen-Tipp: ${ev.telestrator_hint}` : ''
      }`;
      const metricsPayload = {
        possession: ev.possession_team || 'Neutral',
        homePasses: Number(ev.home_passes || 0),
        oppPasses: Number(ev.opp_passes || 0),
        homeRecovery: ev.home_recovery_seconds ? Number(ev.home_recovery_seconds) : null,
        oppRecovery: ev.opp_recovery_seconds ? Number(ev.opp_recovery_seconds) : null,
      };
      const storedComment = `${baseText}\n${METRIC_MARKER_PREFIX}${JSON.stringify(metricsPayload)}-->`;

      return {
        session_id: sessionId,
        title: formattedTitle,
        video_url: fileName || 'Gemini Cloud Video',
        start_time: Math.max(0, Math.floor(Number(ev.timestamp_seconds || 0))),
        tag_type: ['Gut', 'Schlecht', 'Taktik'].includes(String(ev.tag_type))
          ? String(ev.tag_type)
          : 'Taktik',
        comment: storedComment,
      };
    });

    if (rowsToInsert.length > 0) {
      await supabase.from('video_clips').insert(rowsToInsert);
    }

    await supabase
      .from('video_sessions')
      .update({ analysis_status: 'completed' })
      .eq('id', sessionId);

    return NextResponse.json({ success: true, count: rowsToInsert.length });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unbekannter Fehler';
    await supabase
      .from('video_sessions')
      .update({ analysis_status: 'error' })
      .eq('id', sessionId);

    return NextResponse.json({ error: message }, { status: 500 });
  }
}