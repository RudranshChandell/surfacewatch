# SurfaceWatch

**AUreka — AU Small Finance Bank Hackathon | Theme 4: AI-Powered External Attack Surface, Vulnerability and Third-Party Supply Chain Intelligence Platform**

SurfaceWatch is an authorised, passive-first External Attack Surface Management (EASM) and third-party supply-chain intelligence platform built for regulated financial institutions. It continuously maps external domains, shadow IT, APIs, technologies, CVEs, and vendor dependencies into a unified attack graph—scoring exposure with reproducible formulas while using pluggable AI strictly to judge vulnerability applicability, explain reasoning, and translate technical risk into plain-language business impact.

---

## Core Design Principles

1. **Deterministic Core / AI for Judgement** — Rule-based logic handles allowlist enforcement, asset attribution, CVE correlation, and numeric risk scoring (`0.0–100.0`). AI only judges applicability (`APPLICABLE`, `LIKELY_FALSE_POSITIVE`, `NEEDS_REVIEW`), explains reasoning, and summarizes supply-chain impact—it never silently alters a numeric risk score.
2. **Evidence & Confidence First** — Every asset, API endpoint, technology fingerprint, CVE finding, and third-party dependency stores concrete passive evidence (e.g., HTTP headers, TLS SANs, DNS CNAMEs, OpenAPI/WSDL signatures) alongside a `0.0–1.0` confidence score and explicit human approval before ticketing (`TICKET_APPROVED`).
3. **Authorised & Passive First** — A mandatory, fail-closed `ScopeGuardService` validates every scan target against the active database allowlist (exact domain, dot-bounded subdomain suffix, or IPv4 CIDR) before any discovery logic runs. Out-of-scope targets are immediately blocked with HTTP `403 Forbidden` and recorded in the immutable audit trail.

---

## Architecture Summary

```mermaid
flowchart LR
  UI["Next.js 15 Dashboard (TypeScript + Tailwind)"] --> API["Spring Boot 3.4.5 API (Java 17)"]
  API --> GUARD["ScopeGuardService (Allowlist + 403)"]
  API --> DB["PostgreSQL 16 (System of Record)"]
  API --> AI["Pluggable AI Judge (mock | ollama | bedrock)"]
  API --> KAFKA["Apache Kafka 3.8 KRaft (surfacewatch.discovery.events)"]
  KAFKA --> CONSUMER["DiscoveryEventConsumer"]
  CONSUMER --> DB
  CONSUMER --> REDIS["Redis 7 (Event Counters / Cache)"]
```

| Layer | Technology | Role |
| :--- | :--- | :--- |
| **Backend API** | Java 17, Spring Boot `3.4.5`, Spring Data JPA, Maven Wrapper | REST APIs, `ScopeGuardService`, deterministic risk engine, seeders, passive/mock discovery |
| **Event Pipeline** | Apache Kafka `3.8.0` (single-node KRaft, no Zookeeper) | Streams `surfacewatch.discovery.events` for asynchronous drift timelines and audit logging |
| **Database** | PostgreSQL `16-alpine` (`:5432`) | Stores allowlist entries, audit logs, assets, APIs, technologies, CVEs, third parties, and events |
| **Cache & Counters** | Redis `7-alpine` (`:6379`) | Tracks live event counters with graceful fallback if unavailable |
| **Frontend** | Next.js `15` (App Router), React `19`, TypeScript, Tailwind CSS, `lucide-react` | Dark-mode 6-tab SOC dashboard with zero-dependency interactive SVG attack graph |
| **AI Judge** | `AI_PROVIDER=mock \| ollama \| bedrock` | Deterministic offline reasoning (`mock` default), local Ollama `/api/generate`, or Amazon Bedrock adapter stub |

---

## Feature Coverage (6 Judging Areas)

