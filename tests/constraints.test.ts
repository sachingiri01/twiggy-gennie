import { expect, it } from "vitest";
import { constraints } from "../src/lib/constraints";
it("extracts budget, allergies and diet independently of Gemini", () => {
  expect(
    constraints("Find vegetarian food under ₹300, no peanuts"),
  ).toMatchObject({ budget: 300, diet: "veg", allergens: ["peanut"] });
  expect(constraints("hey i want book somethign undr 300").budget).toBe(300);
  expect(constraints("under 30 minutes").budget).toBeUndefined();
  expect(
    constraints("Bhai kuch spicy veg khana suggest karo 300 ke andar"),
  ).toMatchObject({ budget: 300, diet: "veg" });
  expect(constraints("Peanuts bilkul nahi chahiye").allergens).toEqual([
    "peanut",
  ]);
  expect(constraints("non-veg dinner without dairy").diet).toBeUndefined();
});
