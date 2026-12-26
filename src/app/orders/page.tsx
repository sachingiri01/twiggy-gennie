"use client";
import { useEffect, useState } from "react";
import { Brand } from "@/components/Account";
import { api } from "@/components/api";
import type { Result } from "@/lib/tools";
export default function History() {
  const router = useRouter();
  const [data, set] = useState<Result>();
  useEffect(() => {
    api<Result>("list_orders", {})
      .then(set)
      .catch(() => router.replace("/login"));
  }, [router]);
  return (
    <main className="mx-auto grid max-w-xl gap-5 p-6">
      <Brand />
      <h1>Your orders</h1>
      {!data
        ? "Loading…"
        : data.orders?.length
          ? data.orders.map((o) => (
              <Link
                className="panel"
                key={o.order_id}
                href={"/orders/" + o.order_id}
              >
                <h2>
                  {o.cart.restaurant} · ₹{o.cart.total}
                </h2>
                {new Date(o.created).toLocaleString()} ·{" "}
                {o.state.replaceAll("_", " ")}
              </Link>
            ))
          : "No orders yet."}
    </main>
  );
}

import Link from "next/link";
import { useRouter } from "next/navigation";
