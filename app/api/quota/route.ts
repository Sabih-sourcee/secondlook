import { NextResponse } from 'next/server';
import { hasGeminiApiKey } from '@/lib/agents';
import { getClientKey, getNextQuotaStatus } from '@/lib/quota';

export async function GET(req: Request) {
  const status = getNextQuotaStatus(getClientKey(req));
  return NextResponse.json({
    ...status,
    hasServerKey: hasGeminiApiKey(),
  });
}
