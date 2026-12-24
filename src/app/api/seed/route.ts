import { NextResponse } from "next/server";
import { ensureDemoPublication } from "@/lib/demo";

export const runtime = "nodejs";

// Idempotent: creates the reference publication once, then returns it.
export async function POST() {
  const pub = await ensureDemoPublication();
  if (!pub) return NextResponse.json({ error: "Could not create the demo publication." }, { status: 500 });
  return NextResponse.json({ publication: pub });
}
