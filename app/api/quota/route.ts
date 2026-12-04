import { NextResponse } from 'next/server';
import { getClientKey, getNextQuotaStatus } from '@/lib/quota';

export async function GET(req: Request) {
  const status = getNextQuotaStatus(getClientKey(req));
  return NextResponse.json({
    ...status,
    hasServerKey: Boolean(process.env.GEMINI_API_KEY),
  });
}
