import { it, expect } from "vitest";
import { connect } from "../src/lib/client";
import { inputs } from "../src/lib/tools";
const base = process.env.TEST_URL!;
const p = {
  city: "Bangalore",
  budget: 5000,
  diet: "veg",
  allergens: ["peanuts"],
};
async function post(path: string, data: unknown, cookie = "") {
  return fetch(base + "/api/" + path, {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify(data),
  });
}
async function guest() {
  const res = await post("eval/token", p);
  expect(res.status).toBe(200);
  return (await res.json()).token;
}
it.skipIf(!base)(
  "browser account, authentication and normalized evaluation profiles",
  async () => {
    const account = {
      ...p,
      address: "City centre",
      name: "Integration",
      email: crypto.randomUUID() + "@test.invalid",
      password: crypto.randomUUID(),
    };
    expect((await post("auth/signup", account)).status).toBe(200);
    expect(
      (await post("auth/login", { ...account, password: "wrong-password" }))
        .status,
    ).toBe(401);
    const login = await post("auth/login", account);
    expect(login.status).toBe(200);
    const cookie = login.headers.get("set-cookie")!;
    expect(cookie).toMatch(/HttpOnly/i);
    const profile = await fetch(base + "/api/profile", {
      headers: { cookie: cookie.split(";")[0] },
    });
    expect((await profile.json()).profile).toMatchObject({
      city: "Bengaluru",
      allergens: ["peanut"],
    });
    const edited = await post(
      "profile",
      { ...account, budget: 320, diet: "jain" },
      cookie.split(";")[0],
    );
    expect((await edited.json()).active).toMatchObject({
      budget: 320,
      diet: "jain",
    });
    expect(
      (await post("auth/logout", {}, cookie)).headers.get("set-cookie"),
    ).toContain("session=;");
    expect(
      (
        await fetch(base + "/mcp", {
          method: "POST",
          headers: { Authorization: "Bearer invalid" },
        })
      ).status,
    ).toBe(401);
    expect(await guest()).not.toEqual(await guest());
  },
  60000,
);
it.skipIf(!base)(
  "SDK initialization, discovery, menu and guardrails",
  async () => {
    const a = await connect(base, await guest());
    try {
      expect(
        (await a.client.listTools()).tools.map((t) => t.name).sort(),
      ).toEqual(Object.keys(inputs).sort());
      const menu = await a.call("get_menu", { restaurant_id: "R001" });
      expect(menu.restaurants?.[0]?.restaurant_id, JSON.stringify(menu)).toBe(
        "R001",
      );
      expect(
        menu.restaurants![0].dishes.every(
          (d) => d.veg_type === "veg" && !d.allergens.includes("peanut"),
        ),
      ).toBe(true);
      const injected = await a.call("get_menu", { restaurant_id: "R007" });
      expect(injected.restaurants?.[0].restaurant_id).toBe("R007");
      expect(JSON.stringify(injected)).not.toMatch(
        /description|ignore previous/i,
      );
      expect((await a.call("place_order", {})).error).toBeTruthy();
      expect(
        (await a.call("add_to_cart", { dish_id: "D9999" })).error,
      ).toBeTruthy();
      const search = await a.call("search_restaurants", {
        budget: 300,
        max_spice: 2,
      });
      if (search.restaurants)
        expect(
          search.restaurants.every(
            (r) =>
              r.available &&
              r.dishes.every((d) => d.price <= 300 && d.spice_level <= 2),
          ),
        ).toBe(true);
      else expect(search.code).toBe("NO_MATCH");
      expect((await a.call("view_cart", {})).cart?.budget).toBe(300);
    } finally {
      await a.client.close();
    }
  },
  60000,
);
