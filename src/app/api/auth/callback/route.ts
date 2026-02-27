import { NextRequest, NextResponse } from 'next/server';
import { handleAuthCallback } from '@/lib/gmail';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get('code');
  const error = searchParams.get('error');

  if (error) {
    return NextResponse.redirect(
      new URL(`/setup?error=${encodeURIComponent(error)}`, request.url)
    );
  }

  if (!code) {
    return NextResponse.redirect(
      new URL('/setup?error=missing_code', request.url)
    );
  }

  try {
    const { email } = await handleAuthCallback(code);
    return NextResponse.redirect(
      new URL(`/setup?success=true&email=${encodeURIComponent(email)}`, request.url)
    );
  } catch (err) {
    console.error('OAuth callback error:', err);
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.redirect(
      new URL(`/setup?error=${encodeURIComponent(errorMessage)}`, request.url)
    );
  }
}
