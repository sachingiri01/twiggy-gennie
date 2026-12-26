import assert from "node:assert/strict";
import { connect } from "../src/lib/client";
import { inputs } from "../src/lib/tools";

async function smoke() {
  const base = process.env.NEXT_PUBLIC_APP_URL!;
  const profile = {
    city: "Bangalore",
    allergens: ["peanuts"],
    diet: "veg",
    budget: 500,
  };
  const response = await fetch(new URL("/api/eval/token", base), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });
  assert.equal(response.status, 200, "Guest token request failed");
  const { token } = await response.json();
  assert.equal(typeof token, "string");
  const mcp = await connect(base, token);
  try {
    const { tools } = await mcp.client.listTools();
    assert.deepEqual(
      tools.map((t) => t.name).sort(),
      Object.keys(inputs).sort(),
    );
    const menu = await mcp.call("get_menu", { restaurant_id: "R007" });
    assert.equal(menu.restaurants?.[0].restaurant_id, "R007");
    assert.ok(!JSON.stringify(menu).includes("description"));
    const cart = await mcp.call("view_cart", {});
    assert.equal(cart.cart?.total, 0);
    console.log("Guest authentication, SDK discovery, R007 and cart passed");
  } finally {
    await mcp.client.close();
  }
}
smoke().catch(() => {
  console.error("Smoke check failed. Check the origin, credentials and seed.");
  process.exitCode = 1;
});

