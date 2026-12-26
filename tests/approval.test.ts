import { it, expect } from "vitest";
import { connect } from "../src/lib/client";
const base = process.env.TEST_URL!;
it.skipIf(!base)(
  "real chat streams, consent boundary and authenticated SSE",
  async (context) => {
    async function send(path: string, data: unknown, token = "") {
      return fetch(base + "/api/" + path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify(data),
      });
    }
    const { token } = await (
      await send("eval/token", {
        city: "Bangalore",
        diet: "nonveg",
        allergens: [],
        budget: 8000,
      })
    ).json();
    const { id } = await (await send("conversations", {}, token)).json();
    let version = 0;
    async function chat(text: string) {
      const response = await send("chat", { text, version, id }, token);
      expect(response.ok).toBe(true);
      const trace = (await response.text())
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line));
      expect(trace.at(-1).saved).toBe(true);
      version += 2;
      return trace;
    }
    const first = await chat("View cart");
    expect(first.find((e) => e.status === "completed")?.result.cart.total).toBe(
      0,
    );
    const a = await connect(base, token);
    try {
      const available = await a.call("search_restaurants", {
        min_rating: 3,
        limit: 20,
      });
      if (!available.restaurants)
        context.skip("No open restaurant at current IST time");
      const d = available.restaurants![0].dishes[0];
      const dish_id = d.id;
      const quantity = Math.floor(2000 / d.price) + 1;
      expect(
        (await a.call("add_to_cart", { dish_id, quantity })).cart?.total,
      ).toBeGreaterThan(2000);
      expect((await chat("Preview order")).at(-1).preview).toBe(true);
      expect((await a.call("list_orders", {})).orders).toHaveLength(0);
      const no = await chat("No");
      expect(no.at(-1).preview).toBe(false);
      await chat("Preview order");
      const unrelated = await chat("View cart");
      expect(unrelated.at(-1).preview).toBe(false);
      expect((await a.call("list_orders", {})).orders).toHaveLength(0);
      await chat("Preview order");
      const next = await chat("Yes, place the order");
      expect(next.at(-1).preview).toBe(true);
      expect((await a.call("list_orders", {})).orders).toHaveLength(0);
      const final = await chat("Confirm");
      const order_id = final.at(-1).order;
      expect(order_id).toBeTruthy();
      expect(
        (
          await send(
            "chat",
            { text: "Confirm", version: version - 2, id },
            token,
          )
        ).status,
      ).toBe(409);
      const stream = await fetch(base + "/api/track/" + order_id, {
        headers: { Authorization: "Bearer " + token },
      });
      const reader = stream.body!.getReader();
      expect(new TextDecoder().decode((await reader.read()).value)).toContain(
        order_id,
      );
      await reader.cancel();
      expect(
        (await a.call("track_order", { order_id })).order?.cart.total,
      ).toBe(d.price * quantity);
      expect((await a.call("cancel_order", { order_id })).order?.state).toBe(
        "CANCELLED",
      );
    } finally {
      await a.client.close();
    }
  },
  150000,
);
