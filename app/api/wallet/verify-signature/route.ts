import { NextResponse } from "next/server";
import { readWallet } from "../../../lib/walletStore";
import { ethers } from "ethers";

export async function POST(req: Request) {
  const body = await req.json();
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { key, value, signature } = body as { key?: string; value?: string; signature?: string };

  if (!key || !value || !signature) {
    return NextResponse.json(
      { error: "Missing key, value, or signature. Provide all three fields." },
      { status: 400 }
    );
  }

  const message = `IdentityCredential:${key}:${value}`;

  try {
    const recoveredAddress = ethers.verifyMessage(message, signature);
    const storedWallet = readWallet();
    const fieldVerified = storedWallet[key] === value;
    return NextResponse.json({
      verified: fieldVerified,
      recoveredAddress,
      key,
      value,
      actual: storedWallet[key] ?? null,
      fieldVerified,
    });
  } catch (error) {
    return NextResponse.json({ error: "Unable to verify signature." }, { status: 400 });
  }
}
