'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

function SetupContent() {
  const searchParams = useSearchParams();
  const [step, setStep] = useState(1);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authenticatedEmail, setAuthenticatedEmail] = useState<string | null>(null);
  const [myDomain, setMyDomain] = useState('');
  const [webhookSecret, setWebhookSecret] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);

  // Handle OAuth callback
  useEffect(() => {
    const success = searchParams.get('success');
    const email = searchParams.get('email');
    const error = searchParams.get('error');

    if (success === 'true' && email) {
      setIsAuthenticated(true);
      setAuthenticatedEmail(email);
      setStep(2);
    } else if (error) {
      console.error('OAuth error:', error);
    }
  }, [searchParams]);

  // Check auth status
  useEffect(() => {
    Promise.all([
      fetch('/api/auth/status').then(r => r.json()),
      fetch('/api/settings').then(r => r.json()),
    ]).then(([authData, settingsData]) => {
      if (authData.data?.authenticated) {
        setIsAuthenticated(true);
        setAuthenticatedEmail(authData.data.email);
        setStep(2);
      }
      if (settingsData.data?.my_domain) {
        setMyDomain(settingsData.data.my_domain);
      }
    }).finally(() => setLoading(false));
  }, []);

  const handleConnectGmail = async () => {
    setConnecting(true);
    try {
      const res = await fetch('/api/auth/url');
      const data = await res.json();
      if (data.success) {
        window.location.href = data.data.url;
      }
    } catch (error) {
      console.error('Failed to get auth URL:', error);
      setConnecting(false);
    }
  };

  const handleSaveDomain = async () => {
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ my_domain: myDomain }),
    });
    setStep(3);
  };

  const handleGenerateSecret = async () => {
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ generate_webhook_secret: true }),
    });
    const data = await res.json();
    if (data.data?.webhook_secret) {
      setWebhookSecret(data.data.webhook_secret);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen py-8 px-4">
      <div className="max-w-xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">EmailDrafter Setup</h1>
          <p className="text-gray-600">Configure your email approval workflow</p>
        </div>

        {/* Progress */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {[1, 2, 3].map(s => (
            <div
              key={s}
              className={`w-3 h-3 rounded-full ${
                s <= step ? 'bg-blue-500' : 'bg-gray-300'
              }`}
            />
          ))}
        </div>

        {/* Step 1: Gmail Auth */}
        {step === 1 && (
          <div className="bg-white rounded-xl shadow-lg p-8">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.91 1.528-1.145C21.69 2.28 24 3.434 24 5.457z"/>
                </svg>
              </div>
              <div>
                <h2 className="text-xl font-semibold text-gray-900">Connect Gmail</h2>
                <p className="text-gray-600">Authorize access to create and send drafts</p>
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-4 mb-6">
              <h3 className="font-medium text-gray-900 mb-2">Required permissions:</h3>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  Create and manage drafts
                </li>
                <li className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  Read emails for thread context
                </li>
              </ul>
            </div>

            <button
              onClick={handleConnectGmail}
              disabled={connecting}
              className="w-full py-3 px-4 bg-blue-600 text-white font-medium rounded-lg
                hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed
                transition-colors flex items-center justify-center gap-2"
            >
              {connecting ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Connecting...
                </>
              ) : (
                'Connect with Google'
              )}
            </button>
          </div>
        )}

        {/* Step 2: Domain Config */}
        {step === 2 && (
          <div className="bg-white rounded-xl shadow-lg p-8">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div>
                <h2 className="text-xl font-semibold text-gray-900">Gmail Connected</h2>
                <p className="text-gray-600">{authenticatedEmail}</p>
              </div>
            </div>

            <div className="border-t pt-6">
              <h3 className="font-medium text-gray-900 mb-2">Your company domain</h3>
              <p className="text-sm text-gray-600 mb-4">
                Emails to domains other than this will be flagged as external
              </p>
              <input
                type="text"
                value={myDomain}
                onChange={(e) => setMyDomain(e.target.value)}
                placeholder="e.g., mycompany.com"
                className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2
                  focus:ring-blue-500 focus:border-blue-500 mb-4"
              />
              <button
                onClick={handleSaveDomain}
                className="w-full py-3 px-4 bg-blue-600 text-white font-medium rounded-lg
                  hover:bg-blue-700 transition-colors"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Webhook Setup */}
        {step === 3 && (
          <div className="bg-white rounded-xl shadow-lg p-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-6">Webhook Configuration</h2>

            <div className="space-y-6">
              {/* Generate secret */}
              <div>
                <h3 className="font-medium text-gray-900 mb-2">1. Generate webhook secret</h3>
                {webhookSecret ? (
                  <div className="bg-gray-100 rounded-lg p-4 font-mono text-sm break-all">
                    {webhookSecret}
                    <button
                      onClick={() => navigator.clipboard.writeText(webhookSecret)}
                      className="mt-2 text-blue-600 hover:text-blue-700 text-xs"
                    >
                      Copy to clipboard
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={handleGenerateSecret}
                    className="py-2 px-4 bg-gray-200 text-gray-700 rounded-lg
                      hover:bg-gray-300 transition-colors"
                  >
                    Generate Secret
                  </button>
                )}
              </div>

              {/* Webhook URL */}
              <div>
                <h3 className="font-medium text-gray-900 mb-2">2. Webhook URL</h3>
                <div className="bg-gray-100 rounded-lg p-4 font-mono text-sm break-all">
                  {typeof window !== 'undefined' ? `${window.location.origin}/api/webhook` : '/api/webhook'}
                </div>
              </div>

              {/* Zapier payload */}
              <div>
                <h3 className="font-medium text-gray-900 mb-2">3. Zapier payload format</h3>
                <pre className="bg-gray-900 text-green-400 rounded-lg p-4 text-xs overflow-x-auto">
{`{
  "idempotency_key": "{{zap.id}}_{{steps.gmail.id}}",
  "gmail_message_id": "{{steps.gmail.message_id}}",
  "gmail_thread_id": "{{steps.gmail.thread_id}}",
  "recipient_email": "{{steps.gmail.sender_email}}",
  "subject": "Re: {{steps.gmail.subject}}",
  "ai_body_text": "{{steps.ai.output}}"
}`}
                </pre>
              </div>

              {/* Headers */}
              <div>
                <h3 className="font-medium text-gray-900 mb-2">4. Required headers</h3>
                <pre className="bg-gray-900 text-green-400 rounded-lg p-4 text-xs overflow-x-auto">
{`Content-Type: application/json
X-Webhook-Signature: <HMAC-SHA256 of body>`}
                </pre>
              </div>

              <a
                href="/"
                className="block w-full py-3 px-4 bg-green-600 text-white font-medium rounded-lg
                  hover:bg-green-700 transition-colors text-center"
              >
                Go to Dashboard
              </a>
            </div>
          </div>
        )}

        {/* Already authenticated - show dashboard link */}
        {isAuthenticated && step > 1 && (
          <div className="mt-6 text-center">
            <a href="/" className="text-blue-600 hover:text-blue-700">
              ← Back to Dashboard
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

function SetupLoading() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

export default function SetupPage() {
  return (
    <Suspense fallback={<SetupLoading />}>
      <SetupContent />
    </Suspense>
  );
}
