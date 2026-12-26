import type { Action, Result } from "./tools";

// Only handle an explicit, single-dish command. Leave quantities, exclusions,
// restaurant preferences and conversational requests to the general agent.
export function dishOrder(text: string) {
  const match = text
    .trim()
    .match(
      /^(?:please )?order (?:me )?(?:food )?(?:a |an )?([a-z]+(?: [a-z]+){0,3}) (under|below|within) (?:₹|rs\.? ?|inr )?(\d{1,7})[.!]?$/i,
    );
  if (!match) return;
  const query = match[1].toLowerCase();
  if (
    /\b(me|food|no|not|without|from|and|or|with|for|two|three|four|five|some|something|anything|my|usual)\b/.test(
      query,
    )
  )
    return;
  const budget =
    Number(match[3]) - (match[2].toLowerCase() === "within" ? 0 : 1);
  if (budget > 0 && budget <= 1000000) return { query, budget };
}

export async function prepareDish(
  order: { query: string; budget: number },
  execute: (name: Action, args: Record<string, unknown>) => Promise<Result>,
  city: string,
) {
  const current = await execute("view_cart", {});
  if (!current.cart) return current.error ?? "Could not check your cart.";
  if (current.cart.items.length)
    return (
      "Your cart already has items. Review your cart or say ‘add " +
      order.query +
      " to my cart’ to include another dish."
    );
  const search = await execute("search_restaurants", {
    query: order.query,
    dish_only: true,
    max_price: order.budget,
    sort: "rating",
  });
  if (search.error && search.code !== "NO_MATCH") return search.error;
  const dish = search.restaurants
    ?.filter((r) => r.available)
    .flatMap((r) => r.dishes)
    .find(
      (d) =>
        d.price <= order.budget &&
        (" " + d.name.toLowerCase().replace(/[^a-z]+/g, " ") + " ").includes(
          " " + order.query + " ",
        ),
    );
  if (!dish)
    return `I couldn't find ${order.query} in ${city} from an open restaurant within ₹${order.budget} and your dietary preferences. Would you like other dishes within that budget?`;
  const added = await execute("add_to_cart", {
    dish_id: dish.dish_id,
    quantity: 1,
    budget: order.budget,
  });
  if (!added.cart || added.error)
    return added.error ?? "Could not add the dish.";
  const preview = await execute("preview_order", {});
  return (
    preview.error ??
    (preview.cart ? "" : "Please check your cart before retrying.")
  );
}
