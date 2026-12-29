import { NextResponse } from "next/server";
import { publicStatus } from "@/lib/views";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(publicStatus(), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
