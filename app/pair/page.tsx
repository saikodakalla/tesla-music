import { readPair } from "@/lib/pairing";

export const dynamic = "force-dynamic";
export const metadata = { referrer: "same-origin", robots: { index: false } };

export default async function PairPhone({ searchParams }: {
  searchParams: { id?: string; sent?: string };
}) {
  const pair = await readPair(searchParams.id ?? "");
  return (
    <main className="flex h-full flex-col items-center justify-center gap-6 overflow-auto px-6 text-center text-white">
      <p className="text-sm uppercase tracking-widest text-spotify">Tesla Lyrics</p>
      {searchParams.sent === "1" ? (
        <>
          <h1 className="text-3xl font-semibold">Approval sent</h1>
          <p>Check the Tesla screen to finish signing in.</p>
        </>
      ) : pair && !pair.code ? (
        <>
          <h1 className="text-3xl font-semibold">Connect your Tesla?</h1>
          <strong className="text-5xl tracking-widest">{pair.number}</strong>
          <p className="max-w-sm">Continue only if this number matches your Tesla screen. Anyone using that display will be able to see and control your Spotify playback.</p>
          <form method="post" action={`/api/auth/login?id=${searchParams.id}`}>
            <button className="rounded-full bg-spotify px-8 py-4 text-lg font-semibold text-black">Continue with Spotify</button>
          </form>
        </>
      ) : (
        <>
          <h1 className="text-3xl font-semibold">Code unavailable</h1>
          <p>Request a new QR code on the Tesla screen.</p>
        </>
      )}
    </main>
  );
}
