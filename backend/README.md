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

## Product photos

New product photo uploads are stored in MongoDB with the product record so they survive backend container restarts and deployments. Uploads remain limited to 5 MB and JPEG, PNG, or WebP. Existing products that reference files only on the backend's local disk may need their photos uploaded again.
