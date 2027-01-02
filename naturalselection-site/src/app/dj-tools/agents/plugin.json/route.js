import { NextResponse } from 'next/server';
import { buildAgentPluginManifest } from '@/lib/musicDiscoveryMcp';

export async function GET(request) {
  const url = new URL(request.url);
  const isDownload = url.searchParams.get('download') === '1';
  const manifest = buildAgentPluginManifest(url.origin);

  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=300',
    'Access-Control-Allow-Origin': '*',
  };

  if (isDownload) {
    headers['Content-Disposition'] = 'attachment; filename="plugin.json"';
  }

  return new NextResponse(JSON.stringify(manifest, null, 2), {
    status: 200,
    headers,
  });
}
