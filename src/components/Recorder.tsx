"use client";

import { useEffect, useRef, useState } from "react";

const MAX_SECONDS = 30;

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "audio/mp4",
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/aac",
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

export function Recorder({
  recordLabel,
  stopLabel,
  onRecorded,
  disabled,
  limitHint = "Recordings stop automatically at 30 seconds.",
}: {
  recordLabel: string;
  stopLabel: string;
  onRecorded: (blob: Blob, durationMs: number) => void;
  disabled?: boolean;
  limitHint?: string;
}) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function stopTracks() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  async function start() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("This browser cannot record audio. Try Safari or Chrome.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          channelCount: 1,
        },
      });
      streamRef.current = stream;
      const mimeType = pickMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const durationMs = Date.now() - startedRef.current;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mimeType || "audio/webm" });
        stopTracks();
        setRecording(false);
        if (timerRef.current) window.clearInterval(timerRef.current);
        if (blob.size === 0) {
          setError("The recording was empty. Please try again.");
          return;
        }
        onRecorded(blob, durationMs);
      };
      recorderRef.current = recorder;
      startedRef.current = Date.now();
      recorder.start(250);
      setRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedRef.current) / 1000);
        setSeconds(elapsed);
        if (elapsed >= MAX_SECONDS) recorder.stop();
      }, 250);
    } catch {
      stopTracks();
      setError("Microphone permission is needed to record. Allow the microphone, then try again.");
    }
  }

  function stop() {
    recorderRef.current?.stop();
  }

  return (
    <div>
      {recording ? (
        <button type="button" className="big" onClick={stop}>
          {stopLabel} · {seconds}s
        </button>
      ) : (
        <button type="button" className="big" onClick={start} disabled={disabled}>
          {recordLabel}
        </button>
      )}
      <p className="muted small">{limitHint}</p>
      {error ? <p role="alert">{error}</p> : null}
    </div>
  );
}
