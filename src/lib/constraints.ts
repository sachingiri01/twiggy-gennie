import { aliases, allergens } from "./rules";
import type { Limits } from "./schema";
export function constraints(text: string): Limits {
  const lower = text.toLowerCase().replace(/(\d),(\d{3})/g, "$1$2");
  const budget =
    lower.match(
      /(?:under|\bundr|below|within|budget(?: of| is)?|up to|max(?:imum)?|less than|at most|no more than|not more than|spend)\s*(?:₹|rs\.?|inr)?\s*(\d{1,7})(?!\d|\s*(?:min|hour|km))/,
    )?.[1] ?? lower.match(/(\d{1,7})\s*(?:ke andar|rupees|rs\b)/)?.[1];
  const banned = [
    "dairy",
    "peanut",
    "egg",
    "soy",
    "gluten",
    "shellfish",
    "tree nut",
    "nut",
    "nuts",
    ...Object.keys(aliases),
  ].filter(
    (a) =>
      new RegExp("\\b" + a + "s?\\b").test(lower) &&
      /without|avoid|allerg|no\b|free|nahi|exclude|can't eat/.test(lower),
  );
  return {
    budget: budget ? Number(budget) : undefined,
    allergens: allergens.parse(banned),
    diet: /\bjain\b/.test(lower)
      ? "jain"
      : /\bveg(?:etarian)?\b/.test(lower.replace(/non[- ]veg/g, ""))
        ? "veg"
        : undefined,
  };
}
