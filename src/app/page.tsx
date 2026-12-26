"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { Brand } from "@/components/Account";
import { Chat, Message } from "@/components/Chat";
import { Cart, Edit } from "@/components/Cart";
import { api } from "@/components/api";
import type { Profile } from "@/lib/rules";
import type { Cart as CartData, Result } from "@/lib/tools";
type Thread = { id: string; turns: Message[] };
type Recent = { id: string; title: string };
export default function Home() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile>();
  const [recent, setRecent] = useState<Recent[]>([]);
  const [thread, setThread] = useState<Thread>({ id: "", turns: [] });
  const [cart, setCart] = useState<CartData>();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const drawer = useRef<HTMLDialogElement>(null);
  const end = useRef<HTMLDivElement>(null);
  async function refresh() {
    setCart((await api<Result>("view_cart", {})).cart);
    setRecent(await api<Recent[]>("conversations"));
  }
  const choose = useCallback(async (id?: string) => {
    setBusy(true);
    try {
      setThread(
        id
          ? await api<Thread>("conversations?id=" + id)
          : await api<Thread>("conversations", {}),
      );
      await refresh();
      fail("");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    api<{ profile: Profile }>("profile")
      .then(async (r) => {
        setProfile(r.profile);
        const list = await api<Recent[]>("conversations");
        await choose(list[0]?.id);
      })
      .catch(() => router.replace("/login"));
  }, [router, choose]);
  useEffect(() => {
    end.current?.scrollIntoView();
  }, [thread]);
  const edit: Edit = async (name, dish_id, quantity) => {
    setBusy(true);
    fail("");
    try {
      setCart((await api<Result>(name, { dish_id, quantity })).cart);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  async function send(value: string) {
    if (!value.trim() || busy || !thread.id) return;
    setBusy(true);
    setText("");
    fail("");
    const user = { role: "user", content: value };
    const answer: Message = { role: "assistant", content: "", events: [] };
    const render = () =>
      setThread({ ...thread, turns: [...thread.turns, user, { ...answer }] });
    render();
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        body: JSON.stringify({
          text: value,
          id: thread.id,
          version: thread.turns.length,
        }),
      });
      if (!res.ok) throw Error((await res.json()).error);
      const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        const lines = (buffer + chunk.value).split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          const e = JSON.parse(line);
          if (e.delta) answer.content += e.delta;
          if (e.key)
            answer.events = [
              ...answer.events!.filter((t) => t.key !== e.key),
              e,
            ];
          if (e.done) {
            if (!e.saved) throw Error("Reload to check conversation");
            answer.preview = e.preview;
            answer.order = e.order;
          }
          render();
        }
      }
      await refresh();
    } catch (e) {
      setThread(thread);
      setText(value);
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const panel = (
    <Cart
      cart={cart}
      edit={edit}
      busy={busy}
      preview={() => {
        drawer.current?.close();
        send("Preview order");
      }}
    />
  );
  return (
    <main className="grid h-dvh grid-cols-1 grid-rows-[auto_1fr] md:grid-cols-[230px_1fr] md:grid-rows-1 xl:grid-cols-[240px_1fr_325px]">
      <nav className="flex min-w-0 flex-wrap items-center gap-2 border-stone-200 bg-white p-3 md:flex-col md:flex-nowrap md:items-stretch md:border-r md:p-5">
        <Brand />
        <button
          aria-label="New conversation"
          disabled={busy}
          className="secondary md:mt-5"
          onClick={() => choose()}
        >
          + New<span className="hidden md:inline"> conversation</span>
        </button>
        <select
          disabled={busy}
          className="order-last w-full md:hidden"
          aria-label="Recent conversations"
          value={thread.id}
          onChange={(e) => choose(e.target.value)}
        >
          {recent.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
        <div className="hidden min-w-0 flex-1 overflow-auto md:block">
          <h2 className="my-5 text-xs uppercase tracking-widest text-stone-500">
            Recent
          </h2>
          {recent.map((t) => (
            <button
              key={t.id}
              disabled={busy}
              className={
                "block w-full truncate rounded-lg p-2 text-left text-sm " +
                (thread.id === t.id ? "bg-orange-50 text-orange-900" : "")
              }
              onClick={() => choose(t.id)}
            >
              {t.title}
            </button>
          ))}
        </div>
        <Link href="/orders" className="ml-auto text-sm md:ml-0 md:text-base">
          Orders
        </Link>
        <Link href="/profile">Profile</Link>
      </nav>
      <section className="flex min-h-0 min-w-0 flex-col">
        <header className="flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4">
          <Link href="/profile" className="truncate text-sm">
            <b className="text-orange-800">{profile?.city}</b> ·{" "}
            {profile?.address}
          </Link>
          <button
            className="secondary shrink-0 xl:hidden"
            onClick={() => drawer.current?.showModal()}
          >
            Cart ₹{cart?.total ?? 0}
          </button>
        </header>
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto grid max-w-3xl grid-cols-1 gap-6 p-5 leading-relaxed wrap-anywhere md:p-8">
            {!thread.turns.length && (
              <section className="mt-[14vh] grid gap-5">
                <p className="font-medium text-orange-800">
                  Hi {profile?.name}
                </p>
                <h1 className="md:text-4xl">What would you like to eat?</h1>
                <div className="flex flex-wrap gap-2">
                  {[
                    "Browse nearby",
                    "Find something under ₹300",
                    "Something spicy nearby",
                    "Suggest my usual",
                  ].map((s) => (
                    <button
                      disabled={busy}
                      className="secondary"
                      key={s}
                      onClick={() => send(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </section>
            )}
            <Chat messages={thread.turns} busy={busy} edit={edit} send={send} />
            <div ref={end} />
          </div>
        </div>
        <footer className="mx-auto w-full max-w-3xl p-4">
          {error && (
            <p role="alert" className="mb-2 text-red-700">
              {error}
            </p>
          )}
          <form
            className="flex rounded-2xl border border-stone-300 bg-white p-2 shadow-sm"
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
          >
            <input
              aria-label="Message Genie"
              className="border-none"
              maxLength={1000}
              placeholder="Ask Genie about food…"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button className="primary" disabled={busy || !text.trim()}>
              Send
            </button>
          </form>
        </footer>
      </section>
      <aside className="hidden overflow-y-auto border-l border-stone-200 bg-white p-6 xl:block">
        {panel}
      </aside>
      <dialog
        ref={drawer}
        className="m-auto w-full max-w-md rounded-2xl p-6 backdrop:bg-black/30"
      >
        <button className="mb-4" onClick={() => drawer.current?.close()}>
          Close
        </button>
        {panel}
        {error && <p role="alert">{error}</p>}
      </dialog>
    </main>
  );
}

import Link from "next/link";
import { useRouter } from "next/navigation";
