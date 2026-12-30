import crypto from "crypto";
import { cookies } from "next/headers";

export const VIEW_AS_COOKIE_NAME = "se_view_as";
const VIEW_AS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface ViewAsPayload {
  targetUserId: string;
  issuedAt: number;
  exp: number;
}

function getSigningSecret(): string | null {
  return process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || null;
}

function signData(encodedPayload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(encodedPayload).digest("base64url");
}

export function createViewAsToken(targetUserId: string): string | null {
  const secret = getSigningSecret();
  if (!secret) return null;

  const now = Date.now();
  const payload: ViewAsPayload = {
    targetUserId,
    issuedAt: now,
    exp: now + VIEW_AS_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = signData(encodedPayload, secret);
  return `${encodedPayload}.${signature}`;
}

export function verifyViewAsToken(token?: string | null): ViewAsPayload | null {
  if (!token) return null;
  const secret = getSigningSecret();
  if (!secret) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = signData(encodedPayload, secret);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (providedBuf.length !== expectedBuf.length) {
    return null;
  }

  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    ) as Partial<ViewAsPayload>;

    if (
      typeof parsed.targetUserId !== "string" ||
      !parsed.targetUserId.trim() ||
      typeof parsed.exp !== "number" ||
      Date.now() > parsed.exp
    ) {
      return null;
    }

    return {
      targetUserId: parsed.targetUserId.trim(),
      issuedAt: typeof parsed.issuedAt === "number" ? parsed.issuedAt : Date.now(),
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export async function readVerifiedViewAsCookie(): Promise<ViewAsPayload | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(VIEW_AS_COOKIE_NAME)?.value;
    return verifyViewAsToken(raw);
  } catch {
    return null;
  }
}

export async function setViewAsCookie(targetUserId: string): Promise<boolean> {
  const token = createViewAsToken(targetUserId);
  if (!token) return false;

  const cookieStore = await cookies();
  cookieStore.set(VIEW_AS_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: Math.floor(VIEW_AS_TTL_MS / 1000),
  });
  return true;
}

export async function clearViewAsCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(VIEW_AS_COOKIE_NAME);
}
