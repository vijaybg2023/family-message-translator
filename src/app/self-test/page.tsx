"use client";

import { useEffect, useState } from "react";

type Step = {
  product: string;
  name: string;
  status: "pass" | "fail" | "skipped";
  error: string | null;
};

type Result = {
  mode: "demo" | "live";
  ranAt: string;
  reused: boolean;
  notice: string;
  steps: Step[];
};

export default function SelfTestPage() {
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/self-test")
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) {
          throw new Error(
            body.error === "unauthorized"
              ? "This owner check needs a signed-in Grok Bot viewer. A public app does not send that sign-in, so the check cannot run here."
              : body.error || "Could not read the last check.",
          );
        }
        if (body.result) setResult(body.result);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not read the last check."));
  }, []);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/self-test", { method: "POST" });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(
          body.error === "unauthorized"
            ? "This owner check needs a signed-in Grok Bot viewer. A public app does not send that sign-in, so the check cannot run here."
            : body.error || "Could not run the check.",
        );
      }
      setResult(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run the check.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <h1>Live path check</h1>
      <p className="muted">
        This owner-only check uses a few very short clips. It shows pass or fail for each Sarvam product. The API key is never shown. On a public app, Grok Bot does not send a signed-in viewer, so this check cannot run from a normal browser.
      </p>
      <button type="button" onClick={run} disabled={busy}>
        {busy ? "Checking…" : "Run the check"}
      </button>
      {result ? (
        <section className="card">
          <p className={`banner ${result.mode}`}>{result.notice}</p>
          <p className="muted small">Last run: {new Date(result.ranAt).toLocaleString()}</p>
          <ul className="checklist">
            {result.steps.map((step) => (
              <li key={`${step.product}-${step.name}`}>
                <strong>
                  {step.product}: {step.status}
                </strong>
                <span className="muted"> · {step.name}</span>
                {step.error ? <p className="small">{step.error}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {error ? <p role="alert">{error}</p> : null}
      <p>
        <a href="/">Back to the message screen</a>
      </p>
    </main>
  );
}
