export type AppStage = "preview" | "production";

export function currentStage(stage?: string | null): AppStage {
  return stage === "preview" ? "preview" : "production";
}
