import { NextResponse } from "next/server";
import { ethers } from "ethers";

type CredentialPayload = {
  issuer?: unknown;
  issuedAt?: unknown;
  credentialSubject?: {
    name?: unknown;
    age?: unknown;
    shippingAddress?: unknown;
  };
};

type AuthBody = {
  message?: unknown;
  actionSignature?: unknown;
  address?: unknown;
  credential?: {
    credential?: CredentialPayload;
    issuerSignature?: unknown;
    issuerAddress?: unknown;
  };
};

function isValidBody(body: AuthBody): body is {
  message: string;
  actionSignature: string;
  address: string;
  credential: {
    credential: {
      issuer: string;
      issuedAt: string;
      credentialSubject: {
        name: string;
        age: number;
        shippingAddress: string;
      };
    };
    issuerSignature: string;
    issuerAddress: string;
  };
} {
  const rawCredential = body.credential?.credential;
  const rawSubject = rawCredential?.credentialSubject;

  return (
    typeof body.message === "string" &&
    body.message.length > 0 &&
    typeof body.actionSignature === "string" &&
    body.actionSignature.length > 0 &&
    typeof body.address === "string" &&
    ethers.isAddress(body.address) &&
    typeof rawCredential?.issuer === "string" &&
    rawCredential.issuer.length > 0 &&
    typeof rawCredential?.issuedAt === "string" &&
    rawCredential.issuedAt.length > 0 &&
    typeof rawSubject?.name === "string" &&
    rawSubject.name.length > 0 &&
    typeof rawSubject?.age === "number" &&
    Number.isFinite(rawSubject.age) &&
    typeof rawSubject?.shippingAddress === "string" &&
    rawSubject.shippingAddress.length > 0 &&
    typeof body.credential?.issuerSignature === "string" &&
    body.credential.issuerSignature.length > 0 &&
    typeof body.credential?.issuerAddress === "string" &&
    ethers.isAddress(body.credential.issuerAddress)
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
          "Invalid request body. Expected message, actionSignature, address, and credential.",
      },
      { status: 400 }
    );
  }

  try {
    const recoveredActionSigner = ethers.verifyMessage(
      body.message,
      body.actionSignature
    );
    const actionSignerMatches =
      recoveredActionSigner.toLowerCase() === body.address.toLowerCase();

    if (!actionSignerMatches) {
      return NextResponse.json(
        { error: "Unauthorized. Action signature does not match user wallet." },
        { status: 401 }
      );
    }

    const credentialMessage = JSON.stringify(body.credential.credential);
    const recoveredIssuer = ethers.verifyMessage(
      credentialMessage,
      body.credential.issuerSignature
    );
    const issuerMatches =
      recoveredIssuer.toLowerCase() === body.credential.issuerAddress.toLowerCase();

    if (!issuerMatches) {
      return NextResponse.json(
        { error: "Unauthorized. Credential signature is not from trusted issuer." },
        { status: 401 }
      );
    }

    const destinationAddress =
      body.credential.credential.credentialSubject.shippingAddress;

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
