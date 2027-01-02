import { NextResponse } from 'next/server';
import { buildUnifiedMusicSkillMarkdown } from '@/lib/musicDiscoveryMcp';

export async function GET(request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const isDownload = url.searchParams.get('download') === '1';

  const markdown = buildUnifiedMusicSkillMarkdown(origin);
  const headers = {
    'Content-Type': 'text/markdown; charset=utf-8',
    'Cache-Control': 'public, max-age=300',
    'Access-Control-Allow-Origin': '*',
  };

  if (isDownload) {
    headers['Content-Disposition'] = 'attachment; filename="SKILL.md"';
  }

  return new NextResponse(markdown, { status: 200, headers });
}
