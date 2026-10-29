import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const JWT_SECRET = process.env.JWT_SECRET || "fallback-secret-for-dev-only-change-in-prod";
const encodedKey = new TextEncoder().encode(JWT_SECRET);

// Ephemeral Server Boot Instance ID: unique per server lifecycle.
// When the server process terminates or computer shuts down, this ID is lost.
// Upon reboot/restart, a new ID is generated, automatically invalidating all prior sessions.
declare global {
  // eslint-disable-next-line no-var
  var __SERVER_BOOT_INSTANCE_ID: string | undefined;
}

if (!globalThis.__SERVER_BOOT_INSTANCE_ID) {
  globalThis.__SERVER_BOOT_INSTANCE_ID = `boot_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
}

export const SERVER_BOOT_INSTANCE_ID = globalThis.__SERVER_BOOT_INSTANCE_ID;

export interface TokenPayload {
  userId: string;
  name: string;
  email: string;
  role: "admin" | "teacher";
  assignedSessions?: string[];
  bootInstanceId?: string;
}

export async function signAuthToken(payload: TokenPayload): Promise<string> {
  return new SignJWT({
    ...payload,
    bootInstanceId: SERVER_BOOT_INSTANCE_ID,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(encodedKey);
}

export async function verifyAuthToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, encodedKey, {
      algorithms: ["HS256"],
    });
    const tokenData = payload as unknown as TokenPayload;

    // Strict Server Boot Instance check:
    // If the server was stopped, restarted, or computer was powered off,
    // the boot instance ID won't match, instantly logging out the user.
    if (tokenData.bootInstanceId && tokenData.bootInstanceId !== SERVER_BOOT_INSTANCE_ID) {
      return null;
    }

    return tokenData;
  } catch (err) {
    return null;
  }
}

export async function getSessionUser(): Promise<TokenPayload | null> {
  const cookieStore = cookies();
  const token = cookieStore.get("tec_auth_token")?.value;
  if (!token) return null;
  return verifyAuthToken(token);
}
