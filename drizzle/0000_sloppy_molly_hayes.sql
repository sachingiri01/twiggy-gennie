CREATE TABLE "twig_chats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"uid" uuid NOT NULL,
	"turns" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "twig_dishes" (
	"id" text PRIMARY KEY NOT NULL,
	"rid" text NOT NULL,
	"data" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "twig_cart" (
	"uid" uuid NOT NULL,
	"dish" text NOT NULL,
	"quantity" integer NOT NULL,
	CONSTRAINT "twig_cart_uid_dish_unique" UNIQUE("uid","dish"),
	CONSTRAINT "twig_qty" CHECK ("twig_cart"."quantity" between 1 and 50)
);
--> statement-breakpoint
CREATE TABLE "twig_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"uid" uuid NOT NULL,
	"snapshot" jsonb NOT NULL,
	"state" text DEFAULT 'PLACED' NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "twig_quotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"uid" uuid NOT NULL,
	"revision" integer NOT NULL,
	"snapshot" text NOT NULL,
	"stage" integer NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "twig_restaurants" (
	"id" text PRIMARY KEY NOT NULL,
	"city" text NOT NULL,
	"data" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "twig_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"hash" text,
	"profile" jsonb NOT NULL,
	"limits" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "twig_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "twig_chats" ADD CONSTRAINT "twig_chats_uid_twig_users_id_fk" FOREIGN KEY ("uid") REFERENCES "public"."twig_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "twig_dishes" ADD CONSTRAINT "twig_dishes_rid_twig_restaurants_id_fk" FOREIGN KEY ("rid") REFERENCES "public"."twig_restaurants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "twig_cart" ADD CONSTRAINT "twig_cart_uid_twig_users_id_fk" FOREIGN KEY ("uid") REFERENCES "public"."twig_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "twig_cart" ADD CONSTRAINT "twig_cart_dish_twig_dishes_id_fk" FOREIGN KEY ("dish") REFERENCES "public"."twig_dishes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "twig_orders" ADD CONSTRAINT "twig_orders_uid_twig_users_id_fk" FOREIGN KEY ("uid") REFERENCES "public"."twig_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "twig_quotes" ADD CONSTRAINT "twig_quotes_uid_twig_users_id_fk" FOREIGN KEY ("uid") REFERENCES "public"."twig_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "twig_recent" ON "twig_chats" USING btree ("uid");--> statement-breakpoint
CREATE INDEX "twig_rest" ON "twig_dishes" USING btree ("rid");--> statement-breakpoint
CREATE INDEX "twig_history" ON "twig_orders" USING btree ("uid");--> statement-breakpoint
CREATE INDEX "twig_city" ON "twig_restaurants" USING btree ("city");