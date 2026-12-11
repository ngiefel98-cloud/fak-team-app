import { NextResponse } from 'next/server';

const MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
];

export async function POST(req: Request) {
  try {
    const {
      framesBase64,
      imageBase64,
      timestampSeconds,
      focusPrompt,
      ownTeamColor,
      opponentTeamColor,
      attackDirection,
    } = await req.json();

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY fehlt in der .env.local Datei.' },
        { status: 500 }
      );
    }

    const rawFrames: string[] =
      Array.isArray(framesBase64) && framesBase64.length > 0
        ? framesBase64
        : imageBase64
        ? [imageBase64]
        : [];

    if (rawFrames.length === 0) {
      return NextResponse.json({ error: 'Keine Videobilder übermittelt.' }, { status: 400 });
    }

    const imageParts = rawFrames.map((frame) => ({
      inline_data: {
        mime_type: 'image/jpeg',
        data: frame.replace(/^data:image\/\w+;base64,/, ''),
      },
    }));

    const own = ownTeamColor || 'Weiß';
    const opp = opponentTeamColor || 'Blau';

    const directionRule =
      attackDirection && attackDirection !== 'auto'
        ? `- ANGRIFFSRICHTUNG: Unser Heimteam (${own}) spielt auf das **${attackDirection.toUpperCase()}E TOR**! Das ${attackDirection}e Drittel ist unsere OFFENSIVE Angriffszone.`
        : `- ANGRIFFSRICHTUNG: Bestimme die Angriffsrichtung anhand der Torhüter, Strafraum-Positionierung und Bewegungsrichtung.`;

    const prompt = `Du bist ein DFB-A-Lizenz-Videoanalyst und Daten-Scout in einem Nachwuchsleistungszentrum (NLZ).
Du erhältst ${rawFrames.length} chronologische Videobilder (im Abstand von je 1 Sekunde) ab Sekunde ${timestampSeconds}.

TEAM-ZUORDNUNG:
- HEIMTEAM / UNSER TEAM: Trikotfarbe "${own}"
- GEGNER: Trikotfarbe "${opp}"
${directionRule}
${focusPrompt ? `- TRAINER-FOKUS: ${focusPrompt}` : ''}

AUFGABE 1 – EVENT- & REGEL-ERKENNUNG:
- "Anstoß": NUR wenn Spiel komplett ruht, Ball exakt auf dem Mittelpunkt liegt und ALLE Spieler strikt in ihrer eigenen Hälfte stehen! Passspiel im Zentrum ist NIEMALS Anstoß, sondern "Spielaufbau" oder "Umschalten".
- "Eckball": Ball an der Eckfahne (führt ${own} aus -> Offensiv-Aktion für uns!).
- "Abstoß": Ball ruht im Fünfmeterraum zur Spieleröffnung.
- "Einwurf" / "Freistoß" / "Elfmeter" / "Abseits": Ruhender Ball nach Unterbrechung.
- "Tor Heim" / "Tor Gegner" / "Torschuss": Torerfolg oder Torabschluss.
- "Spielaufbau" / "Pressing" / "Umschalten": Laufendes Spiel.

AUFGABE 2 – BUNDESLIGA-MATCHDATEN FÜR DIESE 4-SEKUNDEN-SEQUENZ SCHÄTZEN:
- "possession_team": Welches Team hat in dieser Sequenz überwiegend den Ball? ("Heim" | "Gegner" | "Neutral")
- "home_passes": Geschätzte Anzahl gespielter Pässe von ${own} in diesen 4 Sekunden (0 bis 5).
- "opp_passes": Geschätzte Anzahl gespielter Pässe von ${opp} in diesen 4 Sekunden (0 bis 5).
- "home_recovery_seconds": Falls ${own} in dieser Szene den Ball nach Verlust/Pressing zurückerobert: geschätzte Dauer in Sekunden (z. B. 4, 6, 9, 12) – sonst null.
- "opp_recovery_seconds": Falls ${opp} den Ball zurückerobert: geschätzte Dauer in Sekunden – sonst null.

Antworte AUSSCHLIESSLICH als valides JSON-Objekt ohne Markdown:
{
  "event_type": "Tor Heim" | "Tor Gegner" | "Torschuss" | "Eckball" | "Abstoß" | "Anstoß" | "Einwurf" | "Freistoß" | "Elfmeter" | "Abseits" | "Spielaufbau" | "Pressing" | "Umschalten",
  "actor": "Heim (${own})" oder "Gegner (${opp})",
  "possession_team": "Heim" | "Gegner" | "Neutral",
  "home_passes": 0,
  "opp_passes": 0,
  "home_recovery_seconds": null,
  "opp_recovery_seconds": null,
  "title": "Ultrakurzer Titel (max. 5 Wörter)",
  "tag_type": "Gut" | "Schlecht" | "Taktik",
  "comment": "Taktische Analyse aus Sicht von ${own} in 2 präzisen Sätzen.",
  "telestrator_hint": "Zeichen-Tipp für das Taktik-Board"
}`;

    const requestBody = JSON.stringify({
      contents: [
        {
          parts: [{ text: prompt }, ...imageParts],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    });

    let lastError = 'Alle KI-Modelle sind aktuell ausgelastet.';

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
        const parsed = JSON.parse(rawText);
        return NextResponse.json(parsed);
      }

      lastError = data.error?.message || `Fehler bei ${model}`;
    }

    return NextResponse.json({ error: lastError }, { status: 503 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unbekannter Fehler';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}