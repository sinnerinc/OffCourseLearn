import { NextRequest, NextResponse } from 'next/server';
import { logger, type LogLevel } from '@/lib/logger';

const VALID_LEVELS = new Set<LogLevel>(['debug', 'info', 'warn', 'error']);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { level, category, message } = body;

    if (!VALID_LEVELS.has(level) || typeof category !== 'string' || typeof message !== 'string') {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    logger[level as LogLevel](`[CLIENT] ${category}`, message);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
