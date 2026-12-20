# Signal Radar

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A522.18-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)](#self-hosting--local-setup)
[![Live Demo](https://img.shields.io/badge/Live-radar.st--automatisierung.de-0ea5e9)](https://radar.st-automatisierung.de/)

**An open-source, zero-dependency anomaly radar built on public passive telemetry.**

Signal Radar continuously reads public measurement data across networks, power grids, financial markets, and official advisories. For seven global risk domains, it evaluates whether current readings are statistically unusual compared to their own history — and whether **multiple independent domains converge at the same time**. It is a transparent measuring instrument, not a prediction engine.

- **Live:** [https://radar.st-automatisierung.de/](https://radar.st-automatisierung.de/)
- **Deutsch:** [README.de.md](README.de.md)

![Signal Radar Desktop View](frontend/design/renders/r4/desktop.png)

---

## What It Shows

- **7 Risk Topics (Levels 0–4):** Cyber Attack, War Escalation, Blackout & Energy Crisis, AI Incident, Financial Stress, Nuclear Incident, and Outbreaks — each scored from `0` (Calm) to `4` (Acute) with full drill-down to the individual measurement.
- **3D Telemetry Globe:** Georeferenced measurements plotted on a dark 3D globe (calm points subtle, anomalies highlighted), plus unscored context layers (earthquakes, natural events, disaster alerts) that never affect the score.
- **Rumor vs. Measurement Gap:** Separates public attention (search trends, Wikipedia views, forums — Class D, never scored) from hard infrastructure/market measurements (Classes A & B) and highlights the gap between hype and telemetry.
- **Historical Replay & Honest Limits:** Replays past real-world incidents (e.g., Iberian blackout 2025, Rogers outage 2022, Facebook outage 2021) alongside calm control windows — including documented misses.

## Core Principles

1. **Public, passive data only:** No scanning, probing, or testing third-party systems. No login or paywall circumvention.
2. **Zero personal tracking:** Only aggregate infrastructure, network, grid, and market telemetry — never individual accounts or profiles.
3. **Distrust in both directions:** Official statements and press reports are shown as unscored context, never proof. Conversely, a single noisy metric cannot trigger a high alert: every series is evaluated against its own historical baseline (robust Median/MAD), damped for known harmless causes (e.g., Patch Tuesday, month-end), and capped by **cross-domain convergence**.
4. **Zero-dependency architecture:** Pure TypeScript running natively on Node.js >= 22.18 (native type stripping, built-in `fetch` and `node:test`) and a static frontend with zero build step and zero `npm` dependencies — anyone can audit, fork, and self-host it in seconds.

## Current Coverage

- **7 scenarios** ([catalog/scenarios.json](catalog/scenarios.json))
- **138 collectors** (`src/collectors/*.ts`)
- **943 cataloged signals**, **372 wired to live collectors** ([docs/STATUS.md](docs/STATUS.md))
- **840+ automated tests** (`npm test`)

## How Scoring Works

Each series is compared exclusively against its own past values (Median / MAD). A single unusual domain can raise a topic at most to **Level 1**; higher levels require independent domains to deviate simultaneously. Attention signals (Class D) and context feeds (Class C) never enter the score.

Full mathematical specification: [docs/SCORING.md](docs/SCORING.md) · Calibration: [docs/CALIBRATION.md](docs/CALIBRATION.md).

## Honest Limits

We publish failures openly (see [backtest/REPORT.md](backtest/REPORT.md) and [live replays](https://radar.st-automatisierung.de/#replays)):

- **No advance warning:** Across historical replays, the radar confirmed events hours *after* onset, never before.
- **Corporate incidents are invisible in public telemetry:** Targeted company breaches (e.g., Change Healthcare, Colonial Pipeline, Log4Shell, MOVEit) rarely show up in open macro-level feeds.
- **Strict replay coverage:** Historical playback levels are not validated detections where fewer than 3 comparable domains are available in archive data.
- **Data source licenses:** While the Signal Radar codebase is MIT-licensed, several upstream public APIs carry their own terms or non-commercial clauses. See [docs/DATA-TERMS.md](docs/DATA-TERMS.md) and [docs/LICENSE-TODO.md](docs/LICENSE-TODO.md) before commercial redistribution of raw snapshots.

## Self-Hosting & Local Setup

Requires **Node.js >= 22.18**. No `npm install`, no bundler, no build step:

```bash
git clone https://github.com/TRW123123/signal-radar.git
cd signal-radar

npm test        # Run the full test suite
npm run replay  # Replay collectors against recorded fixtures (offline)
npm run serve   # Start local frontend at http://localhost:4173
npm run run     # Live collection + snapshot build (requires internet)
```

Other useful commands:

```bash
npm run collect                      # Fetch collectors only
npm run snapshot                     # Rebuild snapshot from local data/series/
python3 -I scripts/status_report.py  # Regenerate docs/STATUS.md
```

**Optional API Keys:** Collectors requiring an API key are automatically skipped without error when their environment variable is unset. See [docs/KEYS-NEEDED.md](docs/KEYS-NEEDED.md).

**CI / Cloudflare Workers Deployment:** `.github/workflows/collect.yml` collects and commits updated snapshots automatically; `.github/workflows/deploy-cloudflare.yml` deploys `frontend/` as a Cloudflare Workers static site. See [docs/DEPLOY.md](docs/DEPLOY.md).

## Contributing

New passive data sources, collectors, scenario improvements, and methodology critiques are very welcome:

- Rules & data ethics: [CONTRIBUTING.md](CONTRIBUTING.md)
- Writing a collector: [docs/COLLECTOR-GUIDE.md](docs/COLLECTOR-GUIDE.md)
- Open methodological questions: [docs/OPEN-QUESTIONS.md](docs/OPEN-QUESTIONS.md)
- Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## License & Maintainer

- **Code License:** [MIT License](LICENSE). Fonts in `frontend/assets/fonts/` are licensed under the SIL Open Font License 1.1. Upstream data attributions are listed in [docs/DATA-TERMS.md](docs/DATA-TERMS.md).
- **Maintained & hosted by:** [ST-Automatisierung](https://st-automatisierung.de/) — B2B automation, data systems, and AI engineering.
