// Bound the wait for headers only. The SDK can retry this individual model
// request within the turn deadline without replaying completed MCP calls.
export async function geminiFetch(input: RequestInfo | URL, init?: RequestInit) {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(Object.assign(new Error("Gemini response timed out"), {
      code: "ETIMEDOUT",
    }));
  }, 12000);
  try {
    const signal = init?.signal
      ? AbortSignal.any([init.signal, controller.signal])
      : controller.signal;
    return await fetch(input, { ...init, signal });
  } finally {
    clearTimeout(timer);
  }
}
