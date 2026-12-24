import { NextResponse } from "next/server";
import { publicStatus } from "@/lib/views";
import { requireViewer } from "@/lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (!viewer.ok) return viewer.response;
  return NextResponse.json(publicStatus(), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
