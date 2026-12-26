import { Tracking } from "./Tracking";
import type { Edit } from "./Cart";
import type { Result } from "@/lib/tools";
export type EventData = {
  key: string;
  name: string;
  status: string;
  result?: Result;
  args: unknown;
};
export type Message = {
  role: string;
  content: string;
  events?: EventData[];
  order?: string;
  preview?: boolean;
};
const labels: Record<string, string> = {
  search_restaurants: "Finding restaurants",
  get_menu: "Reading menu",
  preview_order: "Checking your order",
  track_order: "Checking delivery",
  place_order: "Placing order",
  view_cart: "Checking cart",
};
export function Chat({
  messages,
  edit,
  busy,
  send,
}: {
  messages: Message[];
  edit: Edit;
  busy: boolean;
  send: (s: string) => void;
}) {
  return messages.map((m, i) =>
    m.role === "user" ? (
      <p
        key={i}
        className="ml-auto w-fit max-w-[85%] rounded-2xl bg-orange-100 px-4 py-3"
      >
        {m.content}
      </p>
    ) : (
      <article key={i} className="grid min-w-0 gap-3">
        <b className="text-orange-800">Genie</b>
        {m.events?.map((e) => (
          <div key={e.key} className="min-w-0">
            <details className="text-sm text-stone-600">
              <summary className="cursor-pointer">
                {labels[e.name] ?? e.name.replaceAll("_", " ")} · {e.status}
              </summary>
              <pre className="max-h-56 overflow-auto bg-stone-100 p-3 text-xs">
                {JSON.stringify(e, null, 2)}
              </pre>
            </details>
            {e.result?.restaurants && (
              <div className="mt-2 flex gap-3 overflow-x-auto pb-3">
                {e.result.restaurants.flatMap((r) =>
                  r.dishes.map((d) => (
                    <section
                      key={d.id}
                      className="panel grid w-60 shrink-0 gap-2 text-sm"
                    >
                      <small>
                        {r.name} · ★ {r.rating}
                      </small>
                      <b className="text-base">{d.name}</b>
                      <span>
                        ₹{d.price} · {d.eta} min · {d.veg_type}
                      </span>
                      <span>
                        Spice {d.spice_level}/5 {d.jain_friendly && "· Jain"}
                      </span>
                      {d.allergens.length > 0 && (
                        <span>Contains {d.allergens.join(", ")}</span>
                      )}
                      <button
                        className="secondary text-orange-800"
                        disabled={busy || !r.available}
                        onClick={() => edit("add_to_cart", d.id, 1)}
                      >
                        {r.available ? "Add to cart" : "Closed"}
                      </button>
                    </section>
                  )),
                )}
              </div>
            )}
          </div>
        ))}
        <p className="whitespace-pre-wrap">{m.content || "Working…"}</p>
        {m.preview && i === messages.length - 1 && (
          <button
            className="primary w-fit"
            disabled={busy}
            onClick={() => send("Yes, place the order")}
          >
            Confirm
          </button>
        )}
        {m.order && <Tracking id={m.order} />}
      </article>
    ),
  );
}
