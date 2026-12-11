import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const { fileName, mimeType, fileSize } = await req.json();

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY fehlt in der .env.local Datei.' },
        { status: 500 }
      );
    }

    const startRes = await fetch(
      `https://generativelanguage.googleapis.com/upload/v1beta/files?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'X-Goog-Upload-Protocol': 'resumable',
          'X-Goog-Upload-Command': 'start',
          'X-Goog-Upload-Header-Content-Length': String(fileSize),
          'X-Goog-Upload-Header-Content-Type': mimeType || 'video/mp4',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          file: { display_name: fileName || 'match_video.mp4' },
        }),
      }
    );

    if (!startRes.ok) {
      const errText = await startRes.text();
      return NextResponse.json(
        { error: `Google Upload-Start fehlgeschlagen: ${errText}` },
        { status: 500 }
      );
    }

    const uploadUrl = startRes.headers.get('x-goog-upload-url');
    if (!uploadUrl) {
      return NextResponse.json(
        { error: 'Keine Upload-URL von Google erhalten.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ uploadUrl });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unbekannter Fehler';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}