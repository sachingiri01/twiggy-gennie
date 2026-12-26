import { z } from "zod";
export const cities = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
];
export const city = z
  .string()
  .trim()
  .transform(
    (v) =>
      cities.find((c) => c.toLowerCase() === v.toLowerCase()) ??
      (/^bangalore$/i.test(v) ? "Bengaluru" : ""),
  )
  .pipe(z.string().min(1, "Choose a supported city"));
export const diet = z.enum(["veg", "jain", "eggetarian", "nonveg"]);
export const aliases: Record<string, string> = {
  peanuts: "peanut",
  groundnut: "peanut",
  groundnuts: "peanut",
  peanut_butter: "peanut",
  cashews: "tree_nut",
  almonds: "tree_nut",
  walnut: "tree_nut",
  walnuts: "tree_nut",
  prawns: "shellfish",
  shrimps: "shellfish",
  milk: "dairy",
  eggs: "egg",
  wheat: "gluten",
  soya: "soy",
  tree_nuts: "tree_nut",
  treenut: "tree_nut",
  cashew: "tree_nut",
  almond: "tree_nut",
  prawn: "shellfish",
  shrimp: "shellfish",
};
export const allergens = z
  .array(z.string().trim().max(40))
  .max(30)
  .transform((a) => [
    ...new Set(
      a.flatMap((x) => {
        const k = x.toLowerCase().replace(/[- ]+/g, "_");
        return ["nuts", "nut"].includes(k)
          ? ["peanut", "tree_nut"]
          : [aliases[k] ?? k];
      }),
    ),
  ])
  .pipe(
    z.array(
      z.enum([
        "peanut",
        "tree_nut",
        "dairy",
        "egg",
        "gluten",
        "shellfish",
        "soy",
      ]),
    ),
  );
export const money = z.number().int().positive().max(1000000);
export const profile = z.object({
  name: z.string().trim().min(1).max(80),
  address: z.string().trim().min(1).max(250),
  diet,
  city,
  allergens,
  budget: money,
});
export type Profile = z.infer<typeof profile>;
export const restaurant = z.object({
  id: z.string().regex(/^R\d{3}$/),
  name: z.string().min(1),
  city,
  cuisine: z.string(),
  description: z.string(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  open_hours: z.string().regex(/^\d\d:\d\d-\d\d:\d\d$/),
  rating: z.number().min(0).max(5),
  price_band: z.number().int().min(1).max(4),
  is_open: z.boolean(),
});
export const dish = z.object({
  id: z.string().regex(/^D\d{4}$/),
  restaurant_id: restaurant.shape.id,
  name: z.string().min(1),
  veg_type: z.enum(["veg", "egg", "nonveg"]),
  jain_friendly: z.boolean(),
  spice_level: z.number().int().min(0).max(5),
  price: money,
  prep_minutes: money,
  rating: restaurant.shape.rating,
  allergens,
});
export type Dish = z.infer<typeof dish>;
export type Restaurant = z.infer<typeof restaurant>;
export function allowed(d: Dish, p: Pick<Profile, "diet" | "allergens">) {
  return (
    (p.diet === "nonveg" ||
      (d.veg_type === "veg" && (p.diet !== "jain" || d.jain_friendly)) ||
      (p.diet === "eggetarian" && d.veg_type === "egg")) &&
    (!p.allergens.length ||
      (!!d.allergens && !p.allergens.some((a) => d.allergens.includes(a))))
  );
}
export function open(r: Restaurant, now = Date.now()) {
  const t = new Date(now + 19800000).toISOString().slice(11, 16);
  const [a, b] = r.open_hours.split("-");
  return r.is_open && (a < b ? t >= a && t < b : t >= a || t < b);
}
export const centers: Record<string, number[]> = {
  Bengaluru: [12.972, 77.595],
  Mumbai: [19.076, 72.878],
  Chennai: [13.083, 80.271],
  Delhi: [28.614, 77.209],
  Pune: [18.52, 73.857],
  Hyderabad: [17.385, 78.487],
};
export function travel(r: Restaurant) {
  const [lat, lng] = centers[r.city],
    rad = Math.PI / 180;
  const h =
    Math.sin(((lat - r.lat) * rad) / 2) ** 2 +
    Math.cos(lat * rad) *
      Math.cos(r.lat * rad) *
      Math.sin(((lng - r.lng) * rad) / 2) ** 2;
  return Math.ceil(12742 * Math.asin(Math.sqrt(h)) * 3);
}
export const stages = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];
export function status(created: Date, previous: string, now = Date.now()) {
  return previous === "CANCELLED"
    ? previous
    : stages[
        Math.max(
          stages.indexOf(previous),
          Math.min(4, Math.floor((now - created.getTime()) / 30000)),
        )
      ];
}
export function approve(text: string) {
  return /^(yes(,? place (the )?order)?|confirm|place (the )?order|haan order kar do)[.!]?$/i.test(
    text.trim(),
  );
}