| Judging Area | Implementation |
| :--- | :--- |
| **1. Asset Discovery & Shadow IT** | `ScopeGuardService` + `DiscoveryService` (`mock` & safe passive DNS/`crt.sh` lookup with short timeouts). Flags unregistered assets outside CMDB (e.g., `promo-loans-2026.aurum-bank-mock.in` via wildcard TLS SAN & DNS CNAME) and simulates new drift via `POST /api/scans/simulate-change` (`new-upi-gateway.aurum-bank-mock.in`). |
| **2. Environment & API Inventory** | Classifies assets across `PRODUCTION`, `UAT`, `QA`, `DEV`, `TESTING`, `SANDBOX`, and `UNKNOWN`. Discovers `REST`, `SOAP`, and `GRAPHQL` endpoints with auth, exposure (`EXTERNAL`, `INTERNAL_LEAKED`, `PARTNER`), and documentation status (highlighting undocumented routes such as `/internal/v1/kyc-debug` and `/graphql`). |
| **3. Tech & CVE Mapping + AI Applicability Judge** | Correlates fingerprinted technologies (`Apache HTTP Server`, `OpenSSL`, `Spring Framework`, `Log4j`, `libcurl`, `jQuery`, `Node.js`, `WordPress`, etc.) with CVEs (`CVSS`, `EPSS`, `CISA KEV`). `AiJudgeService` classifies applicability (`APPLICABLE` vs. `LIKELY_FALSE_POSITIVE`), excluding WAF-mitigated or unreachable findings from risk inflation. Includes human-in-the-loop ticket approval (`POST /api/vulnerabilities/{id}/approve-ticket`). |
| **4. Third-Party Supply-Chain Paths** | Tracks `CDN`, `PAYMENT`, `ANALYTICS`, `SAAS`, and `OPEN_SOURCE` dependencies (e.g., Cloudflare, Razorpay SDK, Auth0 SSO, Google Analytics 4, jQuery CDN, external campaign pages) with multi-hop attack path chains and plain-language business impact summaries. |
| **5. Deterministic Risk Scoring & Kafka Drift Monitoring** | `RiskScoringService` computes reproducible `0.0–100.0` scores combining environment/legacy/WAF exposure, applicable CVEs (CVSS + EPSS + CISA KEV boost; `LIKELY_FALSE_POSITIVE` skipped), undocumented/unauthenticated/leaked APIs, shadow asset penalty, and third-party risk—persisting a transparent `riskBreakdownJson` per asset. Kafka streams every discovery/drift/block event to `ScanEvent`. |
| **6. Interactive Attack Graph & Dashboard** | 6-tab dark-mode SOC console (`Overview & Graph`, `Assets & APIs`, `CVEs & AI Judge`, `Third-Party Paths`, `Changes & Audit`, `Evaluation`) featuring a pan/zoom layered SVG DAG (**Org → Assets / Shadow Assets → Technologies → CVEs → Third Parties**), node-type filters, hover edge highlighting, click-to-inspect evidence panel, inline Allowlist Guard tester, and one-click drift simulator. |

---

## Key REST Endpoints

| Endpoint | Purpose |
| :--- | :--- |
| `GET /api/health` | Service status and active `aiProvider` |
| `GET /api/overview` | Live executive KPIs (assets, shadow IT, APIs, CVEs, filtered FPs, third parties, risk scores) |
| `GET /api/assets` (`?shadowOnly=true`) | Asset inventory with risk scores and transparent breakdown JSON |
| `GET /api/apis` (`?undocumentedOnly=true`) | API inventory across REST, SOAP, and GraphQL |
| `GET /api/technologies` | Detected technologies with versions and evidence |
| `GET /api/vulnerabilities` (`?applicableOnly=true`) | CVEs with CVSS, EPSS, CISA KEV, AI verdict, and reasoning |
| `POST /api/vulnerabilities/{id}/approve-ticket` | Human-in-the-loop ticket approval + `TICKET_APPROVED` audit log |
| `GET /api/third-parties` | Supply-chain dependencies, attack paths, and business impact |
| `GET /api/graph` | `{ nodes, edges }` graph payload for the interactive attack surface graph |
| `GET /api/evaluation` | Live DB-computed evaluation metrics (FP reduction rate, shadow count, confidence, evidence counts) |
| `GET /api/allowlist` / `POST /api/allowlist` | View or add authorised scope entries |
| `GET /api/audit-logs` | Latest 50 immutable audit log entries |
| `GET /api/events` | Latest 50 Kafka-persisted `ScanEvent` drift entries |
| `POST /api/scans/discover` | Guarded discovery (`{ "target": "...", "mode": "mock" \| "passive" }`) |
| `POST /api/scans/simulate-change` | Injects `new-upi-gateway.aurum-bank-mock.in` and emits Kafka drift events |

