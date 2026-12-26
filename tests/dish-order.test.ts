import { expect, it, vi } from "vitest";
import { dishOrder, prepareDish } from "../src/lib/dish-order";

const text = "order me food biryani under 500";
const order = { query: "biryani", budget: 499 };

it("recognizes single dishes and leaves complex instructions to the agent", () => {
  expect(dishOrder(text)).toEqual(order);
  expect(dishOrder("Order paneer tikka within ₹350")).toEqual({
    query: "paneer tikka",
    budget: 350,
  });
  for (const other of [
    "order food under 500",
    "order two biryanis under 500",
    "order rice without nuts under 500",
    "show biryani under 500",
  ])
    expect(dishOrder(other)).toBeUndefined();
});

it("selects an available dish under the cap and stops at the preview", async () => {
  const execute = vi
    .fn()
    .mockResolvedValueOnce({ cart: { items: [] } })
    .mockResolvedValueOnce({
      restaurants: [
        {
          available: false,
          dishes: [{ name: "Biryani", price: 199, dish_id: "closed" }],
        },
        {
          available: true,
          dishes: [
            { name: "Biryani", price: 500, dish_id: "expensive" },
            { name: "Veg Biryani", price: 299, dish_id: "ok" },
          ],
        },
      ],
    })
    .mockResolvedValueOnce({ cart: { total: 299 } })
    .mockResolvedValueOnce({ cart: { total: 299 } });
  expect(await prepareDish(order, execute, "Mumbai")).toBe("");
  expect(execute.mock.calls).toEqual([
    ["view_cart", {}],
    [
      "search_restaurants",
      { query: "biryani", dish_only: true, max_price: 499, sort: "rating" },
    ],
    ["add_to_cart", { dish_id: "ok", quantity: 1, budget: 499 }],
    ["preview_order", {}],
  ]);
});

it("does not add a duplicate on retry or preview a failed addition", async () => {
  const execute = vi.fn().mockResolvedValueOnce({ cart: { items: [{}] } });
  expect(await prepareDish(order, execute, "Mumbai")).toContain("already");
  expect(execute).toHaveBeenCalledTimes(1);
  execute
    .mockResolvedValueOnce({ cart: { items: [] } })
    .mockResolvedValueOnce({
      restaurants: [
        {
          available: true,
          dishes: [{ name: "Biryani", price: 199, dish_id: "ok" }],
        },
      ],
    })
    .mockResolvedValueOnce({ error: "Restaurant closed" });
  expect(await prepareDish(order, execute, "Mumbai")).toBe("Restaurant closed");
  expect(execute).toHaveBeenCalledTimes(4);
});
