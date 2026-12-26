import { afterEach, expect, it, vi } from "vitest";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText } from "ai";
import { geminiFetch } from "../src/lib/gemini";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("lets the SDK retry a stalled Gemini request once", async () => {
  vi.useFakeTimers();
  const request = vi.fn()
    .mockImplementationOnce((_, init) => new Promise((_, reject) => {
      init.signal.addEventListener("abort", () => reject(init.signal.reason));
    }))
    .mockResolvedValueOnce(Response.json({
      candidates: [{ content: { role: "model", parts: [{ text: "OK" }] },
        finishReason: "STOP" }],
    }));
  vi.stubGlobal("fetch", request);
  const google = createGoogleGenerativeAI({ apiKey: "test", fetch: geminiFetch });
  const result = generateText({
    model: google("gemini-3.1-flash-lite"),
    prompt: "Hello",
    maxRetries: 1,
  });
  await vi.advanceTimersByTimeAsync(16000);
  expect((await result).text).toBe("OK");
  expect(request).toHaveBeenCalledTimes(2);
});
