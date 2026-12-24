import { requireIdentity } from "../../cursor/identity";
import { currentStage, type AppStage } from "./stage";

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
