import { timingSafeEqual } from "node:crypto";

const PROTOCOL_VERSION = "2025-03-26";
const SERVER_INFO = {
  name: "zalovoice-mcp-connector",
  title: "ZaLoVoice Connector",
  version: "0.1.0",
};

function isAuthorized(req) {
  const expected = process.env.MUSE_CONNECTOR_TOKEN;
  const header = req.headers.authorization || "";
  if (!expected || !header.startsWith("Bearer ")) return false;
  const supplied = header.slice(7);
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function jsonRpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

function sendRpc(res, payload, status = 200) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.json(payload);
}

export default function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.setHeader("Allow", "POST, OPTIONS");
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    return res.status(405).json({ error: "method_not_allowed", message: "Use POST with a JSON-RPC request." });
  }

  if (!isAuthorized(req)) {
    res.setHeader("WWW-Authenticate", 'Bearer realm="ZaLoVoice MCP"');
    return res.status(401).json({ error: "unauthorized", message: "A valid connector bearer token is required." });
  }

  const body = req.body;
  if (!body || body.jsonrpc !== "2.0" || typeof body.method !== "string") {
    return sendRpc(res, jsonRpcError(body?.id, -32600, "Invalid JSON-RPC request."));
  }

  const id = body.id;
  const isNotification = id === undefined;

  if (body.method === "notifications/initialized" || body.method === "notifications/cancelled") {
    return res.status(202).end();
  }

  if (body.method === "initialize") {
    return sendRpc(res, {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: "ZaLoVoice connector is authenticated and currently exposes connector diagnostics only. Supabase records and agent bridge operations are not exposed by this initial release.",
      },
    });
  }

  if (body.method === "ping") {
    return isNotification ? res.status(202).end() : sendRpc(res, { jsonrpc: "2.0", id, result: {} });
  }

  if (body.method === "tools/list") {
    return sendRpc(res, {
      jsonrpc: "2.0",
      id,
      result: {
        tools: [{
          name: "zalovoice_connector_status",
          title: "ZaLoVoice Connector Status",
          description: "Returns non-sensitive information about this MCP connector. It does not read or modify Supabase data.",
          inputSchema: { type: "object", properties: {}, additionalProperties: false },
          annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
        }],
      },
    });
  }

  if (body.method === "tools/call") {
    const name = body.params?.name;
    if (name !== "zalovoice_connector_status") {
      return sendRpc(res, jsonRpcError(id, -32602, "Unknown tool."));
    }
    return sendRpc(res, {
      jsonrpc: "2.0",
      id,
      result: {
        content: [{
          type: "text",
          text: JSON.stringify({
            service: "ZaLoVoice",
            connector: "online",
            protocolVersion: PROTOCOL_VERSION,
            release: "0.1.0",
            scope: "connector diagnostics only",
            supabaseDataAccess: false,
            agentBridgeOperations: false,
            note: "This initial connector release does not access Supabase records or execute agent bridge tasks.",
          }, null, 2),
        }],
        isError: false,
      },
    });
  }

  if (isNotification) return res.status(202).end();
  return sendRpc(res, jsonRpcError(id, -32601, "Method not found."));
}
