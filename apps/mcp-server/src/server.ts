
import "dotenv/config";
import Fastify from "fastify";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { IncomingMessage } from "node:http";
import type { FastifyReply } from "fastify";
import { registerTwiggyTools } from "./tools.js";

const app = Fastify({ logger: true });
const PORT = Number(process.env.PORT ?? process.env.MCP_PORT ?? 4001);

// Create a fresh MCP server and transport for every HTTP request.
// Stateless transports cannot be reused across requests.
async function handleMcpRequest(
  request: IncomingMessage,
  reply: FastifyReply,
  body?: unknown
) {
  const mcpServer = new McpServer({
    name: "twiggy-genie",
    version: "1.0.0",
  });

  registerTwiggyTools(mcpServer);

  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await mcpServer.connect(transport);

    reply.hijack();
    await transport.handleRequest(request, reply.raw, body);
  } catch (error) {
    app.log.error({ err: error }, "MCP request failed");

    if (!reply.raw.headersSent) {
      reply.raw.writeHead(500, {
        "Content-Type": "application/json",
      });
      reply.raw.end(
        JSON.stringify({
          jsonrpc: "2.0",
          error: {
            code: -32603,
            message: "Internal server error",
          },
          id: null,
        })
      );
    }
  } finally {
    await transport.close().catch((error) => {
      app.log.error({ err: error }, "MCP transport cleanup failed");
    });
  }
}

app.post("/mcp", async (request, reply) => {
  await handleMcpRequest(request.raw, reply, request.body);
});

app.get("/mcp", async (request, reply) => {
  await handleMcpRequest(request.raw, reply);
});

app.delete("/mcp", async (request, reply) => {
  await handleMcpRequest(request.raw, reply);
});

app.get("/health", async () => ({
  success: true,
  service: "Twiggy Genie MCP Server",
  status: "running",
}));

try {
  await app.listen({
    port: PORT,
    host: "0.0.0.0",
  });
  app.log.info(`MCP server listening on port ${PORT}`);
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
