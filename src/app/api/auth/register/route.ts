import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Password registration is disabled. Sign in with Google at /auth/signin." },
    { status: 410 }
  );
}
