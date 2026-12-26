import { z } from "zod";
import { dish, restaurant, city, diet, money, allergens } from "./rules";
const filters = {
  query: z.string().trim().max(100).optional(),
  dish_only: z.boolean().optional(),
  cuisine: z.string().max(60).optional(),
  city: city.optional(),
  diet: diet.optional(),
  allergens: allergens.optional(),
  max_price: money.optional(),
  budget: money.optional(),
  min_rating: restaurant.shape.rating.optional(),
  min_spice: dish.shape.spice_level.optional(),
  max_spice: dish.shape.spice_level.optional(),
  max_eta: money.optional(),
  sort: z.enum(["rating", "price", "eta", "usual"]).optional(),
  limit: z.number().int().min(1).max(50).optional(),
};
const item = { dish_id: dish.shape.id },
  qty = { ...item, quantity: z.number().int().min(1).max(50) };
const order = { order_id: z.uuid() },
  confirm = { confirmation_id: z.uuid() };
export const inputs = {
  search_restaurants: z.strictObject(filters),
  get_menu: z.strictObject({ ...filters, restaurant_id: restaurant.shape.id }),
  add_to_cart: z.strictObject({
    ...qty,
    quantity: qty.quantity.default(1),
    budget: money.optional(),
    allergens: allergens.optional(),
    diet: diet.optional(),
  }),
  update_cart_item: z.strictObject(qty),
  remove_from_cart: z.strictObject(item),
  clear_cart: z.strictObject({}),
  view_cart: z.strictObject({}),
  preview_order: z.strictObject({}),
  confirm_large_order: z.strictObject(confirm),
  place_order: z.strictObject(confirm),
  track_order: z.strictObject(order),
  cancel_order: z.strictObject(order),
  list_orders: z.strictObject({}),
};
export type Action = keyof typeof inputs;
export const descriptions: Record<Action, string> = {
  search_restaurants:
    "Find open restaurants with matching dishes. Use simple dish keywords, INR, minutes and spice 0–5. Budget, diet and exclusions tighten active cart limits. Sort usual for previous favourites.",
  get_menu:
    "List compatible menu items including closed status. Use restaurant ID.",
  add_to_cart: "Add portions from one restaurant after checking restrictions.",
  update_cart_item: "Set the absolute number of portions.",
  remove_from_cart: "Remove a dish.",
  clear_cart: "Empty cart.",
  view_cart: "Read cart and validation warnings.",
  preview_order:
    "Check cart and issue a five minute quote. Display total and ask permission.",
  confirm_large_order:
    "After first human approval above INR 2000, exchange quote for second approval ID. Ask again.",
  place_order: "Submit the exact approved quote once, after human approval.",
  track_order: "Check simulated delivery progress.",
  cancel_order: "Cancel before preparation.",
  list_orders: "Read last 30 orders.",
};
const food = dish
  .omit({ allergens: true })
  .extend({
    allergens: z.array(
      z.enum([
        "dairy",
        "egg",
        "gluten",
        "peanut",
        "shellfish",
        "soy",
        "tree_nut",
      ]),
    ),
    dish_id: z.string(),
    eta: z.number(),
    quantity: z.number().optional(),
  });
const cart = z.object({
  items: z.array(food),
  restaurant: z.string(),
  total: z.number(),
  subtotal: z.number(),
  fees: z.number(),
  eta: z.number(),
  warning: z.string().optional(),
  address: z.string(),
  budget: z.number(),
});
const purchase = z.object({
  order_id: z.string(),
  state: z.string(),
  created: z.string(),
  cart,
});
export const output = z.object({
  restaurants: z
    .array(
      z.object({
        restaurant_id: z.string(),
        name: z.string(),
        city: z.string(),
        rating: z.number(),
        available: z.boolean(),
        cuisine: z.string(),
        dishes: z.array(food),
      }),
    )
    .optional(),
  cart: cart.optional(),
  order: purchase.optional(),
  orders: z.array(purchase).optional(),
  confirmation_id: z.string().optional(),
  requires_extra_confirmation: z.boolean().optional(),
  expires_at: z.string().optional(),
  error: z.string().optional(),
  code: z.string().optional(),
});
export type Result = z.infer<typeof output>;
export type Cart = z.infer<typeof cart>;
export type Purchase = z.infer<typeof purchase>;
