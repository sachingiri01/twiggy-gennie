import { NextRequest } from "next/server";
import { identity, failure } from "@/lib/auth";
import { run } from "@/lib/commerce";
export const maxDuration = 60;
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { uid } = await identity(req);
    const args = { order_id: (await params).id };
    let order = (await run(uid, "track_order", args)).order!;
    return new Response(
      new ReadableStream({
        async start(c) {
          try {
            for (let i = 0; i < 9 && !req.signal.aborted; i++) {
              if (i) order = (await run(uid, "track_order", args)).order!;
              c.enqueue(
                new TextEncoder().encode(
                  "data: " + JSON.stringify(order) + "\n\n",
                ),
              );
              if (["DELIVERED", "CANCELLED"].includes(order.state)) break;
              await new Promise((resolve) => setTimeout(resolve, 5000));
            }
          } finally {
            c.close();
          }
        },
      }),
      {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (e) {
    return failure(e);
  }
}
