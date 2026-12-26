import { NextRequest } from "next/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { identity, failure } from "@/lib/auth";
import { run } from "@/lib/commerce";
import { inputs, descriptions, output, Action } from "@/lib/tools";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    const { uid } = await identity(req, true);
    const server = new McpServer({ name: "twiggy-genie", version: "1.0.0" });
    for (const name of Object.keys(inputs) as Action[]) {
      server.registerTool(
        name,
        {
          description: descriptions[name],
          inputSchema: inputs[name],
          outputSchema: output,
        },
        async (args: unknown) => {
          const data = await run(uid, name, args).catch((e) =>
            failure(e).json(),
          );
          return {
            content: [{ type: "text" as const, text: JSON.stringify(data) }],
            structuredContent: data,
            isError: !!data.error,
          };
        },
      );
    }
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    await server.connect(transport);
    return await transport.handleRequest(req);
  } catch (e) {
    return failure(e);
  }
}
export async function GET(req: NextRequest) {
  try {
    await identity(req, true);
    return new Response(null, { status: 405, headers: { Allow: "POST" } });
  } catch (e) {
    return failure(e);
  }
}
export const DELETE = GET;
