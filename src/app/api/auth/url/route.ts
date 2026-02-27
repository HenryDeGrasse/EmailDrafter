import { NextResponse } from 'next/server';
import { getAuthUrl } from '@/lib/gmail';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const url = getAuthUrl();
    return NextResponse.json({ success: true, data: { url } });
  } catch (error) {
    console.error('Failed to generate auth URL:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to generate auth URL' },
      { status: 500 }
    );
  }
}
