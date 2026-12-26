import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { output, type Action } from "./tools";
export async function connect(url: string, token: string) {
  const client = new Client({ name: "genie", version: "1.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL("/mcp", url), {
      requestInit: { headers: { Authorization: "Bearer " + token } },
    }),
    { timeout: 10000 },
  );
  return {
    client,
    call: async (name: Action, args: Record<string, unknown>) => {
      const r = await client.callTool({ name, arguments: args }, undefined, {
        timeout: 10000,
      });
      return r.structuredContent
        ? output.parse(r.structuredContent)
        : {
            error: "Invalid tool input or service response",
            code: "MCP_ERROR",
          };
    },
  };
}