---

## Local Setup & Run Commands

### Prerequisites
- Docker Desktop (for PostgreSQL, Redis, and Kafka)
- Java 17 (`JAVA_HOME` configured)
- Node.js & npm

### 1. Configure Environment & Start Infrastructure
```powershell
Copy-Item .env.example .env
docker compose up -d
```
Wait until `surfacewatch-postgres`, `surfacewatch-redis`, and `surfacewatch-kafka` report `(healthy)` via `docker compose ps`.

### 2. Start the Spring Boot Backend
```powershell
cd C:\Project\surfacewatch\backend
.\mvnw.cmd spring-boot:run
```
Runs at `http://localhost:8080` and idempotently seeds the `aurum-bank-mock.in` mock bank environment on startup (`DataSeeder` → `IntelligenceSeeder`).

To run the backend unit and slice test suite (`10` tests covering `HealthController`, `ScanController` 403 mapping, `ScopeGuardService`, `RiskScoringService`, and `IntelligenceQueryService`):
```powershell
cd C:\Project\surfacewatch\backend
.\mvnw.cmd test
```

### 3. Start the Next.js Frontend
```powershell
cd C:\Project\surfacewatch\frontend
npm install
npm run dev
```
Open `http://localhost:3000`.

### Optional AI Provider Configuration (`.env`)
- **Default (offline/demo):** `AI_PROVIDER=mock`
- **Local Ollama:** `AI_PROVIDER=ollama`, `OLLAMA_BASE_URL=http://localhost:11434`, `OLLAMA_MODEL=llama3.2` (falls back gracefully to deterministic reasoning if unreachable)
- **Amazon Bedrock:** `AI_PROVIDER=bedrock`, `AWS_REGION=ap-south-1`, `BEDROCK_MODEL_ID=anthropic.claude-3-haiku-20240307-v1:0` (adapter stub with automatic fallback when AWS credentials are absent)

---

## Verify the Allowlist Guard (`403 Forbidden`)

With the backend running on `http://localhost:8080`:

```powershell
# Blocked out-of-scope target -> expects HTTP 403 Forbidden + TARGET_BLOCKED audit log
curl.exe -i -X POST http://localhost:8080/api/scans/discover `
  -H "Content-Type: application/json" `
  -d '{\"target\":\"evil-external.com\",\"mode\":\"mock\"}'

# Allowed target under active scope -> expects HTTP 200 OK + TARGET_ALLOWED audit log
curl.exe -i -X POST http://localhost:8080/api/scans/discover `
  -H "Content-Type: application/json" `
  -d '{\"target\":\"api.aurum-bank-mock.in\",\"mode\":\"mock\"}'

# Trigger live Kafka drift event (new-upi-gateway.aurum-bank-mock.in)
curl.exe -i -X POST http://localhost:8080/api/scans/simulate-change

# Inspect audit trail and live evaluation metrics
curl.exe http://localhost:8080/api/audit-logs
curl.exe http://localhost:8080/api/evaluation
```

*(In the UI, you can also click the **Try evil-external.com (403)**, **Try api.aurum-bank-mock.in (200)**, and **Simulate Drift** buttons directly in the header bar.)*

---

## Demo Scope & Safety Note

All evaluation metrics exposed on `GET /api/evaluation` and the **Evaluation** tab are computed live from the PostgreSQL database against the seeded synthetic **`aurum-bank-mock.in`** dataset (`8` baseline assets including `1` shadow asset, `10` API endpoints, `12` technologies, `7` vulnerability findings, and `6` third-party dependencies). No unauthorized public targets are scanned, and no active exploitation or intrusive port scanning is performed.
