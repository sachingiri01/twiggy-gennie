"use client";
import { useState, useEffect } from "react";
import { api } from "./api";
import { cities, Profile } from "@/lib/rules";
export function Brand() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2 text-xl font-bold tracking-tight"
    >
      <span className="grid size-9 place-items-center rounded-xl bg-orange-700 text-white">
        T
      </span>
      Twiggy Genie
    </Link>
  );
}
export default function Account({ mode }: { mode: string }) {
  const router = useRouter();
  const login = mode === "login",
    editing = mode === "profile";
  const [data, setData] = useState<{ profile: Profile; email: string }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (editing)
      api<{ profile: Profile; email: string }>("profile")
        .then(setData)
        .catch(() => router.replace("/login"));
  }, [editing, router]);
  const p = data?.profile;
  return (
    <main className="mx-auto grid max-w-lg gap-7 px-5 py-12">
      <Brand />
      <h1>
        {editing
          ? "Delivery & preferences"
          : login
            ? "Welcome back"
            : "Create your account"}
      </h1>
      {(!editing || p) && (
        <form
          className="panel grid gap-5"
          onSubmit={async (e) => {
            e.preventDefault();
            const fields = Object.fromEntries(new FormData(e.currentTarget));
            setBusy(true);
            try {
              await api(
                editing ? "profile" : "auth/" + mode,
                login
                  ? fields
                  : {
                      ...fields,
                      budget: Number(fields.budget),
                      allergens: String(fields.allergens)
                        .split(",")
                        .map((x) => x.trim())
                        .filter(Boolean),
                    },
              );
              router.replace("/");
            } catch (err) {
              setError((err as Error).message);
              setBusy(false);
            }
          }}
        >
          <label>
            Email
            <input
              type="email"
              required
              name="email"
              readOnly={editing}
              defaultValue={data?.email}
            />
          </label>
          {!editing && (
            <label>
              Password
              <input
                type="password"
                name="password"
                required
                minLength={8}
                placeholder="At least 8 characters"
              />
            </label>
          )}
          {!login && (
            <>
              <label>
                Name
                <input required name="name" defaultValue={p?.name} />
              </label>
              <label>
                Delivery address
                <input required name="address" defaultValue={p?.address} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  City
                  <select name="city" defaultValue={p?.city}>
                    {cities.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Diet
                  <select name="diet" defaultValue={p?.diet}>
                    {["veg", "jain", "eggetarian", "nonveg"].map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                Allergens, separated by commas
                <input
                  name="allergens"
                  defaultValue={p?.allergens.join(", ")}
                  placeholder="Peanut, dairy"
                />
                <span className="font-normal text-stone-600">
                  Peanut, tree nut, dairy, egg, gluten, shellfish or soy. Menu
                  data cannot rule out cross-contact.
                </span>
              </label>
              <label>
                Default budget (₹)
                <input
                  name="budget"
                  required
                  type="number"
                  min={1}
                  defaultValue={p?.budget ?? 500}
                />
              </label>
              {editing && (
                <p className="text-sm">
                  Saving resets additional chat limits and invalidates pending
                  approvals.
                </p>
              )}
            </>
          )}
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {editing ? "Save preferences" : login ? "Sign in" : "Sign up"}
          </button>
        </form>
      )}
      {editing ? (
        <button
          onClick={async () => {
            await api("auth/logout", {});
            router.replace("/login");
          }}
        >
          Sign out
        </button>
      ) : (
        <Link href={login ? "/signup" : "/login"}>
          {login
            ? "New here? Create an account"
            : "Already registered? Sign in"}
        </Link>
      )}
    </main>
  );
}

import Link from "next/link";
import { useRouter } from "next/navigation";
