import fs from "fs";
import path from "path";
import { parseEnv } from "./env.js";
import {
  apiRequest,
  type ApiResponse,
  isRateLimited,
  joinUrl,
  jsonBody,
} from "./http.js";
import { deliveryCode } from "./loginFlow.js";

export const LOCAL_AUTH_URL = "http://localhost:5312";

const EXTERNAL_DELIVERY_HEADER = "x-seamless-auth-delivery-mode";

export class OwnerCodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OwnerCodeError";
  }
}

// OWNER_EMAIL may list several addresses; the first is the one init asked for.
function firstAddress(value: string | undefined): string | undefined {
  return value
    ?.split(",")
    .map((address) => address.trim())
    .find(Boolean);
}

function composeFileOf(root: string): string {
  try {
    const config = JSON.parse(
      fs.readFileSync(path.join(root, "seamless.config.json"), "utf-8"),
    );
    const file = config?.docker?.composeFile;
    if (typeof file === "string" && file) return file;
  } catch {
    // No config, or not JSON: fall back to the name init always writes.
  }
  return "docker-compose.yml";
}

/**
 * The owner address init wrote to auth/.env. Projects scaffolded before that file
 * existed for --auth=docker have it inline in the compose file's auth service.
 */
export function findOwnerEmail(root: string): string | undefined {
  const envPath = path.join(root, "auth", ".env");
  if (fs.existsSync(envPath)) {
    const fromEnv = firstAddress(parseEnv(envPath).OWNER_EMAIL);
    if (fromEnv) return fromEnv;
  }

  const composePath = path.join(root, composeFileOf(root));
  if (fs.existsSync(composePath)) {
    const match = /^\s*OWNER_EMAIL:\s*(?:"([^"]*)"|(\S+))\s*$/m.exec(
      fs.readFileSync(composePath, "utf-8"),
    );
    return firstAddress(match?.[1] ?? match?.[2]);
  }

  return undefined;
}

export interface WaitOptions {
  timeoutMs?: number;
  intervalMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  onWaiting?: () => void;
}

async function isHealthy(authUrl: string): Promise<boolean> {
  try {
    const res = await fetch(joinUrl(authUrl, "/health/status"));
    return res.ok;
  } catch {
    return false;
  }
}

export async function waitForAuthServer(
  authUrl: string,
  opts: WaitOptions = {},
): Promise<void> {
  const now = opts.now ?? (() => Date.now());
  const sleep =
    opts.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const deadline = now() + (opts.timeoutMs ?? 120_000);
  const interval = opts.intervalMs ?? 2_000;

  if (await isHealthy(authUrl)) return;
  opts.onWaiting?.();

  while (now() < deadline) {
    await sleep(interval);
    if (await isHealthy(authUrl)) return;
  }

  throw new OwnerCodeError(
    `The auth server at ${authUrl} did not come up. Start the stack with docker compose up, then run this again.`,
  );
}

async function send(
  authUrl: string,
  email: string,
  path: string,
  init: RequestInit,
): Promise<ApiResponse<Record<string, unknown>>> {
  let res;
  try {
    res = await apiRequest<Record<string, unknown>>(joinUrl(authUrl, path), init);
  } catch {
    throw new OwnerCodeError(`Could not reach the auth server at ${authUrl}.`);
  }

  if (isRateLimited(res)) {
    throw new OwnerCodeError(
      "The auth server is rate limiting code requests. Wait a few minutes and try again.",
    );
  }
  if (res.status === 400) {
    throw new OwnerCodeError(`"${email}" is not a valid email address.`);
  }
  if (!res.ok) {
    throw new OwnerCodeError(`The auth server refused the request (${res.status}).`);
  }
  return res;
}

function preAuthToken(data: Record<string, unknown> | null): string | undefined {
  const token = data?.token;
  return typeof token === "string" && token ? token : undefined;
}

/**
 * Issues a fresh email code for the address, with external delivery so it comes back
 * in the response.
 *
 * The auth server keeps one email code per account, so this code replaces whatever
 * the browser's own registration or sign-in sent and is accepted on that page. For an
 * address with no account yet, or one not yet verified, registration issues it and
 * creates the account, which is what grants the owner its admin role.
 *
 * From auth API 0.24.0, registration answers an address whose account is already
 * verified as a new sign-up with no code, so the same email is then signed in instead
 * and the code comes from the sign-in code route.
 */
export async function requestOwnerCode(
  authUrl: string,
  email: string,
): Promise<string> {
  const external = { [EXTERNAL_DELIVERY_HEADER]: "external" };

  const registered = await send(
    authUrl,
    email,
    "/registration/register",
    jsonBody("POST", { email }, external),
  );
  const registrationCode = deliveryCode(registered.data);
  if (registrationCode) return registrationCode;

  // `/login` answers every address with a pre-auth token, a decoy one when there is no
  // verified account, and a decoy is sent no code. So a missing code below means the
  // server withheld it or there is no account to sign in, never a wrong guess at which.
  const started = await send(
    authUrl,
    email,
    "/login",
    jsonBody("POST", { identifier: email }),
  );
  const token = preAuthToken(started.data);
  const sent = token
    ? await send(authUrl, email, "/otp/generate-login-email-otp", {
        method: "POST",
        headers: { ...external, Authorization: `Bearer ${token}` },
      })
    : undefined;
  const code = sent ? deliveryCode(sent.data) : undefined;
  if (!code) {
    throw new OwnerCodeError(
      "The auth server did not return the code. It returns codes only outside production with ALLOW_UNCREDENTIALED_DELIVERY_SECRETS=true, which seamless init sets.",
    );
  }
  return code;
}
