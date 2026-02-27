# EmailDrafter

**Tinder-style email draft approval UI** - A rapid-fire interface for reviewing and sending AI-generated email responses.

## Overview

EmailDrafter integrates with Zapier AI workflows to provide a fast, mobile-friendly interface for approving email drafts. Instead of Zapier's notification-based "Human in the Loop" feature, you get a dedicated approval interface with swipe gestures and keyboard shortcuts.

```
┌─────────────┐   webhook    ┌──────────────┐   drafts.create   ┌─────────┐
│   Zapier    │ ──────────▶  │ EmailDrafter │ ────────────────▶ │  Gmail  │
│  (AI text)  │              │   (queue)    │                   │ (Draft) │
└─────────────┘              └──────────────┘                   └─────────┘
                                    │                                │
                                    ▼ on approve                     │
                             ┌──────────────┐   drafts.send     └─────────┘
                             │  Review UI   │ ────────────────▶   (Sent)
                             └──────────────┘
```

## Features

- **Tinder-style UI**: Swipe right to approve, left to reject
- **Keyboard shortcuts**: `j/k` navigate, `Enter` approve, `x` reject, `e` edit
- **Safety guardrails**: External domain warnings, sensitive keyword detection
- **Undo window**: 5-second delay before sending with undo option
- **Gmail Drafts API**: Proper threading with `In-Reply-To` headers
- **Inline editing**: Edit drafts without leaving the review flow

## Quick Start

### Prerequisites

- Node.js 20+
- Google Cloud project with Gmail API enabled

### 1. Clone and Install

```bash
git clone https://github.com/yourusername/email-drafter.git
cd email-drafter
npm install
```

### 2. Google OAuth Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing
3. Enable the Gmail API
4. Create OAuth 2.0 credentials (Web application)
5. Add authorized redirect URI: `http://localhost:3000/api/auth/callback`
6. Copy Client ID and Client Secret

### 3. Configure Environment

```bash
cp .env.local.example .env.local
```

Edit `.env.local`:
```
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/callback
```

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000/setup](http://localhost:3000/setup) to complete Gmail authorization.

## Zapier Integration

### Create Your Zap

1. **Trigger**: Gmail - New Email
2. **Action**: AI (ChatGPT, Claude, etc.) - Generate Reply
3. **Action**: Webhooks - POST

### Webhook Configuration

**URL**: `https://your-domain.com/api/webhook`

**Headers**:
```
Content-Type: application/json
X-Webhook-Signature: <HMAC-SHA256 signature>
```

**Payload**:
```json
{
  "idempotency_key": "{{zap.id}}_{{steps.gmail.id}}",
  "gmail_message_id": "{{steps.gmail.message_id}}",
  "gmail_thread_id": "{{steps.gmail.thread_id}}",
  "recipient_email": "{{steps.gmail.sender_email}}",
  "subject": "Re: {{steps.gmail.subject}}",
  "ai_body_text": "{{steps.ai.output}}"
}
```

### HMAC Signature

Generate the signature in Zapier using Code step:
```javascript
const crypto = require('crypto');
const secret = 'your-webhook-secret';
const payload = JSON.stringify(inputData.payload);
const signature = crypto.createHmac('sha256', secret).update(payload).digest('hex');
output = { signature };
```

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `j` / `↓` | Next draft |
| `k` / `↑` | Previous draft |
| `Enter` / `→` | Approve & send |
| `x` / `←` | Reject |
| `e` | Edit draft |
| `z` | Undo last action |
| `Space` | Preview thread |
| `Esc` | Close modal |

## Safety Features

- **External domain warning**: Visual alert for non-company domains
- **New recipient flag**: First-time recipients require confirmation
- **Sensitive keywords**: Detects invoice, wire, SSN, contract, etc.
- **Large CC/BCC**: Warns when >3 recipients
- **Hard confirm dialog**: Checkbox confirmation for flagged emails
- **Undo window**: 5-second delay with cancel option

## Deployment

### Docker

```bash
docker compose up -d
```

### Vercel

1. Push to GitHub
2. Import project in Vercel
3. Add environment variables
4. Deploy

**Note**: For Vercel, you'll need to use an external database (e.g., Turso, PlanetScale) instead of SQLite.

### Railway

1. Connect GitHub repository
2. Add environment variables
3. Deploy

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS
- **Database**: SQLite (better-sqlite3)
- **Swipe**: react-tinder-card
- **Gmail**: googleapis

## API Routes

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/webhook` | Receive AI drafts from Zapier |
| GET | `/api/drafts` | List pending drafts |
| PATCH | `/api/drafts` | Update/reject draft |
| POST | `/api/approve` | Approve draft (start undo window) |
| PUT | `/api/approve` | Send draft (after undo window) |
| GET | `/api/thread/[id]` | Fetch thread context |
| GET | `/api/auth/status` | Check Gmail auth status |
| GET | `/api/auth/url` | Get OAuth URL |
| GET | `/api/auth/callback` | OAuth callback handler |

## License

MIT
