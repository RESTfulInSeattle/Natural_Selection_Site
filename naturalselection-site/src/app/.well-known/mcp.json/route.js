import { NextResponse } from 'next/server';
import { buildWellKnownMcpManifest } from '@/lib/musicDiscoveryMcp';

export async function GET(request) {
  const origin = new URL(request.url).origin;
  return NextResponse.json(buildWellKnownMcpManifest(origin), {
    status: 200,
    headers: {
      'Cache-Control': 'public, max-age=300',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
