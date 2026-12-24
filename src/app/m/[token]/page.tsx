"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Recorder } from "@/components/Recorder";

type RelativeMessage = {
  mode: "demo" | "live";
  demo: boolean;
  language: string;
  speechLang: string;
  copy: {
    title: string;
    play: string;
    playing: string;
    record: string;
    stop: string;
    send: string;
    sending: string;
    sent: string;
    micDenied: string;
    tooLong: string;
    listenFirst: string;
    privacy: string;
    recordingLimit: string;
    stepListen: string;
    stepRecord: string;
    stepSend: string;
    nextListen: string;
    nextRecord: string;
    nextSend: string;
    demoSample: string;
    demoSampleHint: string;
  };
  translation: string | null;
  replyReceived: boolean;
};

export default function RelativePage() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const [message, setMessage] = useState<RelativeMessage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [heard, setHeard] = useState(false);
  const [draft, setDraft] = useState<{ blob: Blob; durationMs: number } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/share/${token}`)
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "This link is not available.");
        setMessage(body);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "This link is not available."));
  }, [token]);

  async function play() {
    if (!message) return;
    setPlaying(true);
    setError(null);
    try {
      if (message.demo && message.translation && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(message.translation);
        utterance.lang = message.speechLang;
        utterance.onend = () => setPlaying(false);
        window.speechSynthesis.speak(utterance);
      } else {
        const audio = new Audio(`/api/audio?token=${encodeURIComponent(token)}&kind=spoken`);
        audio.setAttribute("playsinline", "true");
        audio.onended = () => setPlaying(false);
        await audio.play();
      }
      setHeard(true);
    } catch {
      setPlaying(false);
      setError(message.copy.play);
    }
  }

  async function sendReply(blob: Blob | null, durationMs: number, demoSample: boolean) {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("durationMs", String(durationMs));
      if (demoSample) form.set("demoSample", "1");
      else if (blob) form.set("audio", blob, blob.type.includes("mp4") ? "reply.mp4" : "reply.webm");
      const response = await fetch(`/api/share/${token}/reply`, { method: "POST", body: form });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not send the reply.");
      setMessage(body);
      setDraft(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the reply.");
    } finally {
      setBusy(false);
    }
  }

  if (!message) {
    return (
      <main>
        <p>{error || "…"}</p>
      </main>
    );
  }

  const copy = message.copy;
  const nextStep = !heard ? copy.nextListen : draft ? copy.nextSend : copy.nextRecord;

  return (
    <main lang={message.language}>
      {message.demo ? (
        <div className="banner demo" role="status">
          Demo mode. Sample message, not Sarvam output.
        </div>
      ) : null}
      <h1>{copy.title}</h1>
      {message.translation ? (
        <p className="quote" lang={message.language}>
          {message.translation}
        </p>
      ) : null}

      {message.replyReceived ? (
        <p className="banner live">{copy.sent}</p>
      ) : (
        <>
          <ul className="steps">
            <li className={!heard ? "current" : "done"}>{copy.stepListen}</li>
            <li className={heard && !draft ? "current" : draft ? "done" : ""}>{copy.stepRecord}</li>
            <li className={draft ? "current" : ""}>{copy.stepSend}</li>
          </ul>
          <p className="next-step" role="status">
            {nextStep}
          </p>

          <button type="button" className="big" onClick={play}>
            {playing ? copy.playing : copy.play}
          </button>
          {message.demo ? <p className="muted small">Demo playback uses this device&apos;s voice. It is not Bulbul.</p> : null}

          {heard ? (
            <section className="card">
              {!draft ? (
                <Recorder
                  recordLabel={copy.record}
                  stopLabel={copy.stop}
                  disabled={busy}
                  onRecorded={(blob, durationMs) => setDraft({ blob, durationMs })}
                  limitHint={copy.recordingLimit}
                />
              ) : (
                <button type="button" className="big" disabled={busy} onClick={() => sendReply(draft.blob, draft.durationMs, false)}>
                  {busy ? copy.sending : copy.send}
                </button>
              )}
              {message.demo && !draft ? (
                <>
                  <button type="button" className="secondary" disabled={busy} onClick={() => sendReply(null, 1500, true)}>
                    {copy.demoSample}
                  </button>
                  <p className="muted small">{copy.demoSampleHint}</p>
                </>
              ) : null}
            </section>
          ) : null}
        </>
      )}
      <p className="muted small">{copy.privacy}</p>
      {error ? <p role="alert">{error}</p> : null}
    </main>
  );
}
