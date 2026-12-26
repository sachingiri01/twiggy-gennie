export async function api<T>(path: string, data?: unknown): Promise<T> {
  const res = await fetch(
    "/api/" + path,
    data === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
  );
  const result = await res.json();
  if (!res.ok || result.error) throw Error(result.error || "Please try again");
  return result;
}
