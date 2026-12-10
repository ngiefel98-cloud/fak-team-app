import { NextResponse } from 'next/server';

const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];

export async function POST(req: Request) {
  try {
    const {
      teamName,
      focusTopic,
      presentFieldPlayers,
      presentGoalkeepers,
      durationMinutes,
      intensity,
      ageGroup,
      videoInsights,
    } = await req.json();

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY fehlt in der .env.local Datei.' },
        { status: 500 }
      );
    }

    const totalPlayers = Number(presentFieldPlayers || 14) + Number(presentGoalkeepers || 2);

    const prompt = `Du bist ein DFB-A-Lizenz-Cheftrainer in einem Nachwuchsleistungszentrum (NLZ).
Erstelle eine hochprofessionelle, exakte Fußball-Trainingseinheit mit 4 aufeinander aufbauenden Bausteinen (Aufwärmen, Hauptteil 1, Hauptteil 2, Abschlussspiel) – exakt zugeschnitten auf die heute anwesende Kaderstärke!

MANNSCHAFT & KADER HEUTE:
- Mannschaft: "${teamName || '1. Mannschaft'}" (${ageGroup || 'U19 / Herren'})
- Anwesende Feldspieler: ${presentFieldPlayers || 14}
- Anwesende Torhüter: ${presentGoalkeepers || 2}
- Gesamt anwesend: ${totalPlayers} Spieler (DIE ÜBUNGEN MÜSSEN ZAHLENMÄSSIG EXAKT MIT DIESEN ${totalPlayers} SPIELERN AUFGEHEN, z. B. ${Math.floor(
      (presentFieldPlayers || 14) / 2
    )}v${Math.ceil((presentFieldPlayers || 14) / 2)} + ${presentGoalkeepers || 2} TW!)
- Trainingsschwerpunkt: "${focusTopic || 'Spielaufbau & Gegenpressing'}"
- Gesamtdauer: ${durationMinutes || 90} Minuten
- Belastung: ${intensity || 'Mittel'}
${
  videoInsights
    ? `- ERKENNTNISSE AUS DER VIDEOANALYSE (GEZIELT IM TRAINING BEHEBEN):\n${videoInsights}`
    : ''
}

Antworte AUSSCHLIESSLICH als valides JSON-Objekt ohne Markdown mit exakt dieser Struktur:
{
  "session_title": "Prägnanter Titel der Trainingseinheit",
  "exercises": [
    {
      "phase": "Aufwärmen" | "Hauptteil 1" | "Hauptteil 2" | "Abschlussspiel",
      "title": "Name der Übung / Spielform",
      "duration_min": 20,
      "field_size": "Exakte Maße, z. B. 36 x 28 Meter (mit 2 Zonen)",
      "material": "z. B. 12 Hütchen, 2 Großtore, 2 Minitore, 8 Leibchen Gelb, 10 Bälle",
      "organization": "Exakter Aufbau & Teamaufteilung passend zu den ${totalPlayers} Spielern.",
      "rules_and_flow": "Detaillierter Ablauf, Punktewertung & Provokationsregeln (z. B. max. 3 Kontakte, Tor nach Gegenpressing zählt doppelt).",
      "progression": "Steigerung / Variation nach 10 Minuten (z. B. Raum verkleinern oder Kontaktbegrenzung).",
      "coaching_points": [
        "Detail-Coaching-Punkt 1 (Körperstellung / Vororientierung)",
        "Detail-Coaching-Punkt 2 (Passwinkel / Timing)",
        "Detail-Coaching-Punkt 3 (Umschaltverhalten)"
      ],
      "board_items": [
        { "id": "p1", "type": "player", "label": "TW", "x": 10, "y": 50, "team": "home" },
        { "id": "p2", "type": "player", "label": "4", "x": 26, "y": 30, "team": "home" },
        { "id": "p3", "type": "player", "label": "5", "x": 26, "y": 70, "team": "home" },
        { "id": "p4", "type": "player", "label": "6", "x": 44, "y": 50, "team": "home" },
        { "id": "p5", "type": "player", "label": "9", "x": 65, "y": 38, "team": "opp" },
        { "id": "p6", "type": "player", "label": "10", "x": 65, "y": 62, "team": "opp" },
        { "id": "c1", "type": "cone", "label": "", "x": 38, "y": 20, "team": "neutral" },
        { "id": "c2", "type": "cone", "label": "", "x": 38, "y": 80, "team": "neutral" },
        { "id": "b1", "type": "ball", "label": "", "x": 28, "y": 32, "team": "neutral" }
      ]
    }
  ]
}
WICHTIG für "board_items": Platziere 8 bis 14 Objekte (Spieler "player" mit team "home"|"opp"|"neutral", Hütchen "cone", Bälle "ball") sinnvoll im Koordinatenraum x (6..94) und y (10..90).`;

    const requestBody = JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.25,
        responseMimeType: 'application/json',
      },
    });

    let lastError = 'Alle Modelle sind aktuell ausgelastet.';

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