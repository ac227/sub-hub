# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.x.x   | :white_check_mark: |

## Reporting a Vulnerability

If you discover a security vulnerability in this project, please report it
responsibly rather than opening a public issue.

**How to report:**

1. **GitHub Security Advisories (preferred):** Use the "Security" tab on the
   repository to file a private security advisory.
2. **Email:** Contact the maintainer via the email listed on their GitHub
   profile.

Please include:

- A clear description of the vulnerability and its impact.
- Steps to reproduce, or a proof-of-concept if available.
- The affected version/commit.

We will acknowledge receipt within 72 hours and work with you on a fix and
coordinated disclosure timeline.

## Scope

This project is a thin aggregator that fetches upstream subscription URLs and
proxies them through a token-protected endpoint on Cloudflare Workers. Notable
security considerations:

- **Token (`TOKEN`)**: the only access control. Use a long, unguessable value
  (e.g. `openssl rand -hex 32`) and never commit it to source control.
- **Upstream URLs**: only point `SUBSCRIPTIONS` at sources you trust. The
  worker will fetch and inline their contents.
- **Output**: generated Clash configs are returned to whoever holds the token.
  They are not cached on the server beyond the response `Cache-Control`
  headers.

## Best Practices

- Rotate `TOKEN` if you suspect it has leaked.
- Restrict the worker via Cloudflare Access if you need an additional layer.
- Review your upstream providers' terms of service before aggregating.
