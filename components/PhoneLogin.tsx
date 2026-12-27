"use client";

import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";

interface Pair {
  id: string;
  number: string;
  ttl: number;
}

export default function PhoneLogin() {
  const [attempt, setAttempt] = useState(0);
  const [pair, setPair] = useState<Pair | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!attempt) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout>;
    const fail = (message: string) => {
      if (signal.aborted) return;
      controller.abort();
      setPair(null);
      setError(message);
    };
    const expiry = "Code expired or unavailable. Request a new one.";
    let deadline = setTimeout(() => fail("Couldn’t connect. Try again."), 10000);
    const post = (query = "") =>
      fetch("/api/auth/pair" + query, { method: "POST", signal, cache: "no-store" });

    async function poll(id: string) {
      if (signal.aborted) return;
      try {
        const res = await post("?id=" + id);
        if (signal.aborted) return;
        if (res.status === 200) return window.location.replace("/");
        if (res.status === 410) return fail(expiry);
        if (res.status === 409) return fail("Spotify couldn’t sign in. Try again.");
      } catch {
        // Retry brief connectivity losses until the pairing window closes.
      }
      if (!signal.aborted) timer = setTimeout(() => poll(id), 3000);
    }

    async function start() {
      try {
        const res = await post();
        if (!res.ok) throw new Error();
        const data: Pair = await res.json();
        if (signal.aborted) return;
        clearTimeout(deadline);
        deadline = setTimeout(() => fail(expiry), data.ttl * 1000);
        setPair(data);
        timer = setTimeout(() => poll(data.id), 3000);
      } catch {
        fail("Couldn’t create a QR code. Try again.");
      }
    }
    void start();
    return () => {
      controller.abort();
      clearTimeout(deadline);
      clearTimeout(timer);
    };
  }, [attempt]);

  return (
    <div className="flex flex-col items-center gap-3" aria-live="polite">
      {pair ? (
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <QRCodeSVG value={window.location.origin + "/pair?id=" + pair.id}
            size={216} marginSize={4} title="Scan to log in with your phone" />
          <div className="max-w-xs">
            <p className="text-xl">Scan with your phone’s camera and match this number.</p>
            <p className="my-3 text-4xl font-semibold tracking-widest">{pair.number}</p>
            <p className="text-lyric-dim">Valid for 5 minutes</p>
          </div>
        </div>
      ) : attempt && !error ? (
        <p>Creating QR code…</p>
      ) : (
        <>
          {error && <p className="text-amber-400">{error}</p>}
          <button className="min-h-[64px] rounded-full border border-white/40 px-10 text-xl font-semibold hover:bg-white/10"
            onClick={() => { setError(""); setAttempt((n) => n + 1); }}>
            {error ? "Get a new QR code" : "Log in with QR code"}
          </button>
        </>
      )}
    </div>
  );
}
