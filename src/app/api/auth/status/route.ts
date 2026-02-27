import { NextResponse } from 'next/server';
import { isAuthenticated, getAuthenticatedEmail } from '@/lib/gmail';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const authenticated = isAuthenticated();
    const email = getAuthenticatedEmail();

    return NextResponse.json({
      success: true,
      data: {
        authenticated,
        email,
      },
    });
  } catch (error) {
    console.error('Failed to check auth status:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to check auth status' },
      { status: 500 }
    );
  }
}
