import { NextResponse } from "next/server";
import { ethers } from "ethers";

type AuthBody = {
  intentMessage?: unknown;
  intentSignature?: unknown;
  userAddress?: unknown;
  govCredential?: {
    credentialData?: {
      name?: unknown;
      address?: unknown;
      birthday?: unknown;
      age?: unknown;
      gender?: unknown;
      issuedAt?: unknown;
      payloadHash?: unknown;
    };
    governmentSignature?: unknown;
    governmentAddress?: unknown;
  };
};

function isValidBody(body: AuthBody): body is {
  intentMessage: string;
  intentSignature: string;
  userAddress: string;
  govCredential: {
    credentialData: {
      name: string;
      address: string;
      birthday: string;
      age: number;
      gender: "female" | "male" | "non-binary" | "prefer-not-to-say";
      issuedAt: string;
      payloadHash: string;
    };
    governmentSignature: string;
    governmentAddress: string;
  };
} {
  const rawCredential = body.govCredential?.credentialData;

  return (
    typeof body.intentMessage === "string" &&
    body.intentMessage.length > 0 &&
    typeof body.intentSignature === "string" &&
    body.intentSignature.length > 0 &&
    typeof body.userAddress === "string" &&
    ethers.isAddress(body.userAddress) &&
    typeof rawCredential?.name === "string" &&
    rawCredential.name.length > 0 &&
    typeof rawCredential?.address === "string" &&
    rawCredential.address.length > 0 &&
    typeof rawCredential?.birthday === "string" &&
    rawCredential.birthday.length > 0 &&
    typeof rawCredential?.age === "number" &&
    Number.isFinite(rawCredential.age) &&
    (rawCredential.gender === "female" ||
      rawCredential.gender === "male" ||
      rawCredential.gender === "non-binary" ||
      rawCredential.gender === "prefer-not-to-say") &&
    typeof rawCredential?.issuedAt === "string" &&
    rawCredential.issuedAt.length > 0 &&
    typeof rawCredential?.payloadHash === "string" &&
    rawCredential.payloadHash.length > 0 &&
    typeof body.govCredential?.governmentSignature === "string" &&
    body.govCredential.governmentSignature.length > 0 &&
    typeof body.govCredential?.governmentAddress === "string" &&
    ethers.isAddress(body.govCredential.governmentAddress)
  );
}

export async function POST(request: Request) {
  let body: AuthBody;

  try {
    body = (await request.json()) as AuthBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  if (!isValidBody(body)) {
    return NextResponse.json(
      {
        error:
          "Invalid request body. Expected intentSignature, userAddress, and identity vault credential.",
      },
      { status: 400 }
    );
  }

  try {
    const recoveredIntentSigner = ethers.verifyMessage(
      body.intentMessage,
      body.intentSignature
    );
    const intentMatchesUser =
      recoveredIntentSigner.toLowerCase() === body.userAddress.toLowerCase();

    if (!intentMatchesUser) {
      return NextResponse.json(
        { error: "Unauthorized. Intent signature does not match user wallet." },
        { status: 401 }
      );
    }

    const serializedCredential = JSON.stringify(body.govCredential.credentialData);
    const recoveredGovernmentSigner = ethers.verifyMessage(
      serializedCredential,
      body.govCredential.governmentSignature
    );
    const governmentMatches =
      recoveredGovernmentSigner.toLowerCase() ===
      body.govCredential.governmentAddress.toLowerCase();

    if (!governmentMatches) {
      return NextResponse.json(
        { error: "Unauthorized. Identity vault credential signature verification failed." },
        { status: 401 }
      );
    }

    if (body.govCredential.credentialData.age < 18) {
      return NextResponse.json(
        { error: "Unauthorized. Holder age requirement not satisfied." },
        { status: 401 }
      );
    }

    const destinationAddress = body.govCredential.credentialData.address;

    return NextResponse.json(
      {
        message: `Authentication successful. Pizza dispatched to ${destinationAddress}.`,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unauthorized. Signature verification failed." },
      { status: 401 }
    );
  }
}
