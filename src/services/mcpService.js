import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';

function matchesJsonType(value, type) {
  switch (type) {
    case 'null':
      return value === null;
    case 'array':
      return Array.isArray(value);
    case 'object':
      return value !== null && typeof value === 'object' && !Array.isArray(value);
    case 'string':
      return typeof value === 'string';
    case 'boolean':
      return typeof value === 'boolean';
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value);
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    default:
      return true;
  }
}

function valuesEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    try {
      return JSON.stringify(a) === JSON.stringify(b);
    } catch {
      return false;
    }
  }
  return false;
}

function validateJsonSchema(value, schema, path = '') {
  if (!schema || typeof schema !== 'object' || schema.$ref) {
    return [];
  }

  const label = path || 'root';
  const errors = [];

  if (Object.prototype.hasOwnProperty.call(schema, 'const')) {
    if (!valuesEqual(value, schema.const)) {
      errors.push(`${label} must equal constant value`);
    }
  }

  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    if (!schema.enum.some((item) => valuesEqual(value, item))) {
      errors.push(`${label} must be one of enum values`);
    }
  }

  const unionBranches = Array.isArray(schema.anyOf)
    ? schema.anyOf
    : Array.isArray(schema.oneOf)
    ? schema.oneOf
    : null;
  if (unionBranches && unionBranches.length > 0) {
    const matched = unionBranches.some((sub) => validateJsonSchema(value, sub, path).length === 0);
    if (!matched) {
      errors.push(`${label} did not match any allowed schema branch`);
    }
  }

  if (schema.type !== undefined) {
    const allowedTypes = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!allowedTypes.some((t) => matchesJsonType(value, t))) {
      errors.push(`${label} must be ${allowedTypes.join(' or ')}`);
      return errors;
    }
  }

  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    if (Array.isArray(schema.required)) {
      for (const key of schema.required) {
        if (value[key] === undefined) {
          errors.push(`${label} missing required property '${key}'`);
        }
      }
    }
    if (schema.properties && typeof schema.properties === 'object') {
      for (const [key, propSchema] of Object.entries(schema.properties)) {
        if (value[key] !== undefined) {
          const childPath = path ? `${path}.${key}` : key;
          errors.push(...validateJsonSchema(value[key], propSchema, childPath));
        }
      }
    }
  } else if (
    Array.isArray(value) &&
    schema.items &&
    typeof schema.items === 'object' &&
    !Array.isArray(schema.items)
  ) {
    for (let i = 0; i < value.length; i++) {
      errors.push(...validateJsonSchema(value[i], schema.items, `${label}[${i}]`));
    }
  }

  return errors;
}

/**
 * CSP-safe JSON Schema validator for MCP Client (avoids AJV's new Function codegen).
 */
export const cspSafeJsonSchemaValidator = {
  getValidator(schema) {
    return (input) => {
      const errors = validateJsonSchema(input, schema);
      if (errors.length === 0) {
        return { valid: true, data: input, errorMessage: undefined };
      }
      return { valid: false, data: undefined, errorMessage: errors.join('; ') };
    };
  },
};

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
    { capabilities: {}, jsonSchemaValidator: cspSafeJsonSchemaValidator }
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
