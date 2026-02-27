import { NextRequest, NextResponse } from 'next/server';
import { getSetting, setSetting } from '@/lib/db';
import { generateWebhookSecret } from '@/lib/webhook-auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const myDomain = getSetting('my_domain');
    const webhookSecret = getSetting('webhook_secret');

    return NextResponse.json({
      success: true,
      data: {
        my_domain: myDomain,
        webhook_secret_configured: !!webhookSecret,
      },
    });
  } catch (error) {
    console.error('Failed to get settings:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get settings' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (body.my_domain !== undefined) {
      setSetting('my_domain', body.my_domain);
    }

    if (body.generate_webhook_secret) {
      const secret = generateWebhookSecret();
      setSetting('webhook_secret', secret);
      return NextResponse.json({
        success: true,
        data: { webhook_secret: secret },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to update settings:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update settings' },
      { status: 500 }
    );
  }
}
