import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'Bitte eine PDF-Datei auswählen.' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY fehlt in der .env.local Datei.' },
        { status: 500 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64Pdf = Buffer.from(arrayBuffer).toString('base64');

    const prompt = `Extrahiere alle Spieler aus dieser DFBnet / BFV Spielberechtigungsliste (PDF).
Gib ausschließlich ein valides JSON-Objekt in genau diesem Format zurück (ohne Markdown-Codeblöcke):
{
  "players": [
    {
      "first_name": "Max",
      "last_name": "Mustermann",
      "birth_date": "2009-05-14",
      "pass_number": "12345678",
      "eligible_since": "2024-07-01"
    }
  ]
}
Regeln:
- Trenne Nachname und Vorname sauber auf (in DFBnet-Listen steht oft "Nachname, Vorname").
- Formatiere Geburtsdatum und Spielberechtigt-ab als YYYY-MM-DD (falls nicht lesbar: null).
- Extrahiere die Passnummer / Spieler-ID als String in "pass_number" (falls nicht vorhanden: null).
- Ignoriere Kopfzeilen, Vereinsnamen, Seitenzahlen und Trainer/Funktionäre.`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  inline_data: {
                    mime_type: 'application/pdf',
                    data: base64Pdf,
                  },
                },
                { text: prompt },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    const data = await geminiRes.json();
    if (!geminiRes.ok) {
      return NextResponse.json(
        { error: data?.error?.message || 'Fehler bei der PDF-Analyse.' },
        { status: 500 }
      );
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{"players":[]}';
    const parsed = JSON.parse(rawText);

    return NextResponse.json({ players: parsed.players || [] });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'PDF konnte nicht verarbeitet werden.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}