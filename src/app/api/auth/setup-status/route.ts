import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    { error: "Legacy setup removed. Sign in with Google at /auth/signin." },
    { status: 410 }
  );
}
