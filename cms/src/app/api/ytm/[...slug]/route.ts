import { NextRequest, NextResponse } from 'next/server';
import { handleYtmRequest } from '@/lib/ytmCore';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { status, body } = await handleYtmRequest(req.url);
  return NextResponse.json(body, { status });
}
