import { NextResponse } from "next/server";
import { ethers } from "ethers";
import { z } from "zod";

const identityVaultIssueSchema = z.object({
  name: z.string().trim().min(2),
  address: z.string().trim().min(8),
  birthday: z.string().date(),
  gender: z.enum(["female", "male", "non-binary", "prefer-not-to-say"]),
});

function calculateAgeFromBirthday(birthday: string): number {
  const date = new Date(`${birthday}T00:00:00.000Z`);
  const now = new Date();
  let age = now.getUTCFullYear() - date.getUTCFullYear();
  const monthDelta = now.getUTCMonth() - date.getUTCMonth();
  const dayDelta = now.getUTCDate() - date.getUTCDate();
  if (monthDelta < 0 || (monthDelta === 0 && dayDelta < 0)) {
    age -= 1;
  }
  return age;
}

function isValidBirthdayBounds(birthday: string): boolean {
  const date = new Date(`${birthday}T00:00:00.000Z`);
  const now = new Date();
  if (Number.isNaN(date.getTime()) || date > now) {
    return false;
  }
  const age = calculateAgeFromBirthday(birthday);
  return age >= 0 && age <= 120;
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = identityVaultIssueSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          "Invalid identity details. Provide name, address, birthday (YYYY-MM-DD), and gender.",
      },
      { status: 400 }
    );
  }
  if (!isValidBirthdayBounds(parsed.data.birthday)) {
    return NextResponse.json(
      { error: "Invalid birthday. Date cannot be in the future and age must be <= 120." },
      { status: 400 }
    );
  }

  const calculatedAge = calculateAgeFromBirthday(parsed.data.birthday);

  const credentialData = {
    name: parsed.data.name,
    address: parsed.data.address,
    birthday: parsed.data.birthday,
    age: calculatedAge,
    gender: parsed.data.gender,
    issuedAt: new Date().toISOString(),
  };

  const payloadHash = ethers.keccak256(ethers.toUtf8Bytes(JSON.stringify(credentialData)));
  const dataToSign = JSON.stringify({ ...credentialData, payloadHash });

  const governmentWallet = ethers.Wallet.createRandom();
  const governmentSignature = await governmentWallet.signMessage(dataToSign);

  return NextResponse.json(
    {
      credentialData: {
        ...credentialData,
        payloadHash,
      },
      governmentSignature,
      governmentAddress: governmentWallet.address,
    },
    { status: 200 }
  );
}
