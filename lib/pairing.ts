import { getCache } from "@vercel/functions";
import { randomInt } from "crypto";
import { deriveCodeChallenge, generateCodeVerifier, generateState } from "./pkce";

export const PAIR_SECONDS = 300;
export const PAIR_COOKIE = "tl_pair";

interface Pair {
  challenge: string;
  number: string;
  expires: number;
  redirectUri: string;
  code?: string;
}

// Only a short-lived, single-use Spotify code crosses devices. The PKCE
// verifier stays in the display's HttpOnly cookie. No tokens enter the cache.
const cache = () => getCache({ namespace: "tesla-pair-v1" });

export async function startPair(redirectUri: string) {
  const id = generateState();
  const verifier = generateCodeVerifier();
  const pair: Pair = {
    challenge: deriveCodeChallenge(verifier),
    number: String(randomInt(100000, 1000000)),
    expires: Date.now() + PAIR_SECONDS * 1000,
    redirectUri,
  };
  await cache().set(id, pair, { ttl: PAIR_SECONDS, name: "pair" });
  return { id, verifier, number: pair.number };
}

export async function readPair(id: string) {
  if (!/^[\w-]{32}$/.test(id)) return null;
  const pair = await cache().get(id) as Pair | null;
  return pair && pair.expires > Date.now() ? pair : null;
}

export async function approvePair(id: string, code: string, uri: string) {
  const pair = await readPair(id);
  if (!pair || pair.code || pair.redirectUri !== uri) return false;
  await cache().set(id, { ...pair, code }, { ttl: 60, name: "pair" });
  return true;
}

export async function removePair(id: string) {
  await cache().delete(id);
}
