# HemoRelay

**Inter-Blood-Bank Inventory Matching, Expiry-First Rescue & Atomic Transfer Platform on AWS**

* **Live App (AWS Amplify):** https://hemorelay.amplify.app/
* **API Health Check (`ap-south-1`):** https://arqdv1847h.execute-api.ap-south-1.amazonaws.com/v1/health
* **Testing & Verification Guide:** [docs/testing.md](docs/testing.md) · **Build Roadmap:** [docs/roadmap.md](docs/roadmap.md)

| Demo Blood Bank | Cognito Email | Password |
| --- | --- | --- |
| Sassoon General Hospital Pune (`MH-SBTC-102`) | `sassoon@hemorelay.in` | `HemoRelay@2026` |
| Jankalyan Blood Centre Pune (`MH-SBTC-101`) | `jankalyan@hemorelay.in` | `HemoRelay@2026` |
| KEM Hospital Blood Bank Mumbai (`MH-SBTC-104`) | `kem@hemorelay.in` | `HemoRelay@2026` |

---

## 1. Executive Summary & Problem Statement

### 1.1 Verified Real-World Problem

Every November–January across India, hospital blood banks experience a severe supply-coordination failure driven by three documented factors:

1. **Winter Donor Drop (50–65%):** As colleges close for winter breaks and corporate donation camps pause, monthly blood collections plunge sharply. In Pune, KEM Hospital reported collections dropping from ~700 units to ~350 units/month (forcing postponement of liver transplants and straining ~50 transfusion-dependent thalassemia patients), while Sanjeevani Blood Centre fell from ~1,000 to 300–400 units/month.
2. **Preventable Platelet Expiry:** Platelet concentrates (`RDP`/`SDP`) have a strict **5-day (120-hour) shelf life**. A 3-year retrospective Indian tertiary hospital study (*PMC9720350*) recorded platelet discard rates of **31.56% to 45.03%** (compared to 1.67%–3.03% for Packed Red Blood Cells), with **shelf-life expiry causing 78%–91% of all platelet discards**.
3. **Read-Only Discovery & Concurrency Chaos:** While India's National Blood Transfusion Council (NBTC) explicitly authorizes bulk inter-blood-bank transfers across public, NGO, and private licensed blood banks—including across state borders (*Lok Sabha Annexure AU1123*)—existing digital portals remain read-only. The official **ABDM UHI Blood Bank API** (backed by e-RaktKosh) supports only `search` / `on_search` discovery, explicitly marks unit reservation/booking as unsupported, and warns that stock counts may lag. Public aggregators similarly caution that listings can be up to 7 days old and require phone verification. In practice, hospitals coordinate via phone calls and WhatsApp groups, resulting in simultaneous double-claims on rare blood groups while expiring platelets go unused kilometers away.

### 1.2 Solution Summary

**HemoRelay** provides a licensed bank-to-bank coordination layer built on AWS serverless infrastructure:

* **Expiry-First Matching (FEFO):** Scores and ranks nearby compatible units so viable units closest to expiry are transferred and transfused first, while automatically excluding units that would expire before transit and clinical cross-matching complete.
* **Atomic Reservation Locking:** Uses Amazon DynamoDB ACID `TransactWriteItems` with optimistic version locking, idempotency keys, and 15-minute reservation leases so concurrent hospital claims never double-book a unit.
* **Cold-Chain & Audit Enforcement:** Validates component-specific dispatch/arrival temperatures, automates 15-minute EventBridge expiry sweeps and `<12h` SNS alerts, and stores SHA-256 hashed NBTC Form A/B digital receipts in Amazon S3.

---

## 2. Scope & Boundaries

### 2.1 In-Scope (MVP Deliverables)

* Verified blood-bank authentication via Amazon Cognito (`custom:bankId`, `custom:city`, `custom:licenseNo`).
* Blood unit registration with mandatory TTI non-reactive confirmation and automatic shelf-life computation.
* Component-specific ABO/Rh compatibility matcher (RBC antigen rules for `PRBC`; plasma antibody rules for `RDP`/`SDP`/`FFP`) with FEFO ranking and safety-margin filtering.
* Atomic 1-click unit claim (`TransactWriteItems`) with `HTTP 409 Conflict` detection and automated next-best fallback candidates.
* Cold-chain handoff workflow (Supplier Dispatch with temp validation → Recipient Receipt → Immutable S3 JSON receipt with SHA-256 hash & 5-minute presigned URL).
* Automated 15-minute EventBridge Watchdog Lambda reclaiming lapsed leases and sending SNS `<12h` expiry alerts (plus manual demo trigger endpoint).
* Automated `pytest` rule suite and 50-way concurrent claim load test against live AWS API Gateway.

### 2.2 Explicit Non-Goals

