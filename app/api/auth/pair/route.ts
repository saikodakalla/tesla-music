import { NextRequest, NextResponse } from "next/server";
import { PAIR_COOKIE, PAIR_SECONDS, readPair, removePair, startPair } from "@/lib/pairing";
import { deriveCodeChallenge } from "@/lib/pkce";
import { resolveRedirectUri } from "@/lib/oauth";
import { exchangeCodeForTokens } from "@/lib/spotify";
import { writeSession } from "@/lib/session";

export async function POST(req: NextRequest) {
  const uri = resolveRedirectUri(req);
  if (req.headers.get("origin") !== new URL(uri).origin) {
    return new NextResponse(null, { status: 403 });
  }
  const id = req.nextUrl.searchParams.get("id");
  if (id === null) {
    const pair = await startPair(uri);
    const res = NextResponse.json({ id: pair.id, number: pair.number, ttl: PAIR_SECONDS });
    res.cookies.set(PAIR_COOKIE, pair.verifier, {
      httpOnly: true, secure: req.nextUrl.protocol === "https:",
      sameSite: "strict", path: "/api/auth/pair", maxAge: PAIR_SECONDS,
    });
    return res;
  }

  const verifier = req.cookies.get(PAIR_COOKIE)?.value;
  const pair = await readPair(id);
  if (!verifier || !pair || pair.redirectUri !== uri ||
      deriveCodeChallenge(verifier) !== pair.challenge) {
    return new NextResponse(null, { status: 410 });
  }
  if (!pair.code) return new NextResponse(null, { status: 202 });

  // Spotify enforces single use even if two polls race.
  await removePair(id);
  try {
    const session = await exchangeCodeForTokens(pair.code, verifier, uri);
    await writeSession(session);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(PAIR_COOKIE, "", { path: "/api/auth/pair", maxAge: 0 });
    return res;
  } catch {
    return new NextResponse(null, { status: 409 });
  }
}
