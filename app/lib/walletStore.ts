import fs from "fs";
import path from "path";

export type WalletData = Record<string, string>;

const walletFilePath = path.join(process.cwd(), "wallet-data.json");

function ensureWalletFile() {
  if (!fs.existsSync(walletFilePath)) {
    fs.writeFileSync(walletFilePath, JSON.stringify({}, null, 2), "utf8");
  }
}

export function readWallet(): WalletData {
  ensureWalletFile();
  try {
    const raw = fs.readFileSync(walletFilePath, "utf8");
    return JSON.parse(raw) as WalletData;
  } catch {
    return {};
  }
}

export function writeWallet(data: WalletData): WalletData {
  fs.writeFileSync(walletFilePath, JSON.stringify(data, null, 2), "utf8");
  return data;
}

export function updateWallet(entry: WalletData): WalletData {
  const existing = readWallet();
  return writeWallet({ ...existing, ...entry });
}

export function verifyDetail(key: string, value: string): boolean {
  const wallet = readWallet();
  return wallet[key] === value;
}