* Direct donor-to-patient public listings (transfers are strictly licensed blood bank to licensed blood bank per NBTC guidelines).
* External paid mapping/GPS courier APIs (uses deterministic Haversine road-adjusted travel time).
* Server-side PDF rendering binaries on Lambda (stores canonical JSON audit receipts in S3 and renders printable views client-side).
* Direct write integration with government e-RaktKosh servers (not publicly available).

---

## 3. System Architecture

To maximize reliability, local testability, and delivery speed for a two-engineer build without sacrificing production cloud patterns, the backend consolidates REST routes into **one FastAPI Lambda (`Mangum`)** paired with **one dedicated EventBridge Watchdog Lambda**, deployed via **AWS SAM (`template.yaml`)** in `ap-south-1`.

```text
                ┌──────────────────────────────────────────────┐
                │          AWS Amplify (HTTPS Hosting)         │
                │    React + TypeScript + Tailwind + Zustand   │
                └──────────────┬──────────────────┬────────────┘
                               │ JWT Auth         │ HTTPS REST
                               ▼                  ▼
                ┌──────────────────────┐  ┌──────────────────────────────┐
                │    Amazon Cognito    │  │  Amazon API Gateway (HTTP)   │
                │   Verified Bank Pool │─▶│     JWT Authorizer + CORS    │
                └──────────────────────┘  └──────────────┬───────────────┘
                                                         │
                                                         ▼
                                          ┌──────────────────────────────┐
                                          │  API Lambda (FastAPI+Mangum) │
                                          │  • Inventory & Clinical Rules│
                                          │  • FEFO Compatibility Matcher│
                                          │  • Atomic TransactWrite Claim│
                                          │  • Temp-Checked Handoff + S3 │
                                          └──────────┬───────────┬───────┘
                                                     │           │
                                       ┌─────────────▼──┐     ┌──▼───────────────┐
                                       │ Amazon DynamoDB│     │    Amazon S3     │
                                       │ HemoRelayTable │     │ Audit Receipts   │
                                       │ (3 GSIs + TTL) │     │ (Form A/B JSON)  │
                                       └────────▲───────┘     └──────────────────┘
                                                │
           ┌────────────────────┐     ┌─────────┴──────────────┐     ┌──────────────┐
           │ Amazon EventBridge │────▶│    Watchdog Lambda     │────▶│  Amazon SNS  │
           │ (rate: 15 minutes) │     │ • Reclaim >15m leases  │     │ <12h Expiry  │
           └────────────────────┘     │ • Mark expired units   │     │ Email Alerts │
                                      │ • Broadcast <12h stock │     └──────────────┘
                                      └────────────────────────┘

```

### 3.1 AWS Service Mapping

| AWS Service | Role in HemoRelay | Engineering Rationale |
| --- | --- | --- |
| **AWS SAM (`template.yaml`)** | Infrastructure-as-Code | Reproducible single-command deployment (`sam build --use-container && sam deploy`) with least-privilege IAM policies. |
| **Amazon API Gateway (HTTP API)** | Public REST Ingress | Low-latency routing with native Cognito JWT Authorizer rejecting unauthenticated traffic before Lambda invocation. |
| **AWS Lambda (Python 3.13, `arm64`)** | Serverless Compute | Hosts `api_lambda` (FastAPI via `Mangum`) and `watchdog_lambda` with zero idle infrastructure cost. |
| **Amazon DynamoDB (`PAY_PER_REQUEST`)** | Primary Transactional Store | Single-table design with 3 GSIs, ACID `TransactWriteItems`, optimistic concurrency, and TTL cleanup. |
| **Amazon Cognito** | Identity & Access Control | Verifies licensed blood-bank operators and injects `custom:bankId`, `custom:city`, and `custom:licenseNo` into JWT claims. |
| **Amazon EventBridge** | Scheduled Orchestration | Triggers `watchdog_lambda` every 15 minutes to reclaim ghost reservations and escalate imminent expiry. |
| **Amazon SNS** | Regional Alert Fan-Out | Publishes `<12h` urgent platelet rescue alerts to subscribed city blood banks. |
| **Amazon S3 (Versioning Enabled)** | Immutable Audit Vault | Archives SHA-256 hashed NBTC Form A/B JSON receipts retrieved via 5-minute SigV4 presigned URLs. |
| **AWS Amplify** | Frontend Hosting | Continuous Git deployment providing a public HTTPS demo URL. |

---

## 4. Clinical Logic & Ranking Algorithms

### 4.1 Component Shelf-Life & Cold-Chain Validation Rules

Loaded directly from `data/hemorelay_clinical_component_rules.csv` (aligned with WHO Collaborating Centre, NBTC, and ISBT cold-chain standards):

