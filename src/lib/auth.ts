import { SignJWT, jwtVerify } from "jose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { compare, hash } from "bcryptjs";
import { db } from "./db";
import { users } from "./schema";
import { profile } from "./rules";
import { eq, and, isNull, gt, count } from "drizzle-orm";
export class Fault extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function failure(e: unknown) {
  const f =
    e instanceof Fault
      ? e
      : e instanceof z.ZodError
        ? new Fault(
            "INVALID_INPUT",
            e.issues.map((x) => x.path.join(".") + " " + x.message).join(", "),
          )
        : new Fault(
            "SERVICE_ERROR",
            "Service unavailable. Please try again.",
            503,
          );
  return NextResponse.json(
    { code: f.code, error: f.message },
    { status: f.status },
  );
}
function key() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32)
    throw new Fault("CONFIG", "Configure JWT_SECRET with 32+ characters", 503);
  return new TextEncoder().encode(secret);
}
export function sign(uid: string) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(uid)
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(key());
}
export async function identity(req: NextRequest, bearer = false) {
  const header = req.headers.get("authorization");
  const token =
    header?.match(/^Bearer (.+)$/i)?.[1] ??
    (!header && !bearer ? req.cookies.get("session")?.value : undefined);
  if (token)
    try {
      return {
        uid: z
          .uuid()
          .parse(
            (
              await jwtVerify(token, key(), {
                algorithms: ["HS256"],
                requiredClaims: ["exp"],
              })
            ).payload.sub,
          ),
        token,
      };
    } catch {}
  throw new Fault("UNAUTHORIZED", "Sign in again", 401);
}
export async function body(req: NextRequest, max = 12000) {
  if (
    req.headers.get("origin") &&
    new URL(req.headers.get("origin")!).host !== req.headers.get("host")
  )
    throw new Fault("ORIGIN", "Origin rejected", 403);
  const raw = await req.text();
  if (raw.length > max) throw new Fault("SIZE", "Request too large", 413);
  try {
    return JSON.parse(raw);
  } catch {
    throw new Fault("INVALID_JSON", "Expected JSON");
  }
}
const credentials = z.object({
  email: z.email().max(200).toLowerCase(),
  password: z
    .string()
    .min(8)
    .max(72)
    .refine((v) => Buffer.byteLength(v) <= 72),
});
export async function auth(action: string, input: unknown) {
  if (action === "logout") {
    const r = NextResponse.json({ ok: true });
    r.cookies.delete("session");
    return r;
  }
  key();
  if (action === "token") {
    const p = profile
      .omit({ name: true, address: true })
      .extend({ budget: profile.shape.budget.default(2000) })
      .parse(input);
    const [usage] = await db
      .select({ n: count() })
      .from(users)
      .where(
        and(
          isNull(users.hash),
          gt(users.created, new Date(Date.now() - 60000)),
        ),
      );
    if (usage.n >= 120) throw new Fault("RATE", "Try again in a minute", 429);
    const [u] = await db
      .insert(users)
      .values({
        email: crypto.randomUUID() + "@eval.invalid",
        profile: { ...p, name: "Guest", address: p.city + " centre" },
      })
      .returning();
    return NextResponse.json({ token: await sign(u.id) });
  }
  const { email, password } = credentials.parse(input);
  let uid: string;
  if (action === "signup") {
    const [u] = await db
      .insert(users)
      .values({
        email,
        hash: await hash(password, 12),
        profile: profile.parse(input),
      })
      .onConflictDoNothing()
      .returning();
    if (!u) throw new Fault("DUPLICATE", "Email already registered", 409);
    uid = u.id;
  } else {
    const [u] = await db.select().from(users).where(eq(users.email, email));
    if (!u?.hash || !(await compare(password, u.hash)))
      throw new Fault("CREDENTIALS", "Check your email and password", 401);
    uid = u.id;
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set("session", await sign(uid), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 86400,
    path: "/",
  });
  return res;
}
