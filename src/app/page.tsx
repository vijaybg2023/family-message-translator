"use client";

import { useEffect, useMemo, useState } from "react";
import { Recorder } from "@/components/Recorder";
import { DEFAULT_LANGUAGE, LANGUAGES, type LanguageCode } from "@/lib/languages";

type Status = {
  mode: "demo" | "live";
  retentionDays: number;
  notice: string;
};

type SenderMessage = {
  id: string;
  mode: "demo" | "live";
  status: string;
  language: LanguageCode;
  languageName: string;
  expiresAt: string;
  transcript: string | null;
  translation: string | null;
  spokenSource: "demo" | "sarvam" | null;
  demo: boolean;
  sharePath: string | null;
  reply: null | {
    transcript: string;
    translationEn: string;
    summary: string | null;
    questions: string[];
    summaryNote: string | null;
    source: "demo" | "sarvam";
  };
};

type Saved = { id: string; senderSecret: string };

const STORAGE_KEY = "family-message-translator";

function loadSaved(): Saved[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Saved[]) : [];
  } catch {
    return [];
  }
}

function saveSaved(items: Saved[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

async function playAuthorized(url: string, secret: string) {
  const response = await fetch(url, { headers: { "x-sender-secret": secret } });
  if (!response.ok) throw new Error("Could not play that recording.");
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const audio = new Audio(objectUrl);
  audio.setAttribute("playsinline", "true");
  await audio.play();
}

export default function SenderPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [language, setLanguage] = useState<LanguageCode>(DEFAULT_LANGUAGE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ blob: Blob; durationMs: number } | null>(null);
  const [current, setCurrent] = useState<(SenderMessage & { senderSecret: string }) | null>(null);
  const [saved, setSaved] = useState<Saved[]>([]);

  useEffect(() => {
    setSaved(loadSaved());
    fetch("/api/status")
      .then((response) => response.json())
      .then(setStatus)
      .catch(() => setError("Could not check whether the app is in demo mode."));
  }, []);

  const shareUrl = useMemo(() => {
    if (!current?.sharePath || typeof window === "undefined") return "";
    return `${window.location.origin}${current.sharePath}`;
  }, [current]);

  async function refresh(id: string, secret: string) {
    const response = await fetch(`/api/messages/${id}`, { headers: { "x-sender-secret": secret } });
    if (!response.ok) return;
    const body = (await response.json()) as SenderMessage;
    setCurrent({ ...body, senderSecret: secret });
  }

  async function upload(blob: Blob | null, durationMs: number, demoSample: boolean) {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("language", language);
      form.set("clientMessageId", crypto.randomUUID());
      form.set("durationMs", String(durationMs));
      if (demoSample) form.set("demoSample", "1");
      else if (blob) form.set("audio", blob, blob.type.includes("mp4") ? "message.mp4" : "message.webm");
      const created = await fetch("/api/messages", { method: "POST", body: form });
      const createdBody = await created.json();
      if (!created.ok) throw new Error(createdBody.error || "Could not save the recording.");
      const secret = createdBody.senderSecret as string;
      const nextSaved = [{ id: createdBody.id as string, senderSecret: secret }, ...loadSaved()].slice(0, 12);
      saveSaved(nextSaved);
      setSaved(nextSaved);
      const processed = await fetch(`/api/messages/${createdBody.id}/process`, {
        method: "POST",
        headers: { "x-sender-secret": secret },
      });
      const processedBody = await processed.json();
      if (!processed.ok) throw new Error(processedBody.error || "Could not translate the recording.");
      setCurrent({ ...processedBody, senderSecret: secret });
      setDraft(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    if (!current) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/messages/${current.id}/share`, {
        method: "POST",
        headers: { "x-sender-secret": current.senderSecret },
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not create a link.");
      setCurrent({ ...body, senderSecret: current.senderSecret });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!current) return;
    setBusy(true);
    try {
      await fetch(`/api/messages/${current.id}`, {
        method: "DELETE",
        headers: { "x-sender-secret": current.senderSecret },
      });
      const next = saved.filter((item) => item.id !== current.id);
      saveSaved(next);
      setSaved(next);
      setCurrent(null);
    } finally {
      setBusy(false);
    }
  }

  function speakDemo(text: string, lang: string) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    window.speechSynthesis.speak(utterance);
  }

  return (
    <main>
      <h1>Family Message Translator</h1>
      <p className="muted">Record a short note in English. Your relative hears it in their language and can speak a reply.</p>

      {status ? (
        <div className={`banner ${status.mode}`} role="status">
          {status.notice}
        </div>
      ) : null}

      <section className="card">
        <label htmlFor="language">Relative&apos;s language</label>
        <select
          id="language"
          value={language}
          onChange={(event) => setLanguage(event.target.value as LanguageCode)}
        >
          {LANGUAGES.map((item) => (
            <option key={item.code} value={item.code}>
              {item.nativeName} · {item.englishName}
            </option>
          ))}
        </select>

        {!current ? (
          <>
            <Recorder
              recordLabel="Record in English"
              stopLabel="Stop recording"
              disabled={busy}
              onRecorded={(blob, durationMs) => setDraft({ blob, durationMs })}
            />
            {draft ? (
              <button type="button" onClick={() => upload(draft.blob, draft.durationMs, false)} disabled={busy}>
                {busy ? "Translating…" : "Translate this recording"}
              </button>
            ) : null}
            {status?.mode === "demo" ? (
              <button type="button" className="secondary" disabled={busy} onClick={() => upload(null, 1500, true)}>
                Use a sample recording
              </button>
            ) : null}
          </>
        ) : null}
      </section>

      {current ? (
        <section className="card">
          <h2>Check before sharing</h2>
          {current.demo ? (
            <p className="banner demo">Demo result. The transcript, translation, and playback below are sample output, not Sarvam.</p>
          ) : (
            <p className="banner live">Live Sarvam result.</p>
          )}
          <p className="small muted">What was heard in English</p>
          <p className="quote">{current.transcript}</p>
          <p className="small muted">Translation in {current.languageName}</p>
          <p className="quote" lang={current.language}>{current.translation}</p>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              if (current.demo && current.translation) speakDemo(current.translation, current.language);
              else playAuthorized(`/api/audio?messageId=${current.id}&kind=spoken`, current.senderSecret).catch((err) => setError(err.message));
            }}
          >
            Play the spoken translation
          </button>
          {current.demo ? (
            <p className="muted small">Demo playback uses this device&apos;s voice. It is not Bulbul.</p>
          ) : null}

          {!current.sharePath ? (
            <button type="button" onClick={share} disabled={busy}>
              Create a share link
            </button>
          ) : (
            <>
              <p>Share this hard-to-guess link. On this private preview, a sign-in is still required, so a relative cannot open it yet.</p>
              <p className="linkbox">{shareUrl}</p>
              <button
                type="button"
                className="secondary"
                onClick={() => navigator.clipboard?.writeText(shareUrl)}
              >
                Copy link
              </button>
              <a href={current.sharePath}>Open the relative&apos;s screen</a>
              <button type="button" className="secondary" onClick={() => refresh(current.id, current.senderSecret)}>
                Check for a reply
              </button>
            </>
          )}

          {current.reply ? (
            <div>
              <h2>Their reply</h2>
              {current.reply.source === "demo" ? (
                <p className="banner demo">Demo reply. Sample text, not Sarvam output.</p>
              ) : (
                <p className="banner live">Live Sarvam reply.</p>
              )}
              <button
                type="button"
                className="secondary"
                onClick={() =>
                  playAuthorized(`/api/audio?messageId=${current.id}&kind=reply`, current.senderSecret).catch((err) =>
                    setError(err.message),
                  )
                }
              >
                Play their original recording
              </button>
              <p className="small muted">English translation</p>
              <p className="quote">{current.reply.translationEn}</p>
              <p className="small muted">Summary</p>
              <p className="quote">{current.reply.summary || current.reply.summaryNote}</p>
              {current.reply.summaryNote && current.reply.summary ? <p className="muted small">{current.reply.summaryNote}</p> : null}
              {current.reply.questions.length > 0 ? (
                <>
                  <p className="small muted">Questions for the next call</p>
                  <ul>
                    {current.reply.questions.map((question) => (
                      <li key={question}>{question}</li>
                    ))}
                  </ul>
                </>
              ) : null}
            </div>
          ) : null}

          <p className="muted small">
            Recordings and transcripts are kept for {status?.retentionDays ?? 7} days, then deleted. You can delete this message sooner.
          </p>
          <button type="button" className="danger" onClick={remove} disabled={busy}>
            Delete this message
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setCurrent(null);
              setDraft(null);
            }}
          >
            Record another message
          </button>
        </section>
      ) : null}

      {saved.length > 0 && !current ? (
        <section className="card">
          <h2>Messages on this phone</h2>
          {saved.map((item) => (
            <button key={item.id} type="button" className="secondary" onClick={() => refresh(item.id, item.senderSecret)}>
              Open a saved message
            </button>
          ))}
        </section>
      ) : null}

      <p className="muted small">
        Voice messages are private. The share link is long and hard to guess. Recordings are kept for {status?.retentionDays ?? 7} days.
      </p>
      <p className="small">
        <a href="/self-test">Owner check for the live Sarvam path</a>
      </p>
      {error ? <p role="alert">{error}</p> : null}
    </main>
  );
}