| Component Code | Clinical Name | Shelf Life | Storage Temp | Valid Dispatch / Arrival Temp | Agitation Required | Escalation Tiers |
| --- | --- | --- | --- | --- | --- | --- |
| `RDP` | Random Donor Platelets | 120 hrs (5 days) | 20.0–24.0°C | **20.0–24.0°C** | Yes | 24h / 12h / 6h |
| `SDP` | Single Donor Platelets | 120 hrs (5 days) | 20.0–24.0°C | **20.0–24.0°C** | Yes | 24h / 12h / 6h |
| `PRBC_CPDA1` | Packed Red Blood Cells (CPDA-1) | 840 hrs (35 days) | 2.0–6.0°C | **2.0–10.0°C** | No | 72h / 24h / 12h |
| `PRBC_SAGM` | Packed Red Blood Cells (SAGM) | 1008 hrs (42 days) | 2.0–6.0°C | **2.0–10.0°C** | No | 72h / 24h / 12h |
| `FFP_FROZEN` | Fresh Frozen Plasma (Frozen) | 8760 hrs (365 days) | -40.0 to -30.0°C | **-30.0 to -18.0°C** | No | 720h / 168h / 48h |
| `FFP_THAWED` | Fresh Frozen Plasma (Post-Thaw) | 24 hrs | 1.0–6.0°C | **1.0–6.0°C** | No | 12h / 6h / 3h |

### 4.2 Component-Aware ABO/Rh Compatibility Matrix

Loaded directly from `data/hemorelay_abo_rh_compatibility.csv`:

* **Red Blood Cells (`PRBC`):** Governed by donor RBC antigens (`O-` is universal donor). Exact ABO+Rh match scores `1.0`; compatible secondary match scores `0.75`.
* **Platelets (`RDP`/`SDP`) & Plasma (`FFP`):** Governed by donor plasma antibodies (`AB` is universal plasma donor; `O` plasma is restricted to `O` recipients). Exact match scores `1.0`; compatible plasma match scores `0.75`; `Rh+` platelets matched to an `Rh-` recipient score `0.55` and attach the mandatory clinical warning: `RH_PROPHYLAXIS_FLAG: Rh+ platelets to Rh- recipient; consider Anti-D immunoglobulin`.

### 4.3 Expiry-First (FEFO) Scoring & Safety Cutoff

1. **Road-Adjusted Transit ETA:**

$$d_{\text{road}} = 1.35 \times \text{Haversine}(\text{lat}_1, \text{lng}_1, \text{lat}_2, \text{lng}_2)$$


$$t_{\text{transit}} = \left\lceil \frac{d_{\text{road}}}{25\text{ km/h}} \times 60 \right\rceil + 10\text{ min (handling)}$$


2. **Hard Clinical Safety Filters:**
* Exclude if `status != "AVAILABLE"` or `bankId == requesterBankId`.
* Exclude if $t_{\text{transit}} > t_{\text{max}}$ (default cap: 180 min for platelets to limit agitation pause; 240 min for PRBC).
* Exclude if $\text{expiresAt} \le \text{now} + t_{\text{transit}} + 7200\text{ s}$ (mandatory 2-hour clinical cross-match & transfusion prep buffer).


3. **Weighted Utility Score $S(u) \in [0, 100]$:**

$$S(u) = 100 \times \Big( 0.50 \cdot U_{\text{expiry}}(u) + 0.30 \cdot U_{\text{transit}}(u) + 0.20 \cdot U_{\text{compat}}(u) \Big)$$


* $U_{\text{expiry}}(u) = \exp\!\left(-\frac{t_{\text{rem\_hrs}} - t_{\text{transit\_hrs}} - 2.0}{\tau}\right)$ where $\tau = 18$ for platelets and $\tau = 72$ for `PRBC`.
* $U_{\text{transit}}(u) = \max\!\left(0,\; 1 - \frac{t_{\text{transit}}}{t_{\text{max}}}\right)$.
* $U_{\text{compat}}(u) \in \{1.0, 0.75, 0.55\}$.



---

## 5. Data Provenance & Database Design

### 5.1 Data Assets & Transparency

| File / Source | Type | Provenance & Usage |
| --- | --- | --- |
| `data/hemorelay_blood_banks_real.csv` + Official MoHFW `blood-banks.csv` (Kaggle / AIKosh GODL) | **Real Public Data** | Licensed Indian blood bank names, addresses, pin codes, phones, and verified geo-coordinates. |
| `data/hemorelay_clinical_component_rules.csv` | **Real Clinical Standards** | WHO / NBTC / ISBT shelf-life, storage, and transport temperature guardrails loaded into FastAPI validation. |
| `data/hemorelay_abo_rh_compatibility.csv` | **Real Medical Matrix** | 99-row immunohematology lookup for PRBC vs. Platelet/FFP matching. |
| `data/hemorelay_blood_units_empty_template.csv` | **Operational Input Schema** | Individual blood-bag segment numbers and expiry timestamps are protected hospital records not publicly available via API. Units are entered live via `POST /inventory/units` (or imported through this schema for demo verification). |

