import { NextResponse } from 'next/server';
import { buildLlmsFullTxt } from '@/lib/musicDiscoveryMcp';

export async function GET(request) {
  const origin = new URL(request.url).origin;
  return new NextResponse(buildLlmsFullTxt(origin), {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
