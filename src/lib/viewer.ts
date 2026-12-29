import { getIdentity, requireIdentity } from "../../cursor/identity";
import { currentStage, type AppStage } from "./stage";

export type Viewer = {
  sub: string | null;
  stage: AppStage;
  kind: "person" | "key" | "anonymous";
};

export async function optionalViewer(request: Request): Promise<Viewer> {
  const identity = await getIdentity(request);
  if (!identity.verified) {
    // Public apps get no signed-in person. Existing live rows use the production stage.
    return { sub: null, stage: "production", kind: "anonymous" };
  }
  return {
    sub: identity.sub,
    stage: currentStage(identity.stage),
    kind: identity.kind,
  };
}

export async function requireViewer(request: Request): Promise<
  | { ok: true; sub: string; stage: AppStage; kind: "person" | "key" }
  | { ok: false; response: Response }
> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return { ok: false, response: identity };
  return {
    ok: true,
    sub: identity.sub,
    stage: currentStage(identity.stage),
    kind: identity.kind,
  };
}