### 5.2 DynamoDB Single-Table Schema (`HemoRelayTable`)

* **Billing Mode:** `PAY_PER_REQUEST` | **TTL Attribute:** `ttlEpoch`

| Entity | `PK` | `SK` | Key Attributes |
| --- | --- | --- | --- |
| **Blood Bank** | `BANK#<bankId>` | `PROFILE` | `name`, `licenseNo`, `city`, `state`, `address`, `pincode`, `phone`, `lat`, `lng`, `category` |
| **Blood Unit** | `UNIT#<unitId>` | `METADATA` | `bankId`, `bankName`, `city`, `state`, `lat`, `lng`, `component`, `bloodGroup`, `segmentNo`, `ttiStatus`, `collectedAt`, `expiresAt`, `status`, `version`, `leaseExpiresAt`, `reservedByBankId`, `transferId`, `alertSent12h`, `ttlEpoch` |
| **Transfer Order** | `TRANSFER#<transferId>` | `METADATA` | `supplierBankId`, `recipientBankId`, `unitIds[]`, `component`, `bloodGroup`, `status`, `dispatchTempC`, `arrivalTempC`, `courierName`, `vehicleNo`, `interStateFlag`, `auditS3Key`, `integritySha256`, `createdAt`, `completedAt` |
| **Idempotency Lock** | `IDEMP#<clientKey>` | `LOCK` | `transferId`, `createdAt`, `ttlEpoch` (`now + 86400`) |

### 5.3 Global Secondary Indexes (GSIs)

| Index Name | Partition Key | Sort Key | Access Pattern Served |
| --- | --- | --- | --- |
| **`GSI1` (MatchIndex)** | `STOCK#<city>#<component>#<bloodGroup>` | `<status>#<expiresAtEpoch>` | Fetch `AVAILABLE` units sorted ascending by expiry (`BEGINS_WITH("AVAILABLE#")`) — zero table scans. |
| **`GSI2` (BankIndex)** | `BANK#<bankId>` | `<entityType>#<status>#<timestamp>` | Retrieve a bank's stock, incoming claims, and outgoing dispatches. |
| **`GSI3` (ExpiryIndex)** | `ACTIVE_STATUS#<status>` | `<expiresAtEpoch>#<unitId>` | Used by `watchdog_lambda` to query only `AVAILABLE` units expiring within 12 hours or `RESERVED` leases past timeout. |

### 5.4 Architectural Note on DynamoDB TTL Latency

Per AWS documentation, DynamoDB deletes TTL-expired items asynchronously in the background (typically within hours to a few days). **HemoRelay never trusts TTL deletion for medical safety or lock expiration:**

1. All read queries and `TransactWriteItems` conditions enforce `expiresAt > :nowEpoch` in real time.
2. `watchdog_lambda` (EventBridge every 15 minutes) actively flips lapsed 15-minute `RESERVED` leases back to `AVAILABLE` and marks expired units `EXPIRED`.
3. `ttlEpoch` is set to `expiresAt + 604800` (7 days) strictly for zero-WCU storage garbage collection.

---

## 6. Atomic Concurrency Control & State Machine

### 6.1 Unit & Transfer Lifecycle

```text
[INGESTED (TTI NON-REACTIVE)]
              │
              ▼
         (AVAILABLE) ◀───────────────────────────┐
          │       │                              │ (15-min lease expiry via Watchdog
          │       └─► EventBridge Watchdog:      │  OR manual cancellation)
          │           <12h SNS Rescue Alert      │
          │                                      │
          │ POST /transfers/claim                │
          │ (DynamoDB TransactWriteItems)        │
          ▼                                      │
         (RESERVED — 15-min lease) ──────────────┘
          │
          │ POST /transfers/{id}/dispatch (Temp Guardrail Check)
          ▼
        (IN_TRANSIT)
          │
          │ POST /transfers/{id}/receive (Arrival Temp + SHA-256 S3 Receipt)
          ▼
         (RECEIVED)

```

### 6.2 ACID Transaction Specification (`TransactWriteItems`)

Executed via low-level `boto3.client("dynamodb")` using `ClientRequestToken=idempotency_key[:36]`:

1. **`Put` `IDEMP#<idempotencyKey>`** — `ConditionExpression: attribute_not_exists(PK)` (prevents duplicate claims on network retries).
2. **`Put` `TRANSFER#<transferId>`** — `ConditionExpression: attribute_not_exists(PK)`.
3. **`Update` `UNIT#<unitId>`** (for every requested unit) — sets `status = "RESERVED"`, `version = version + 1`, `leaseExpiresAt = now + 900`, updates `GSI1SK` and `GSI3PK`, guarded by:
```sql
attribute_exists(PK)
AND #status = :AVAILABLE
AND expiresAt > :minSafeExpiry
AND #version = :expectedVersion

```



