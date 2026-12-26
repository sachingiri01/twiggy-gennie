import { and, eq, desc, inArray, sql } from "drizzle-orm";
import { db } from "./db";
import {
  users,
  restaurants,
  dishes,
  items,
  orders,
  quotes,
  type Limits,
} from "./schema";
import { allowed, open, travel, status, profile, type Profile } from "./rules";
import { inputs, output, type Action, type Cart, type Result } from "./tools";
import { Fault } from "./auth";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
function tighten(old: Limits, next: Limits): Limits {
  const diets = ["jain", "veg", "eggetarian", "nonveg"] as const;
  return {
    budget: Math.min(old.budget ?? 1000000, next.budget ?? 1000000),
    diet: diets.find((d) => d === old.diet || d === next.diet),
    allergens: [
      ...new Set([...(old.allergens ?? []), ...(next.allergens ?? [])]),
    ],
  };
}
async function lock(tx: Tx, uid: string) {
  const [u] = await tx
    .select()
    .from(users)
    .where(eq(users.id, uid))
    .for("update");
  if (!u) throw new Fault("UNAUTHORIZED", "Unknown account", 401);
  return u;
}
export function settings(
  uid: string,
  change?: { profile?: unknown; limits?: Limits; reset?: boolean },
) {
  return db.transaction(async (tx) => {
    const u = await lock(tx, uid);
    const p = change?.profile ? profile.parse(change.profile) : u.profile;
    const limits = change?.reset ? {} : tighten(u.limits, change?.limits ?? {});
    if (change)
      await tx
        .update(users)
        .set({ profile: p, limits, revision: u.revision + 1 })
        .where(eq(users.id, uid));
    return { email: u.email, profile: p, active: tighten(p, limits) };
  });
}
function unpack(o: typeof orders.$inferSelect) {
  return {
    order_id: o.id,
    state: o.state,
    created: o.created.toISOString(),
    cart: o.snapshot as Cart,
  };
}
async function history(tx: Tx, uid: string, id?: string, cancel = false) {
  const rows = await tx
    .select()
    .from(orders)
    .where(and(eq(orders.uid, uid), id ? eq(orders.id, id) : undefined))
    .orderBy(desc(orders.created))
    .limit(30);
  if (id && !rows.length) throw new Fault("NOT_FOUND", "Order not found", 404);
  for (const row of rows) {
    let state = status(row.created, row.state);
    if (cancel) {
      if (!["PLACED", "ACCEPTED"].includes(state))
        throw new Fault(
          "TOO_LATE",
          "Only placed or accepted orders can be cancelled",
        );
      state = "CANCELLED";
    }
    if (state !== row.state)
      await tx.update(orders).set({ state }).where(eq(orders.id, row.id));
    row.state = state;
  }
  return id ? { order: unpack(rows[0]) } : { orders: rows.map(unpack) };
}
type Filter = Partial<ReturnType<typeof inputs.get_menu.parse>>;
async function search(tx: Tx, uid: string, p: Profile, f: Filter) {
  const rows = await tx
    .select({ r: restaurants.data, d: dishes.data })
    .from(restaurants)
    .innerJoin(dishes, eq(restaurants.id, dishes.rid))
    .where(
      and(
        eq(restaurants.city, p.city),
        f.restaurant_id ? eq(restaurants.id, f.restaurant_id) : undefined,
      ),
    );
  const counts = new Map<string, number>();
  if (f.sort === "usual") {
    const previous = await tx
      .select({ snapshot: orders.snapshot })
      .from(orders)
      .where(and(eq(orders.uid, uid), sql`${orders.state} <> 'CANCELLED'`))
      .orderBy(desc(orders.created))
      .limit(30);
    for (const o of previous)
      for (const d of (o.snapshot as Cart).items)
        counts.set(d.id, (counts.get(d.id) ?? 0) + 1);
  }
  const matches = rows.filter(
    ({ r, d }) =>
      (!f.city || f.city === p.city) &&
      (f.restaurant_id || open(r)) &&
      allowed(d, p) &&
      d.price <= Math.min(p.budget, f.max_price ?? Infinity) &&
      r.rating >= (f.min_rating ?? 0) &&
      r.cuisine.toLowerCase().includes(f.cuisine?.toLowerCase() ?? "") &&
      (f.dish_only ? [d.name] : [r.name, d.name, r.cuisine]).some((s) =>
        s.toLowerCase().includes(f.query?.toLowerCase() ?? ""),
      ) &&
      d.spice_level >= (f.min_spice ?? 1) &&
      d.spice_level <= (f.max_spice ?? 5) &&
      d.prep_minutes + travel(r) <= (f.max_eta ?? Infinity),
  );
  function score({ r, d }: (typeof rows)[number]) {
    switch (f.sort) {
      case "usual":
        return counts.get(d.id) ?? 0;
      case "price":
        return -d.price;
      case "eta":
        return -travel(r) - d.prep_minutes;
      default:
        return r.rating + d.rating / 10;
    }
  }
  // Rank dish hits before restaurant-only matches so a restaurant named
  // after a dish cannot crowd the actual dish out of a limited result set.
  const query = f.query?.toLowerCase();
  const relevance = (name: string) =>
    query && name.toLowerCase().includes(query) ? 1 : 0;
  const result: NonNullable<Result["restaurants"]> = [];
  for (const { r, d } of matches
    .sort(
      (a, b) =>
        relevance(b.d.name) - relevance(a.d.name) || score(b) - score(a),
    )
    .slice(0, f.limit ?? (f.restaurant_id ? 25 : 10))) {
    let group = result.find((g) => g.restaurant_id === r.id);
    if (!group) {
      group = {
        restaurant_id: r.id,
        name: r.name,
        rating: r.rating,
        cuisine: r.cuisine,
        city: r.city,
        available: open(r),
        dishes: [],
      };
      result.push(group);
    }
    group.dishes.push({ ...d, dish_id: d.id, eta: travel(r) + d.prep_minutes });
  }
  return result.length
    ? { restaurants: result }
    : {
        error: "No matches within current restrictions and location",
        code: "NO_MATCH",
      };
}
async function calculate(
  tx: Tx,
  p: Profile,
  lines: Map<string, number>,
): Promise<Cart> {
  const rows = lines.size
    ? await tx
        .select({ d: dishes.data, r: restaurants.data })
        .from(dishes)
        .innerJoin(restaurants, eq(restaurants.id, dishes.rid))
        .where(inArray(dishes.id, [...lines.keys()]))
        .orderBy(dishes.id)
        .for("share")
    : [];
  if (rows.length !== lines.size)
    throw new Fault("INVALID_DISH", "Unknown dish");
  let warning: string | undefined;
  const food = rows.map(({ r, d }) => {
    if (r.city !== p.city || r.id !== rows[0].r.id)
      warning = "Choose one restaurant in your city";
    else if (!open(r)) warning = "Restaurant closed";
    else if (!allowed(d, p)) warning = "Diet or allergen conflict";
    return {
      ...d,
      dish_id: d.id,
      eta: d.prep_minutes + travel(r),
      quantity: lines.get(d.id)!,
    };
  });
  const total = food.reduce((s, d) => s + d.price * d.quantity, 0);
  if (total > p.budget) warning = "Over budget of INR " + p.budget;
  return {
    restaurant: rows[0]?.r.name ?? "",
    items: food,
    total,
    subtotal: total,
    fees: 0,
    eta: Math.max(0, ...food.map((d) => d.eta)),
    address: p.address,
    budget: p.budget,
    warning,
  };
}
type Args = Filter & {
  quantity?: number;
  dish_id?: string;
  confirmation_id?: string;
  order_id?: string;
};
export async function run(uid: string, name: Action, input: unknown) {
  const a: Args = inputs[name].parse(input);
  return db.transaction(async (tx) => {
    const u = await lock(tx, uid);
    if (name === "list_orders" || a.order_id)
      return output.parse(
        await history(tx, uid, a.order_id, name === "cancel_order"),
      );
    const limits = tighten(u.limits, a);
    const p = { ...u.profile, ...tighten(u.profile, limits) } as Profile;
    const changed =
      JSON.stringify(tighten(u.limits, {})) !== JSON.stringify(limits);
    async function invalidate() {
      await tx
        .update(users)
        .set({ limits, revision: u.revision + 1 })
        .where(eq(users.id, uid));
    }
    if (name === "search_restaurants" || name === "get_menu") {
      if (changed) await invalidate();
      return output.parse(await search(tx, uid, p, a));
    }
    const mine = eq(items.uid, uid);
    const lines = new Map(
      (await tx.select().from(items).where(mine)).map((i) => [
        i.dish,
        i.quantity,
      ]),
    );
    if (name === "clear_cart") lines.clear();
    if (a.dish_id) {
      const current = lines.get(a.dish_id) ?? 0;
      if (!current && name !== "add_to_cart")
        throw new Fault("MISSING", "Dish is not in cart");
      const quantity =
        name === "remove_from_cart"
          ? 0
          : a.quantity! + (name === "add_to_cart" ? current : 0);
      if (quantity > 50) throw new Fault("QUANTITY", "Maximum 50 portions");
      if (quantity) lines.set(a.dish_id, quantity);
      else lines.delete(a.dish_id);
    }
    const cart = await calculate(tx, p, lines);
    if (name === "view_cart") return output.parse({ cart });
    if (cart.warning && name !== "remove_from_cart")
      throw new Fault("CART_BLOCKED", cart.warning);
    if (a.dish_id || name === "clear_cart") {
      await tx.delete(items).where(mine);
      if (lines.size)
        await tx
          .insert(items)
          .values(
            [...lines].map(([dish, quantity]) => ({ uid, dish, quantity })),
          );
      await invalidate();
      return output.parse({ cart });
    }
    if (!lines.size) throw new Fault("EMPTY", "Cart is empty");
    const snapshot = JSON.stringify(cart);
    const large = cart.total > 2000;
    if (a.confirmation_id) {
      const [q] = await tx
        .select()
        .from(quotes)
        .where(and(eq(quotes.id, a.confirmation_id), eq(quotes.uid, uid)));
      if (
        !q ||
        Date.now() - q.created.getTime() >= 300000 ||
        q.snapshot !== snapshot ||
        q.revision !== u.revision
      )
        throw new Fault("STALE", "Invalid or expired preview", 409);
      await tx.delete(quotes).where(eq(quotes.id, q.id));
      if (name === "place_order") {
        if (large && q.stage !== 2)
          throw new Fault("SECOND_APPROVAL", "Confirm the large order first");
        const [o] = await tx
          .insert(orders)
          .values({ uid, snapshot: cart })
          .returning();
        await tx.delete(items).where(mine);
        await invalidate();
        return output.parse({ order: unpack(o) });
      }
      if (!large || q.stage !== 1)
        throw new Fault("INVALID_STAGE", "No extra confirmation required");
    }
    const [q] = await tx
      .insert(quotes)
      .values({
        uid,
        snapshot,
        revision: u.revision,
        stage: name === "preview_order" ? 1 : 2,
      })
      .returning();
    return output.parse({
      cart,
      confirmation_id: q.id,
      requires_extra_confirmation: large && q.stage === 1,
      expires_at: new Date(q.created.getTime() + 300000).toISOString(),
    });
  });
}
