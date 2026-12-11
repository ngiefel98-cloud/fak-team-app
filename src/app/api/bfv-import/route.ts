import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function parseIcalDate(raw: string): string | null {
  // Format: 20261018T110000Z oder 20261018T110000
  const clean = raw.replace(/[^0-9TZ]/g, '');
  const m = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (!m) return null;
  const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}${m[7] || ''}`;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

export async function POST(req: Request) {
  try {
    const { teamId, teamName, icalUrl } = await req.json();

    if (!teamId || !icalUrl) {
      return NextResponse.json(
        { error: 'Bitte einen gültigen BFV-Kalender-Link (iCal / .ics) eingeben.' },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json({ error: 'Supabase-Konfiguration fehlt.' }, { status: 500 });
    }

    const normalizedUrl = icalUrl.trim().replace(/^webcal:\/\//i, 'https://');
    const res = await fetch(normalizedUrl, { cache: 'no-store' });

    if (!res.ok) {
      return NextResponse.json(
        { error: `BFV-Link konnte nicht geladen werden (Status ${res.status}).` },
        { status: 400 }
      );
    }

    const icsText = await res.text();
    const unfolded = icsText.replace(/\r?\n[ \t]/g, '');
    const eventBlocks = unfolded.split('BEGIN:VEVENT').slice(1);

    if (eventBlocks.length === 0) {
      return NextResponse.json(
        { error: 'Keine Spiele im BFV-Kalender gefunden. Prüfe bitte den iCal-Link.' },
        { status: 400 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    const { data: existingMatches } = await supabase
      .from('matches')
      .select('opponent, match_date')
      .eq('team_id', teamId);

    const existingKeys = new Set(
      (existingMatches || []).map(
        (m) => `${m.opponent.toLowerCase()}_${m.match_date ? m.match_date.slice(0, 10) : ''}`
      )
    );

    const ownKeywords = (teamName || '')
      .toLowerCase()
      .split(/\s+/)
      .filter((w: string) => w.length > 3 && !['junioren', 'mannschaft', 'herren'].includes(w));

    const newMatches: Array<Record<string, unknown>> = [];

    for (const block of eventBlocks) {
      const summaryMatch = block.match(/SUMMARY(?:;[^:]*)?:(.+)/);
      const dtStartMatch = block.match(/DTSTART(?:;[^:]*)?:(.+)/);
      const locationMatch = block.match(/LOCATION(?:;[^:]*)?:(.+)/);
      const descMatch = block.match(/DESCRIPTION(?:;[^:]*)?:(.+)/);

      if (!summaryMatch) continue;

      const summary = summaryMatch[1].replace(/\\,/g, ',').trim();
      const matchDate = dtStartMatch ? parseIcalDate(dtStartMatch[1].trim()) : null;
      const location = locationMatch ? locationMatch[1].replace(/\\,/g, ',').trim() : null;
      const description = descMatch ? descMatch[1] : '';

      // Paarung aufteilen: "Heimteam - Gastteam" oder "Heimteam vs. Gastteam"
      const parts = summary.split(/\s+(?:-|–|vs\.?)\s+/i);
      let opponent = summary;
      let isHome = true;

      if (parts.length >= 2) {
        const homeTeam = parts[0].trim();
        const awayTeam = parts[1].trim();
        const homeMatchesOwn = ownKeywords.some((kw: string) =>
          homeTeam.toLowerCase().includes(kw)
        );
        const awayMatchesOwn = ownKeywords.some((kw: string) =>
          awayTeam.toLowerCase().includes(kw)
        );

        if (awayMatchesOwn && !homeMatchesOwn) {
          isHome = false;
          opponent = homeTeam;
        } else {
          isHome = true;
          opponent = awayTeam;
        }
      }

      const competitionMatch = description.match(/Wettbewerb:\s*([^\\n]+)/i);
      const competition = competitionMatch ? competitionMatch[1].trim() : 'BFV-Spielbetrieb';

      const dedupKey = `${opponent.toLowerCase()}_${matchDate ? matchDate.slice(0, 10) : ''}`;
      if (existingKeys.has(dedupKey)) continue;
      existingKeys.add(dedupKey);

      newMatches.push({
        team_id: teamId,
        opponent,
        match_date: matchDate,
        is_home: isHome,
        competition,
        location,
        formation: '4-3-3',
        lineup: {},
        bench: [],
        status: 'Geplant',
      });
    }

    if (newMatches.length > 0) {
      const { error: insertErr } = await supabase.from('matches').insert(newMatches);
      if (insertErr) {
        return NextResponse.json({ error: insertErr.message }, { status: 500 });
      }
    }

    return NextResponse.json({ imported: newMatches.length, totalFound: eventBlocks.length });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unbekannter Fehler';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}