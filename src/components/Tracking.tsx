"use client";
import { useEffect, useState } from "react";
import { api } from "./api";
import { stages } from "@/lib/rules";
import type { Purchase, Result } from "@/lib/tools";
export function Tracking({ id }: { id: string }) {
  const [o, set] = useState<Purchase>();
  const [error, fail] = useState("");
  useEffect(() => {
    const source = new EventSource("/api/track/" + id);
    let timer: ReturnType<typeof setTimeout>;
    function update(order: Purchase) {
      set(order);
      fail("");
      if (["CANCELLED", "DELIVERED"].includes(order.state)) source.close();
    }
    source.onmessage = (e) => update(JSON.parse(e.data));
    source.onerror = () => {
      clearTimeout(timer);
      timer = setTimeout(
        () =>
          api<Result>("track_order", { order_id: id })
            .then((r) => set(r.order!))
            .catch(() => fail("Tracking unavailable")),
        1000,
      );
    };
    return () => {
      clearTimeout(timer);
      source.close();
    };
  }, [id]);
  return (
    <section className="panel my-3 grid gap-3">
      {error && <p role="alert">{error}</p>}
      {o ? (
        <>
          <h2>
            {o.cart.restaurant} · ₹{o.cart.total}
          </h2>
          <p>
            {o.cart.items.map((d) => d.quantity + " × " + d.name).join(", ")}
          </p>
          <p className="text-sm text-stone-600">
            {o.cart.address} · Estimated {o.cart.eta} min
          </p>
          {o.state === "CANCELLED" ? (
            <b>Cancelled</b>
          ) : (
            <ol aria-live="polite">
              {stages.map((s, i) => (
                <li
                  key={s}
                  className={
                    i <= stages.indexOf(o.state)
                      ? "font-semibold text-orange-800"
                      : "text-stone-500"
                  }
                >
                  {i <= stages.indexOf(o.state) ? "● " : "○ "}
                  {s.replaceAll("_", " ")}
                </li>
              ))}
            </ol>
          )}
          <small>Simulation · One stage every 30 seconds</small>
          {stages.slice(0, 2).includes(o.state) && (
            <button
              className="secondary"
              onClick={() =>
                api<Result>("cancel_order", { order_id: id })
                  .then((r) => set(r.order!))
                  .catch((e) => fail(e.message))
              }
            >
              Cancel order
            </button>
          )}
        </>
      ) : (
        "Checking delivery…"
      )}
    </section>
  );
}
