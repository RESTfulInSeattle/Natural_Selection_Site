import { NextResponse } from 'next/server';
import {
  MCP_PROTOCOL_VERSION,
  MCP_SERVER_INFO,
  MCP_TOOLS,
  handleFindOnBandcampMcp,
} from '@/lib/findOnBandcampMcp';

export const dynamic = 'force-dynamic';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id',
  'Cache-Control': 'no-store',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request) {
  const origin = new URL(request.url).origin;
  return NextResponse.json(
    {
      protocolVersion: MCP_PROTOCOL_VERSION,
      serverInfo: MCP_SERVER_INFO,
      transport: 'streamable-http',
      endpoint: `${origin}/api/mcp/find-on-bandcamp`,
      skillUrl: `${origin}/dj-tools/find-on-bandcamp/skill.md`,
      tools: MCP_TOOLS,
    },
    { status: 200, headers: CORS_HEADERS }
  );
}

export async function POST(request) {
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error: invalid JSON payload.' },
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  if (Array.isArray(body)) {
    const responses = (
      await Promise.all(body.map((msg) => handleFindOnBandcampMcp(msg)))
    ).filter(Boolean);

    if (responses.length === 0) {
      return new NextResponse(null, { status: 202, headers: CORS_HEADERS });
    }
    return NextResponse.json(responses, { status: 200, headers: CORS_HEADERS });
  }

  const response = await handleFindOnBandcampMcp(body);
  if (response === null) {
    return new NextResponse(null, { status: 202, headers: CORS_HEADERS });
  }

  return NextResponse.json(response, { status: 200, headers: CORS_HEADERS });
}
