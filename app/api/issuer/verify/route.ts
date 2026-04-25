import { NextResponse } from "next/server";
import { ethers } from "ethers";

type IssuerRequestBody = {
  name?: unknown;
  age?: unknown;
  shippingAddress?: unknown;
};

type CredentialSubject = {
  name: string;
  age: number;
  shippingAddress: string;
};

function isValidName(value: unknown): value is string {
  return typeof value === "string" && value.trim().length >= 2;
}

function isValidAge(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 13 && value <= 120;
}

function isValidShippingAddress(value: unknown): value is string {
  return typeof value === "string" && value.trim().length >= 8;
}

export async function POST(request: Request) {
  let body: IssuerRequestBody;

  try {
    body = (await request.json()) as IssuerRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (!isValidName(body.name) || !isValidAge(body.age) || !isValidShippingAddress(body.shippingAddress)) {
    return NextResponse.json(
      { error: "Invalid identity fields. Provide valid name, age, and shippingAddress." },
      { status: 400 }
    );
  }

  const credentialSubject: CredentialSubject = {
    name: body.name.trim(),
    age: body.age,
    shippingAddress: body.shippingAddress.trim(),
  };

  const issuerWallet = ethers.Wallet.createRandom();
  const issuedAt = new Date().toISOString();
  const credentialPayload = {
    issuer: "Global AI Notary",
    issuedAt,
    credentialSubject,
  };
  const credentialMessage = JSON.stringify(credentialPayload);
  const issuerSignature = await issuerWallet.signMessage(credentialMessage);

  return NextResponse.json(
    {
      credential: credentialPayload,
      issuerSignature,
      issuerAddress: issuerWallet.address,
    },
    { status: 200 }
  );
}
