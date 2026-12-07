import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';

/**
 * Safely closes an existing MCP client connection.
 */
export async function disconnectMcpClient(client) {
  if (!client) return;
  try {
    await client.close();
  } catch {
    // Ignore close errors on stale transports
  }
}

/**
 * Connects to an MCP SSE server and lists its available tools.
 */
export async function connectMcpServer(mcpServerUrl) {
  const baseUrl = mcpServerUrl.replace(/\/+$/, '');
  const sseTarget = new URL('/sse', baseUrl);
  const transport = new SSEClientTransport(sseTarget);

  const client = new Client(
    { name: 'ReactBrowserCentralClient', version: '1.0.0' },
    { capabilities: {} }
  );

  await client.connect(transport);

  const toolsResult = await client.listTools();
  const tools = (toolsResult.tools || []).map((t) => ({
    name: t.name,
    description: t.description || 'Ferramenta MCP sem descrição',
    inputSchema: t.inputSchema || { type: 'object', properties: {} },
  }));

  return { client, tools };
}

/**
 * Invokes an MCP tool and returns its text output.
 */
export async function callMcpTool(client, toolName, toolArgs) {
  const result = await client.callTool({
    name: toolName,
    arguments: toolArgs,
  });

  return result.content?.map((c) => c.text).join('\n') || JSON.stringify(result);
}
