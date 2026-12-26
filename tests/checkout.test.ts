import { it, expect, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "../src/lib/db";
import { users, quotes } from "../src/lib/schema";
import { run, settings } from "../src/lib/commerce";
const clock = vi.hoisted(() => ({ closed: false }));
vi.mock("../src/lib/rules", async (original) => {
  const rules = await original<typeof import("../src/lib/rules")>();
  return {
    ...rules,
    open: (r: Parameters<typeof rules.open>[0]) =>
      !clock.closed && rules.open(r, Date.parse("2026-06-15T14:30:00Z")),
  };
});
it.skipIf(!process.env.TEST_URL)(
  "Neon cart ownership, stale quotes, large order and concurrent consumption",
  async () => {
    const profile = {
      name: "Test",
      address: "Centre",
      budget: 10000,
      diet: "nonveg" as const,
      allergens: [],
      city: "Bengaluru",
    };
    const [one, two] = await db
      .insert(users)
      .values(
        [1, 2].map(() => ({
          email: crypto.randomUUID() + "@test.invalid",
          profile,
        })),
      )
      .returning();
    const uid = one.id;
    const result = await run(uid, "search_restaurants", {
      min_rating: 4,
      min_spice: 1,
      max_price: 500,
    });
    const d = result.restaurants![0].dishes[0];
    expect(d.price).toBeLessThanOrEqual(500);
    const item = { dish_id: d.id };
    await run(uid, "add_to_cart", item);
    expect((await run(two.id, "view_cart", {})).cart?.total).toBe(0);
    const preview = async () => ({
      confirmation_id: (await run(uid, "preview_order", {})).confirmation_id!,
    });
    const old = await preview();
    await run(uid, "update_cart_item", { ...item, quantity: 2 });
    await expect(run(uid, "place_order", old)).rejects.toThrow();
    await run(uid, "remove_from_cart", item);
    expect((await run(uid, "view_cart", {})).cart?.total).toBe(0);
    await run(uid, "add_to_cart", item);
    const expired = await preview();
    await db
      .update(quotes)
      .set({ created: new Date(0) })
      .where(eq(quotes.id, expired.confirmation_id));
    await expect(run(uid, "place_order", expired)).rejects.toThrow();
    const before = await preview();
    clock.closed = true;
    await expect(run(uid, "place_order", before)).rejects.toThrow("closed");
    clock.closed = false;
    await settings(uid, { profile: { ...profile, budget: d.price } });
    await expect(run(uid, "place_order", before)).rejects.toThrow();
    await expect(run(uid, "add_to_cart", item)).rejects.toThrow("budget");
    await settings(uid, { profile });
    await run(two.id, "add_to_cart", item);
    const quantity = Math.floor(2000 / d.price) + 1;
    await run(uid, "update_cart_item", { ...item, quantity });
    const first = await preview();
    await expect(run(two.id, "place_order", first)).rejects.toThrow();
    await expect(run(uid, "place_order", first)).rejects.toThrow("large");
    const second = await run(uid, "confirm_large_order", first);
    const submit = () =>
      run(uid, "place_order", { confirmation_id: second.confirmation_id });
    const both = await Promise.allSettled([submit(), submit()]);
    expect(both.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    await expect(submit()).rejects.toThrow();
    const history = (await run(uid, "list_orders", {})).orders!;
    expect(history).toHaveLength(1);
    const order = { order_id: history[0].order_id };
    await expect(run(two.id, "track_order", order)).rejects.toThrow();
    expect((await run(uid, "cancel_order", order)).order?.state).toBe(
      "CANCELLED",
    );
  },
  120000,
);