On `TransactionCanceledException`, the backend parses `CancellationReasons`, returns **`HTTP 409 Conflict`** listing the exact contended `unitIds`, and executes a fresh `GSI1` query to attach `fallbackCandidates` so the operator can re-claim in one click.

---

## 7. REST API Contract

**Base URL:** `https://<api-id>.execute-api.ap-south-1.amazonaws.com/v1`

**Authentication:** `Authorization: Bearer <cognito-id-token>` on all routes except `/health`.

| Method | Path | Purpose | Status Codes |
| --- | --- | --- | --- |
| `GET` | `/health` | Health check & DynamoDB connectivity | `200` |
| `GET` | `/banks/me` | Active authenticated bank profile & KPI counts | `200`, `401` |
| `POST` | `/inventory/units` | Register TTI-verified unit & compute `expiresAt` | `201`, `400` |
| `GET` | `/inventory/my-bank` | List bank inventory grouped by expiry urgency | `200` |
| `POST` | `/match/search` | Run FEFO compatibility matcher & transit filter | `200`, `400` |
| `POST` | `/transfers/claim` | Atomic reservation (`Idempotency-Key` header required) | `201`, `409` |
| `GET` | `/transfers/my-bank` | List incoming & outgoing transfers | `200` |
| `POST` | `/transfers/{id}/dispatch` | Validate box temp (`20–24°C` / `2–10°C`) & dispatch | `200`, `400`, `403` |
| `POST` | `/transfers/{id}/receive` | Confirm arrival temp & write SHA-256 S3 audit JSON | `200`, `400`, `403` |
| `POST` | `/transfers/{id}/cancel` | Atomically release `RESERVED` lease back to `AVAILABLE` | `200`, `409` |
| `GET` | `/transfers/{id}/receipt` | Return 5-minute S3 SigV4 presigned receipt URL | `200`, `404` |
| `POST` | `/demo/trigger-watchdog` | Execute Watchdog sweep on demand (live demo verification) | `200` |

### Key Payload Schemas

**`POST /match/search` Request**

```json
{
  "component": "RDP",
  "bloodGroup": "B+",
  "unitsNeeded": 2,
  "maxTransitMinutes": 60,
  "includeCompatible": true
}

```

**`POST /match/search` Response (`200 OK`)**

```json
{
  "requestBankId": "bank_sassoon_pune",
  "evaluatedCount": 12,
  "rejectedUnsafeExpiry": 1,
  "candidates": [
    {
      "unitId": "u_9f82a1",
      "bankId": "bank_jankalyan_pune",
      "bankName": "Jankalyan Blood Centre",
      "component": "RDP",
      "bloodGroup": "B+",
      "hoursRemaining": 8.4,
      "estimatedTransitMins": 22,
      "distanceKm": 4.1,
      "matchType": "EXACT",
      "warning": null,
      "score": 89.4,
      "scoreBreakdown": { "expiry": 0.78, "transit": 0.63, "compat": 1.0 },
      "version": 1
    }
  ]
}

```

**`POST /transfers/claim` Conflict Response (`409 Conflict`)**

```json
{
  "error": "UNIT_ALREADY_CLAIMED",
  "message": "One or more units were claimed by another blood bank.",
  "conflictedUnitIds": ["u_9f82a1"],
  "fallbackCandidates": [
    { "unitId": "u_7c41d9", "bankName": "SANJEEVANI BLOOD CENTRE", "hoursRemaining": 14.2, "score": 79.8, "version": 1 }
  ]
}

```

---

## 8. Frontend Architecture & User Interface

Built with **React + TypeScript + Vite + Tailwind CSS + Zustand** and hosted on **AWS Amplify**.

| Route | View Name | Core Functionality |
| --- | --- | --- |
| `/login` | Bank Sign-In | Cognito email/password auth + quick-fill demo bank buttons for pre-provisioned test accounts. |
| `/match` | Shortage Matcher | Component/blood-group search bar, ranked candidate cards (expiry badges: `<6h` Red, `<12h` Amber, `>24h` Emerald), FEFO score breakdown bars, 1-click atomic claim (generates `crypto.randomUUID()` `Idempotency-Key`), and `409 Conflict` fallback modal. |
| `/inventory` | My Inventory & Expiry Radar | KPI strip (`Available`, `Critical <12h`, `Reserved Leases`, `Rescued`), Add Unit drawer (enforcing TTI non-reactive checkbox), and "Run Watchdog Sweep" trigger. |
| `/transfers` | Transfers & S3 Audit Receipts | Incoming Claims tab (live 15-min lease timer + Arrival Temp modal), Outgoing Dispatches tab (Dispatch Temp modal with inline clinical range validation), and printable NBTC Form A/B S3 Receipt modal with SHA-256 hash. |

