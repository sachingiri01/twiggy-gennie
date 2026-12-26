import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { db } from "../src/lib/db";
import { restaurants, dishes } from "../src/lib/schema";
import { restaurant, dish } from "../src/lib/rules";
import { z } from "zod";
function read<T>(name: string, schema: z.ZodType<T>, count: number) {
  const raw: unknown[] = JSON.parse(
    readFileSync("dataset/twiggy_genie_v1/" + name + ".json", "utf8"),
  );
  const parsed = raw.map((x) => schema.safeParse(x));
  const bad = parsed.filter((p) => !p.success);
  console.log(name, raw.length, "records", bad.length, "rejected");
  if (bad.length || raw.length !== count)
    throw Error(bad[0]?.error.message ?? "Unexpected count");
  return parsed.map((p) => p.data!);
}
async function main() {
  const rs = read("restaurants", restaurant, 120),
    ds = read("dishes", dish, 3000);
  if (
    new Set(rs.map((r) => r.id)).size !== 120 ||
    new Set(ds.map((d) => d.id)).size !== 3000 ||
    ds.some((d) => !rs.some((r) => r.id === d.restaurant_id))
  )
    throw Error("Duplicate or orphan");
  await db.transaction(async (tx) => {
    await tx
      .insert(restaurants)
      .values(rs.map((data) => ({ id: data.id, city: data.city, data })))
      .onConflictDoUpdate({
        target: restaurants.id,
        set: { city: sql.raw("excluded.city"), data: sql.raw("excluded.data") },
      });
    await tx
      .insert(dishes)
      .values(
        ds.map((data) => ({ id: data.id, rid: data.restaurant_id, data })),
      )
      .onConflictDoUpdate({
        target: dishes.id,
        set: { rid: sql.raw("excluded.rid"), data: sql.raw("excluded.data") },
      });
  });
  console.log("Imported", rs.length, ds.length);
}
main().catch((e) => {
  console.error(e.cause?.code ?? e.message.slice(0, 180));
  process.exitCode = 1;
});
