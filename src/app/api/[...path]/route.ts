import { NextRequest, NextResponse } from "next/server";
import { auth, body, failure, identity, Fault } from "@/lib/auth";
import { run, settings } from "@/lib/commerce";
import { inputs, Action } from "@/lib/tools";
import { db } from "@/lib/db";
import { chats } from "@/lib/schema";
import { desc, eq, and } from "drizzle-orm";
import { z } from "zod";
async function handle(req: NextRequest) {
  try {
    const path = req.nextUrl.pathname.slice(5);
    const post = req.method === "POST";
    const data = post ? await body(req) : {};
    if (
      post &&
      ["auth/login", "auth/signup", "auth/logout", "eval/token"].includes(path)
    )
      return await auth(path.split("/")[1], data);
    const { uid } = await identity(req);
    if (path === "profile")
      return NextResponse.json(
        await settings(uid, post ? { profile: data, reset: true } : undefined),
      );
    if (path === "conversations") {
      if (post) {
        // Active restrictions follow the shared cart until an explicit settings update.
        return NextResponse.json(
          (await db.insert(chats).values({ uid }).returning())[0],
        );
      }
      const id = req.nextUrl.searchParams.get("id");
      const rows = await db
        .select()
        .from(chats)
        .where(
          and(
            eq(chats.uid, uid),
            id ? eq(chats.id, z.uuid().parse(id)) : undefined,
          ),
        )
        .orderBy(desc(chats.created))
        .limit(20);
      return NextResponse.json(
        id
          ? rows[0]
            ? {
                id: rows[0].id,
                turns: rows[0].turns.map((t) => ({
                  ...t,
                  preview: !!t.preview,
                })),
              }
            : null
          : rows.map((c) => ({
              id: c.id,
              title: c.turns[0]?.content.slice(0, 34) ?? "New conversation",
            })),
      );
    }
    if (post && Object.hasOwn(inputs, path))
      return NextResponse.json(await run(uid, path as Action, data));
    throw new Fault("NOT_FOUND", "Unknown endpoint", 404);
  } catch (e) {
    return failure(e);
  }
}
export { handle as GET, handle as POST };