---

## 9. Security, IAM Least-Privilege & S3 Compliance Record

### 9.1 Least-Privilege IAM Policies (`template.yaml`)

* **`ApiLambdaRole`:**
* `dynamodb:GetItem`, `PutItem`, `UpdateItem`, `Query`, `BatchGetItem` scoped strictly to `HemoRelayTable` ARN and `HemoRelayTable/index/*` (no `dynamodb:Scan`, no `*`).
* `s3:PutObject`, `s3:GetObject` scoped strictly to `arn:aws:s3:::hemorelay-audit-${AWS::AccountId}/*`.


* **`WatchdogLambdaRole`:**
* `dynamodb:Query`, `UpdateItem` scoped strictly to `HemoRelayTable` and `GSI3`.
* `sns:Publish` scoped strictly to `HemoRelayExpiryTopic`.



### 9.2 Immutable S3 Receipt Format (`s3://<audit-bucket>/transfers/<transferId>/receipt.json`)

```json
{
  "schemaVersion": "1.0",
  "nbtcReference": "D.O. No. S-12015/04/2015-NBTC",
  "transferId": "tr_20261218_0042",
  "interStateFlag": false,
  "reportingAuthority": "SBTC_MAHARASHTRA",
  "formATransferRequest": {
    "recipientBankId": "bank_sassoon_pune",
    "requestedAt": "2026-12-18T14:10:00Z",
    "reason": "Urgent thrombocytopenia transfusion"
  },
  "formBIssueAndReceipt": {
    "supplierBankId": "bank_jankalyan_pune",
    "units": [
      { "unitId": "u_9f82a1", "component": "RDP", "bloodGroup": "B+", "segmentNo": "SEG-2026-88412", "ttiStatus": "NON_REACTIVE", "expiresAt": "2026-12-18T22:30:00Z" }
    ],
    "dispatchTempC": 22.1,
    "arrivalTempC": 22.4,
    "tempRangeValid": true,
    "dispatchedAt": "2026-12-18T14:16:00Z",
    "receivedAt": "2026-12-18T14:41:00Z"
  },
  "integritySha256": "<hex-sha256-of-canonical-payload>"
}

```

---

## 10. Verification & Testing Plan

### 10.1 Deterministic Unit Tests (`pytest`)

1. **`test_compatibility.py`:** Validates PRBC vs. Platelet/FFP rules across all 8 ABO/Rh groups, confirming `O-` universal PRBC donor, `AB` universal plasma/platelet donor, and `RH_PROPHYLAXIS_FLAG` emission on `Rh+` platelet → `Rh-` recipient.
2. **`test_scoring.py`:** Validates that an 8-hour expiring safe platelet unit outranks a 96-hour unit and that a unit with `< transit + 120 min` remaining is strictly rejected.
3. **`test_cold_chain.py`:** Validates that dispatching `RDP` at `4.0°C` returns `400 Bad Request` while `22.0°C` succeeds, and dispatching `PRBC_SAGM` at `22.0°C` returns `400 Bad Request` while `5.0°C` succeeds.

### 10.2 Live 50-Way Concurrency Stress Test (`scripts/concurrency_stress_test.py`)

Fires **50 simultaneous `POST /transfers/claim`** requests via Python `asyncio` + `httpx` across distinct authenticated blood-bank tokens targeting the exact same `AVAILABLE` unit within a single burst:

* **Pass Criteria:** `HTTP 201 Created == 1`, `HTTP 409 Conflict == 49` (with non-empty `fallbackCandidates`), `Double Allocations == 0`, DynamoDB item `version == 2`, and exactly `1` `TRANSFER` record created.
* **Idempotency Criteria:** Re-sending the winning `Idempotency-Key` 5 consecutive times returns the existing `transferId` without duplicating writes.
* **Watchdog Criteria:** Claiming a test unit with a short lease, leaving it undispatched, and firing `watchdog_lambda` flips the unit back to `AVAILABLE` and triggers an SNS email for `<12h` stock.
```bash
Concurrency=50 | Status counts: {409: 49, 201: 1}
PASS: 1 winner (tr_1797676957_dd433f7a), 49 x 409 conflicts, 0 double allocations, 5/5 idempotent.
```

---

## 11. Repository Structure, Config & Deployment

### 11.1 Directory Layout

