# Backend deployment notes

## Transactional email

OTP and receipt email use Gmail SMTP by default for compatibility. For better inbox placement, use a transactional email provider with a verified sending domain and publish the provider's SPF, DKIM, and DMARC DNS records. Inbox placement is ultimately controlled by the recipient's mail provider.

Configure these backend environment variables in the hosting dashboard:

- `EMAIL_SMTP_HOST`
- `EMAIL_SMTP_PORT` (typically `587` for STARTTLS or `465` for implicit TLS)
- `EMAIL_SMTP_SECURE` (`true` for port `465`; otherwise `false`)
- `EMAIL_SMTP_USER`
- `EMAIL_SMTP_PASSWORD`
- `EMAIL_FROM` (must be authorized by the provider)
- `EMAIL_REPLY_TO` (optional)

The existing `EMAIL_USER` and `EMAIL_APP_PASSWORD` variables remain supported for Gmail SMTP.

## Social sign-in

Set the provider app ID and secret on the backend. Register these exact production callback URLs with the providers:

- Google Cloud Console authorized redirect URI: `https://sokolink-9.onrender.com/auth/google/callback`
- Meta Facebook Login valid OAuth redirect URI: `https://sokolink-9.onrender.com/auth/facebook/callback`

`BACKEND_URL` and `FRONTEND_URL` can override the deployment defaults. The backend normalizes these to their URL origins so an accidental path suffix cannot corrupt the OAuth callback.

## Product photos

New product photo uploads are stored in MongoDB with the product record so they survive backend container restarts and deployments. Uploads remain limited to 5 MB and JPEG, PNG, or WebP. Existing products that reference files only on the backend's local disk may need their photos uploaded again.

On startup, the backend corrects existing `CALGATE` product names to `COLGATE` and stores the bundled product photo in MongoDB. The frontend also uses the bundled image if a Colgate listing's photo URL is unavailable.

## Dorka AI marketplace assistant

The buyer marketplace includes an assistant that searches product names, descriptions, prices, and seller locations in multiple languages with q8 local embeddings from `Xenova/paraphrase-multilingual-MiniLM-L12-v2`, using the maintained `@huggingface/transformers` library. OpenRouter is instructed to respond in the user's language, including greetings and small talk, while grounding marketplace answers in the retrieved listings. The embedding model downloads on first use to `~/.cache/huggingface` (override with `HF_HOME`); product vectors are cached in backend memory and rebuilt after a restart.

Configure these backend environment variables:

- `OPENROUTER_API_KEY` (required; keep it on the backend and never expose it to the frontend)
- `OPENROUTER_MODEL` (optional; defaults to `openai/gpt-4o-mini`)

The assistant endpoint is `POST /api/assistant/chat`, requires a buyer JWT, and accepts `{ "question": "..." }`. It returns an answer and the relevant product listings used as sources.
