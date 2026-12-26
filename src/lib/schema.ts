import {
  pgTable,
  text,
  jsonb,
  integer,
  timestamp,
  uuid,
  index,
  unique,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { Profile, Restaurant, Dish } from "./rules";
const id = () => uuid().primaryKey().defaultRandom();
const created = () => timestamp({ withTimezone: true }).defaultNow().notNull();
export const restaurants = pgTable(
  "twig_restaurants",
  {
    id: text().primaryKey(),
    city: text().notNull(),
    data: jsonb().$type<Restaurant>().notNull(),
  },
  (t) => [index("twig_city").on(t.city)],
);
export const dishes = pgTable(
  "twig_dishes",
  {
    id: text().primaryKey(),
    rid: text()
      .references(() => restaurants.id)
      .notNull(),
    data: jsonb().$type<Dish>().notNull(),
  },
  (t) => [index("twig_rest").on(t.rid)],
);
export type Limits = {
  budget?: number;
  allergens?: Profile["allergens"];
  diet?: Profile["diet"];
};
export const users = pgTable("twig_users", {
  id: id(),
  email: text().unique().notNull(),
  hash: text(),
  profile: jsonb().$type<Profile>().notNull(),
  limits: jsonb().$type<Limits>().default({}).notNull(),
  revision: integer().default(0).notNull(),
  created: created(),
});
const owner = () =>
  uuid()
    .references(() => users.id)
    .notNull();
export const items = pgTable(
  "twig_cart",
  {
    uid: owner(),
    dish: text()
      .references(() => dishes.id)
      .notNull(),
    quantity: integer().notNull(),
  },
  (t) => [
    unique().on(t.uid, t.dish),
    check("twig_qty", sql`${t.quantity} between 1 and 50`),
  ],
);
export const quotes = pgTable("twig_quotes", {
  id: id(),
  uid: owner(),
  revision: integer().notNull(),
  snapshot: text().notNull(),
  stage: integer().notNull(),
  created: created(),
});
export const orders = pgTable(
  "twig_orders",
  {
    id: id(),
    uid: owner(),
    snapshot: jsonb().notNull(),
    state: text().default("PLACED").notNull(),
    created: created(),
  },
  (t) => [index("twig_history").on(t.uid)],
);
export type Turn = {
  role: "user" | "assistant";
  content: string;
  preview?: string;
  order?: string;
  events?: unknown[];
};
export const chats = pgTable(
  "twig_chats",
  {
    id: id(),
    uid: owner(),
    turns: jsonb().$type<Turn[]>().default([]).notNull(),
    created: created(),
  },
  (t) => [index("twig_recent").on(t.uid)],
);
