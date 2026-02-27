import { isKnownRecipient, getSetting } from './db';
import type { SafetyCheckResult } from '@/types';

// Keywords that should trigger hard confirmation
const SENSITIVE_KEYWORDS = [
  'invoice',
  'wire',
  'wire transfer',
  'bank account',
  'routing number',
  'ssn',
  'social security',
  'contract',
  'confidential',
  'nda',
  'password',
  'credentials',
  'credit card',
  'payment',
  'ach',
  'bitcoin',
  'crypto',
  'wallet address',
];

export function extractDomain(email: string): string {
  const match = email.match(/@([^>]+)/);
  return match ? match[1].toLowerCase() : '';
}

export function isExternalDomain(recipientDomain: string): boolean {
  const myDomain = getSetting('my_domain');
  if (!myDomain) {
    // If no domain configured, all domains are considered external
    return true;
  }
  return recipientDomain.toLowerCase() !== myDomain.toLowerCase();
}

export function checkForSensitiveKeywords(text: string): string[] {
  const lowerText = text.toLowerCase();
  return SENSITIVE_KEYWORDS.filter(keyword => lowerText.includes(keyword));
}

export function countRecipients(to: string, cc?: string, bcc?: string): number {
  const countEmails = (str: string | undefined): number => {
    if (!str) return 0;
    return (str.match(/@/g) || []).length;
  };
  return countEmails(to) + countEmails(cc) + countEmails(bcc);
}

export function performSafetyCheck(params: {
  recipientEmail: string;
  recipientDomain: string;
  subject: string;
  body: string;
  cc?: string;
  bcc?: string;
}): SafetyCheckResult {
  const reasons: string[] = [];

  // Check if external domain
  if (isExternalDomain(params.recipientDomain)) {
    reasons.push(`External domain: ${params.recipientDomain}`);
  }

  // Check if new recipient
  if (!isKnownRecipient(params.recipientEmail)) {
    reasons.push(`New recipient: never sent to ${params.recipientEmail} before`);
  }

  // Check for sensitive keywords in subject and body
  const combinedText = `${params.subject} ${params.body}`;
  const foundKeywords = checkForSensitiveKeywords(combinedText);
  if (foundKeywords.length > 0) {
    reasons.push(`Sensitive keywords detected: ${foundKeywords.join(', ')}`);
  }

  // Check recipient count
  const totalRecipients = countRecipients(params.recipientEmail, params.cc, params.bcc);
  if (totalRecipients > 3) {
    reasons.push(`Large recipient list: ${totalRecipients} recipients`);
  }

  return {
    requires_hard_confirm: reasons.length > 0,
    reasons,
  };
}

export function formatSafetyWarnings(reasons: string[]): string {
  if (reasons.length === 0) return '';
  if (reasons.length === 1) return reasons[0];
  return reasons.join(' • ');
}
