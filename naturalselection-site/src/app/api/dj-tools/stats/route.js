import { NextResponse } from 'next/server';
import {
  recordDjToolUsage,
  sanitizeId,
  validateDjToolEvent,
} from '@/lib/audioStatsStore';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export async function POST(request) {
  let body;
  try {
    const text = await request.text();
    body = text ? JSON.parse(text) : null;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON payload' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const valid = validateDjToolEvent(body?.toolId, body?.action);
  if (!valid) {
    return NextResponse.json(
      { error: 'Invalid DJ tool or action' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const label = body?.label ? sanitizeId(String(body.label), 120) : null;

  try {
    const snapshot = await recordDjToolUsage(valid.toolId, valid.action, label);
    return NextResponse.json(
      { ok: true, djTools: snapshot.djTools },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: 'Unable to record DJ tool usage' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
