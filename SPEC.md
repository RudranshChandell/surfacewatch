# SurfaceWatch — Project Specification

## Overview
Change-driven, evidence-backed External Attack Surface Management (EASM) and third-party supply chain intelligence platform built for AUreka (AU Small Finance Bank Hackathon, Theme 4).

## Core Design Principles
1. **Deterministic Core, AI for Judgement:** Version matching, CVSS/EPSS/KEV lookups, risk scores, rankings, and change detection are rule-based and reproducible. AI (Amazon Bedrock or local Ollama fallback) is strictly used for asset attribution reasoning, environment classification, CVE applicability judgement (false-positive reduction), and plain-language attack path explanations. AI never silently alters numeric risk scores.
2. **Evidence & Confidence First:** Every discovered asset, technology, CVE, and third-party dependency stores concrete evidence (headers, DNS records, cert SANs, script URLs) and a numeric confidence score (0.0 to 1.0).
3. **Authorised & Passive First:** A hard Scope Allowlist Guard blocks any domain/IP/CIDR not explicitly authorised before any collector runs. Passive/non-intrusive collection only (crt.sh, DNS, RDAP/WHOIS, NVD, CISA KEV, EPSS, HTTP response headers/TLS metadata). Rate-limited, full audit log, human-in-the-loop before external ticketing.

## Architecture
- **Backend (ackend/):** Java 17, Spring Boot 3.x (Maven Wrapper ./mvnw), Apache Kafka (change/discovery event streaming), PostgreSQL (findings, evidence, scan history, audit logs), Redis (caching & fast lookups).
- **AI Integration:** Provider-agnostic LLM client supporting Amazon Bedrock (via AWS SDK / env vars) and local Ollama (http://localhost:11434) fallback, plus deterministic rule-based fallback so the pipeline never crashes offline.
- **Frontend (rontend/):** Next.js (React, TypeScript, Tailwind CSS) with interactive attack-surface graph visualization.
- **Infrastructure (docker-compose.yml):** Postgres, Redis, Apache Kafka (KRaft mode — no Zookeeper needed).

## Functional Requirements (All 6 Judging Areas)
1. **Asset Discovery & Attribution (25%):** Domains, subdomains, DNS (A/AAAA/CNAME/MX/TXT), TLS certs/SANs, IPs/ASNs, ports/TLS config; AI-assisted attribution to parent org and shadow-asset flagging.
2. **Environment Classification & API Inventory (15%):** Classify Production, UAT, QA, Dev, Testing, Sandbox; inventory REST, SOAP, GraphQL endpoints with version, auth status, exposure, and undocumented API flags.
3. **Tech Detection & CVE Mapping (20%):** Detect tech stack (product, version, evidence, confidence), map to NVD CVEs + CVSS + EPSS + CISA KEV, and run AI Applicability Judge to filter false positives.
4. **Third-Party & Supply Chain Paths (10%):** Detect CDNs, payment gateways, analytics, SaaS, JS libraries; trace multi-hop supply-chain attack paths with plain-language business impact.
5. **Risk Prioritisation & Continuous Monitoring (15%):** Deterministic risk formula (exposure, criticality, CVSS/EPSS/KEV, confidence) + Kafka-driven diff engine showing "What Changed Since Last Scan".
6. **Dashboard & Graph UI (5%):** Executive summary, asset/API/CVE/third-party inventories, interactive force/node graph (Org -> Assets -> Tech -> CVEs -> Third Parties), evidence drawer.

## Safety & Demo Scope
- NEVER scan unauthorized public targets.
- Demo runs against a rich seeded Mock Bank dataset (urum-bank-mock.in and subsidiaries/shadow assets) plus user-owned test domains explicitly added to the allowlist.
- All secrets via .env (never committed).
