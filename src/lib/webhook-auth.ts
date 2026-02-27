import { createHmac, timingSafeEqual } from 'crypto';

const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;

export function verifyWebhookSignature(body: string, signature: string | null): boolean {
  if (!WEBHOOK_SECRET) {
    console.warn('WEBHOOK_SECRET not configured - webhook verification disabled');
    return true; // Allow in development when secret not set
  }

  if (!signature) {
    return false;
  }

  // Support both raw signature and prefixed formats
  const providedSig = signature.replace(/^sha256=/, '');

  const expectedSig = createHmac('sha256', WEBHOOK_SECRET)
    .update(body)
    .digest('hex');

  try {
    return timingSafeEqual(
      Buffer.from(providedSig, 'hex'),
      Buffer.from(expectedSig, 'hex')
    );
  } catch {
    return false;
  }
}

export function generateWebhookSecret(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

export function computeSignature(body: string, secret: string): string {
  return createHmac('sha256', secret).update(body).digest('hex');
}
