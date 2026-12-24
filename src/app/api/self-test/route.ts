import { NextResponse } from "next/server";
import { errorResponse, jsonError } from "@/lib/http";
import { readSelfTest, runSelfTest } from "@/lib/self-test";
import { claimOwner } from "@/lib/store";
import { requireViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function ownerOnly(request: Request) {
  const viewer = await requireViewer(request);
  if (!viewer.ok) return viewer;
  if (viewer.kind !== "person") {
    return { ok: false as const, response: jsonError("Only the app owner can run this check.", 403) };
  }
  const owner = await claimOwner(viewer.stage, viewer.sub);
  if (owner !== viewer.sub) {
    return { ok: false as const, response: jsonError("Only the app owner can run this check.", 403) };
  }
  return viewer;
}

export async function GET(request: Request) {
  try {
    const viewer = await ownerOnly(request);
    if (!viewer.ok) return viewer.response;
    const result = await readSelfTest(viewer.stage);
    return NextResponse.json({ result }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const viewer = await ownerOnly(request);
    if (!viewer.ok) return viewer.response;
    const result = await runSelfTest(viewer.stage);
    return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
