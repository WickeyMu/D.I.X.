import { NextResponse } from "next/server";
import { readWallet, updateWallet } from "../../lib/walletStore";

export async function GET() {
  return NextResponse.json(readWallet());
}

export async function POST(req: Request) {
  const body = await req.json();
  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Invalid request body. Send JSON with string key/value pairs." },
      { status: 400 }
    );
  }

  const updates = Object.fromEntries(
    Object.entries(body).filter(
      ([, value]) => typeof value === "string" && value.trim().length > 0
    )
  ) as Record<string, string>;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "Request must include at least one string field to save." },
      { status: 400 }
    );
  }

  const wallet = updateWallet(updates);
  return NextResponse.json({ wallet });
}