```text
hemorelay/
├── template.yaml                                 # AWS SAM IaC (DynamoDB, Cognito, S3, SNS, Lambdas, API GW)
├── samconfig.toml                                # ap-south-1 deployment config
├── data/
│   ├── hemorelay_blood_banks_real.csv            # Verified Pune/Mumbai blood centres
│   ├── hemorelay_clinical_component_rules.csv    # WHO/NBTC/ISBT shelf-life & temp rules
│   ├── hemorelay_abo_rh_compatibility.csv        # 99-row component-specific ABO/Rh matrix
│   └── hemorelay_blood_units_empty_template.csv  # Operational unit CSV ingestion schema
├── backend/
│   ├── api/
│   │   ├── main.py                               # FastAPI app + Mangum(app, lifespan="off")
│   │   ├── routes/
│   │   │   ├── inventory.py                      # /inventory/* & /banks/me
│   │   │   ├── match.py                          # /match/search
│   │   │   └── transfers.py                      # /transfers/* (claim, dispatch, receive, cancel, receipt)
│   │   └── services/
│   │       ├── compatibility.py                  # Loads CSV matrix & Rh warnings
│   │       ├── scoring.py                        # Haversine ETA + FEFO score + safety cutoff
│   │       ├── transactions.py                   # boto3 DynamoDB TransactWriteItems + 409 parser
│   │       ├── audit.py                          # NBTC Form A/B JSON + SHA-256 + S3 SigV4 presigned URL
│   │       └── db.py                             # Key builders & TypeSerializer/Deserializer
│   ├── watchdog/
│   │   └── handler.py                            # EventBridge 15-min lease & <12h SNS sweeper
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/client.ts                         # Typed REST client (JWT + Idempotency-Key)
│   │   ├── store/useAppStore.ts                  # Zustand session & active bank store
│   │   ├── pages/                                # LoginPage, MatchPage, InventoryPage, TransfersPage
│   │   ├── components/                           # CandidateCard, ConflictModal, ReceiptModal, AddUnitDrawer
│   │   └── types/index.ts
│   └── package.json
├── scripts/
│   ├── load_directory.py                         # Loads real MoHFW CSV banks & Cognito demo users
│   └── concurrency_stress_test.py                # 50-way live race-condition verification script
├── tests/
│   ├── test_compatibility.py
│   ├── test_scoring.py
│   └── test_cold_chain.py
├── docs/
│   ├── roadmap.md                                # 6-phase build & demo execution roadmap
│   └── testing.md                                # Unit, 50-way concurrency, and 26 UI test cases
├── amplify.yml                                   # AWS Amplify build configuration
└── README.md

```

### 11.2 Environment Variables

| Layer | Variable | Description |
| --- | --- | --- |
| **Backend (`template.yaml`)** | `TABLE_NAME` | `HemoRelayTable` |
| **Backend (`template.yaml`)** | `AUDIT_BUCKET_NAME` | `hemorelay-audit-<account-id>-ap-south-1` |
| **Backend (`template.yaml`)** | `EXPIRY_SNS_TOPIC_ARN` | ARN of `HemoRelayExpiryTopic` |
| **Backend (`template.yaml`)** | `LEASE_DURATION_SECONDS` | `900` (15 minutes) |
| **Backend (`template.yaml`)** | `CLINICAL_BUFFER_SECONDS` | `7200` (2 hours) |
| **Frontend (`.env`)** | `VITE_API_BASE_URL` | Deployed API Gateway HTTP API endpoint |
| **Frontend (`.env`)** | `VITE_COGNITO_USER_POOL_ID` | Cognito User Pool ID (`ap-south-1_*`) |
| **Frontend (`.env`)** | `VITE_COGNITO_CLIENT_ID` | Cognito App Client ID (`ALLOW_USER_PASSWORD_AUTH`) |
| **Frontend (`.env`)** | `VITE_AWS_REGION` | `ap-south-1` |

### 11.3 Build & Deployment Commands

```bash
# 1. Build Linux arm64 Lambda wheels cleanly (avoids macOS native binary mismatch)
sam build --use-container

# 2. Deploy AWS infrastructure to Mumbai (ap-south-1)
sam deploy --guided

# 3. Local rapid backend development against live DynamoDB & S3
cd backend/api && uvicorn main:app --reload --port 8000

# 4. Run clinical & scoring unit tests
pytest tests/ -v

# 5. Load real MoHFW blood-bank directory & provision demo Cognito accounts
python scripts/load_directory.py

# 6. Run live 50-way concurrent claim stress test (see docs/testing.md for Cognito token setup)
python3 scripts/concurrency_stress_test.py --api-url "$VITE_API_BASE_URL" --token "$TOKEN" --unit-id "<target-unit-id>" --version 1

```

---

## 12. Hackathon Execution, Demo Plan & Compliance

### 12.1 96-Hour Milestone Schedule (IST)

