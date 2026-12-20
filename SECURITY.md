# Security Policy

## Scope & Design Principles

Signal Radar is strictly **passive** and reads only public, aggregate data sources (infrastructure, networks, grids, markets, public advisories). It never scans, probes, or tests third-party systems, never bypasses authentication or rate limits, and never tracks individuals.

API keys are optional and passed exclusively via environment variables / GitHub Secrets. All collectors and HTTP helpers redact credentials from URLs, logs, and error messages.

## Reporting a Vulnerability

If you discover a security issue (such as credential leakage, XSS in rendered snapshots, unsafe URL handling, or workflow privilege escalation):

1. **Do not** open a public issue with exploit details.
2. Use GitHub's **Private Vulnerability Reporting** ("Report a vulnerability" in the Security tab of this repository) or contact the maintainer via [st-automatisierung.de](https://st-automatisierung.de/).
3. Include reproduction steps and affected files.

We aim to acknowledge reports within 48 hours and release a fix as quickly as possible.
