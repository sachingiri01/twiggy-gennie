import type { Cart as Data } from "@/lib/tools";
export type Edit = (name: string, dish_id: string, quantity?: number) => void;
export function Cart({
  cart,
  edit,
  preview,
  busy,
}: {
  cart?: Data;
  edit: Edit;
  preview: () => void;
  busy: boolean;
}) {
  return (
    <div className="grid gap-5">
      <h2>Your cart</h2>
      {!cart ? (
        "Loading…"
      ) : !cart.items.length ? (
        <div className="border-y border-stone-200 py-10 text-center">
          <svg
            aria-hidden="true"
            viewBox="0 0 64 64"
            className="mx-auto mb-5 size-16 fill-orange-50 stroke-orange-700 stroke-2"
          >
            <path d="M12 21h40l4 35H8z" />
            <path fill="none" d="M23 26V16a9 9 0 0 1 18 0v10M23 37q9 12 18 0" />
          </svg>
          <b>Nothing here yet</b>
          <p className="mt-2 text-sm text-stone-600">
            Choose a dish in chat to get started.
          </p>
        </div>
      ) : (
        <>
          <b>{cart.restaurant}</b>
          {cart.items.map((d) => (
            <div
              key={d.id}
              className="grid gap-2 border-b border-stone-200 pb-4"
            >
              <div className="flex justify-between gap-3">
                <span>{d.name}</span>
                <b>₹{d.price * d.quantity!}</b>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <button
                  disabled={busy || d.quantity === 1}
                  aria-label={"Decrease " + d.name}
                  className="secondary"
                  onClick={() =>
                    edit("update_cart_item", d.id, d.quantity! - 1)
                  }
                >
                  −
                </button>
                {d.quantity}
                <button
                  disabled={busy}
                  aria-label={"Increase " + d.name}
                  className="secondary"
                  onClick={() =>
                    edit("update_cart_item", d.id, d.quantity! + 1)
                  }
                >
                  +
                </button>
                <button
                  disabled={busy}
                  onClick={() => edit("remove_from_cart", d.id)}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
          <p>
            Subtotal ₹{cart.subtotal} · Delivery ₹{cart.fees}
          </p>
          <h2>Total ₹{cart.total}</h2>
          <p>
            {cart.eta} min · {cart.address}
          </p>
          {cart.warning && <p role="alert">{cart.warning}</p>}
          <button
            className="primary"
            disabled={busy || !!cart.warning}
            onClick={preview}
          >
            Preview order
          </button>
        </>
      )}
      {cart && (
        <p className="text-sm text-stone-600">Active budget ₹{cart.budget}</p>
      )}
    </div>
  );
}
