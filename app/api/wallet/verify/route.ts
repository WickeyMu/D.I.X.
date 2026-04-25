import { NextResponse } from "next/server";
import { readWallet, verifyDetail } from "../../../lib/walletStore";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const key = url.searchParams.get("key");
  const value = url.searchParams.get("value");

  if (!key || !value) {
    return NextResponse.json(
      { error: "Missing query parameters. Use ?key=name&value=mark." },
      { status: 400 }
    );
  }

  const verified = verifyDetail(key, value);
  const wallet = readWallet();
  return NextResponse.json({ key, value, verified, actual: wallet[key] ?? null });
}