* **Thu Dec 17 (08:00 AM – 10:00 PM):** Initialize Git repo (after 08:00 AM IST), deploy `template.yaml` v1, load real Pune/Mumbai blood-bank directory, ship `/inventory/*` and `/match/search` + frontend Matcher UI.
* **Fri Dec 18 (09:00 AM – 10:00 PM):** Ship `POST /transfers/claim` (`TransactWriteItems` + `409` fallback), `/dispatch` + `/receive` temp validation + S3 Form A/B receipts, `watchdog/handler.py` (EventBridge + SNS), and frontend Transfers/Receipt UI.
* **Sat Dec 19 (10:00 AM – 10:00 PM):** Run 50-way live concurrency benchmark, tighten IAM policies, deploy frontend to **AWS Amplify**, finalize `README.md`, and freeze features by evening.
* **Sun Dec 20 (09:00 AM – 09:00 PM):** Record `<3-minute` 1080p demo video (target **2:45**), verify submission fields, and submit by **09:00 PM IST** (before midnight cutoff; team locks upon submission).



### 12.2 Demo Video Storyboard (Target: 2:45 — No Live Demo Round)

* **0:00–0:20:** Problem context (Pune winter donor drop, 5-day platelet expiry, read-only directory gap) over live Amplify app.
* **0:20–0:55:** Shortage search (`B+ RDP`) showing FEFO ranking (8h unit beats fresh 96h unit) and automatic rejection of unsafe `<2h`-margin units.
* **0:55–1:35:** Live **50-way concurrent claim test** printing `1 × 201 Created`, `49 × 409 Conflict` with auto-fallback, and `0` double-bookings.
* **1:35–2:05:** Cold-box dispatch guardrail (`4.0°C` blocked for platelets; `22.1°C` passes) → recipient arrival confirmation → S3 SHA-256 NBTC Form B receipt.
* **2:05–2:45:** Live AWS Console walkthrough (`ap-south-1`): DynamoDB `HemoRelayTable` + GSI1, S3 audit bucket object, EventBridge rule + CloudWatch logs + SNS alert email.



### 12.3 Mandatory AI Tools Disclosure (Include in Final `README.md`)

> **AI Tools Used:** Google Gemini (Antigravity) was used for architecture planning, code implementation, AWS SAM/API Gateway debugging, and documentation.

---

## 13. Primary References & Clinical Evidence

1. **Winter Blood Shortage in Pune:** *The Times of India* (Nov 30, 2025) — [City blood banks face worst shortage in 2 yrs; surgeries postponed](https://timesofindia.indiatimes.com/city/pune/city-blood-banks-face-worst-shortage-in-2-yrs-surgeries-postponed-in-at-least-one-health-hub/articleshow/125664437.cms)
2. **Platelet Discard & Expiry Rates in India:** *PubMed Central (PMC9720350)* — [3-Year Retrospective Analysis of Blood Component Discards in an Indian Tertiary Care Blood Bank](https://pmc.ncbi.nlm.nih.gov/articles/PMC9720350/)
3. **NBTC Inter-Blood-Bank Bulk Transfer Authorization:** *Lok Sabha Parliamentary Annexure AU1123 (MoHFW)* — [NBTC Bulk Transfer Guidelines PDF](https://sansad.in/getFile/loksabhaquestions/annex/6/AU1123.pdf?source=pqals)
4. **ABDM Read-Only Discovery Scope:** *ABDM Developer Portal (Updated Sep 29, 2026)* — [UHI Blood Bank API Specification](https://docs.abdm.gov.in/docs/uhi/v1/services/blood-bank)
5. **Public e-RaktKosh Staleness Disclaimer:** *Blood Warriors* — [Live Blood Stock Availability Portal](https://www.bloodwarriors.in/blood-stock)
6. **Official Blood Bank Directory Dataset:** *MoHFW / NIHFW via AIKosh (GODL)* — [Blood Bank Directory](https://aikosh.indiaai.gov.in/home/datasets/details/blood_bank_directory_updated_till_last_month.html) & [Kaggle Mirror (`blood-banks.csv`)](https://www.kaggle.com/datasets/sachinprabhu007/blood-bank-directory-india)
7. **Clinical Storage & Transfusion Rules:** *WHO Collaborating Centre* — [Blood Components Transfusion Guidelines PDF](https://www.newbornwhocc.org/pdf/Blood_Components_Transfusion-2019.pdf)
8. **AWS Technical References:** [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html) · [DynamoDB `TransactWriteItems`](https://docs.aws.amazon.com/goto/boto3/dynamodb-2012-08-10/TransactWriteItems) · [DynamoDB TTL](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html) · [API Gateway HTTP JWT Authorizers](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html) · [EventBridge Lambda Scheduling](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-run-lambda-schedule.html) · [S3 Presigned URLs](https://docs.aws.amazon.com/boto3/latest/guide/s3-presigned-urls.html) · [Mangum ASGI Adapter](https://github.com/Kludex/mangum)