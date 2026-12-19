# HemoRelay — Verification & Testing Documentation

This document covers automated unit tests, live concurrency stress testing, AWS endpoint verification, and end-to-end UI test cases for **HemoRelay**.

---

## 1. Automated Unit Tests (`pytest`)

Run the deterministic clinical, compatibility, and cold-chain test suite locally:

```bash
pytest tests/ -v
```

### Coverage
| File | What It Verifies | Expected Result |
| --- | --- | --- |
| `tests/test_compatibility.py` | PRBC vs. Platelet/FFP ABO/Rh matrix across all 8 blood groups, `O-` universal PRBC donor, `AB` universal plasma/platelet donor, `RH_PROPHYLAXIS_FLAG` emission, and exact-only filtering | `5 passed` |
| `tests/test_scoring.py` | FEFO ranking (8h platelet outranks 96h platelet), `< transit + 2h` safety-margin rejection, max-transit rejection, and Pune Haversine ETA | `4 passed` |
| `tests/test_cold_chain.py` | Component transport temperature rules (`RDP`/`SDP`: `20.0–24.0°C`, `PRBC_SAGM`: `2.0–10.0°C`) and `/transfers/{id}/dispatch` `400 Bad Request` enforcement | `2 passed` |

**Total:** `11 passed`

---

## 2. Live 50-Way Concurrency Stress Test

Verifies DynamoDB `TransactWriteItems` optimistic locking, `HTTP 409 Conflict` handling, zero double allocations, and `Idempotency-Key` replay safety against the live API Gateway endpoint.

### Prerequisites
1. An `AVAILABLE` unit in DynamoDB owned by Bank A (e.g. `sassoon@hemorelay.in`).
2. A Cognito `IdToken` for a **different** bank (e.g. `jankalyan@hemorelay.in`):

```bash
TOKEN=$(aws cognito-idp initiate-auth \
  --region ap-south-1 \
  --client-id 2445tpsf1cof0l3aorasf5eo60 \
  --auth-flow USER_PASSWORD_AUTH \
  --auth-parameters USERNAME=jankalyan@hemorelay.in,PASSWORD=HemoRelay@2026 \
  --query 'AuthenticationResult.IdToken' --output text)
```

### Execution
```bash
python3 scripts/concurrency_stress_test.py \
  --api-url "https://arqdv1847h.execute-api.ap-south-1.amazonaws.com/v1" \
  --token "$TOKEN" \
  --unit-id "<target-unit-id>" \
  --version 1
```

### Verified Benchmark Output
```text
Concurrency=50 | Status counts: {409: 49, 201: 1}
PASS: 1 winner (tr_1797676957_dd433f7a), 49 x 409 conflicts, 0 double allocations, 5/5 idempotent.
```

---

## 3. Infrastructure, CORS & Build Checks

### Frontend Production Build
```bash
npm --prefix frontend run build
```
Expected: `tsc -b && vite build` succeeds with 0 TypeScript or bundle errors.

### API Gateway Health & CORS Preflight
```bash
# Unauthenticated health check
curl -i https://arqdv1847h.execute-api.ap-south-1.amazonaws.com/v1/health

# CORS preflight check (must return HTTP 200, not 401)
curl -i -X OPTIONS https://arqdv1847h.execute-api.ap-south-1.amazonaws.com/v1/banks/me \
  -H "Origin: https://hemorelay.amplify.app" \
  -H "Access-Control-Request-Method: GET" \
  -H "Access-Control-Request-Headers: authorization,content-type"
```

---

## 4. End-to-End UI Test Cases

Run against `https://hemorelay.amplify.app/` using two separate browser sessions (**Window A: Normal Chrome** and **Window B: Incognito**).

### 4.1 Welcome, Navigation & Session Persistence
| ID | Scenario | Steps | Expected Outcome |
| --- | --- | --- | --- |
| **TC-01** | Initial landing | Open `https://hemorelay.amplify.app/` | Loads `01 / Welcome`, top-right shows `SIGN IN`, zero console/CORS errors. |
| **TC-02** | Scroll / button navigation | Click **Open Shortage Matcher →** or scroll down/up | Transitions between `Welcome`, `Shortage Matcher`, `My Inventory`, and `Transfers & Audit`. |
| **TC-03** | Refresh persistence | Sign in, open `/#/inventory`, refresh page | Stays signed in (`sessionStorage` retains `hemorelay-session`); no 404. |

### 4.2 Cognito Bank Sign-In
| ID | Scenario | Steps | Expected Outcome |
| --- | --- | --- | --- |
| **TC-04** | Quick-fill demo sign-in | Click **Sassoon General Hospital Pune** → **Sign In** | Cognito `InitiateAuth` returns `200` with `IdToken`; redirects to `/#/match`; navbar shows bank name and `SWITCH BANK`. |
| **TC-05** | Multi-bank isolation | In Incognito, sign in as **Jankalyan Blood Centre Pune** (`jankalyan@hemorelay.in`) | Both sessions operate independently. |
| **TC-06** | Invalid password | Enter wrong password → **Sign In** | Displays Cognito error message; does not navigate. |
| **TC-07** | Switch Bank / Logout | Click **SWITCH BANK** | Clears `hemorelay-session` from `sessionStorage` and returns to `/#/login`. |

### 4.3 My Inventory & Expiry Radar
| ID | Scenario | Steps | Expected Outcome |
| --- | --- | --- | --- |
| **TC-08** | Load bank KPIs & stock | Open **MY INVENTORY** | `GET /banks/me` & `GET /inventory/my-bank` return `200`; KPI cards match unit rows. |
| **TC-09** | Register valid unit | Click **+ Add Unit** → `RDP`, `B+`, `SEG-2026-101`, `NON_REACTIVE`, `22.0°C` | `POST /inventory/units` returns `201`; unit appears as `AVAILABLE` with `120h` left; `Available` KPI increments. |
| **TC-10** | TTI safety guardrail | Submit unit with `ttiStatus: REACTIVE` or `PENDING` | Rejected with `HTTP 400`. |
| **TC-11** | Storage temp guardrail | Submit `RDP` with `storageTempC: 4.0` | Rejected with `HTTP 400` (outside `[20.0°C, 24.0°C]`). |
| **TC-12** | Register `<12h` critical unit | Register `RDP` expiring 6 hours from now | Unit shows `<12h` urgency badge; `Critical <12h` KPI increments. |
| **TC-13** | Watchdog Sweep | Click **Run Watchdog Sweep** | `POST /demo/trigger-watchdog` returns `{ timestamp, reclaimedLeases, markedExpired, alertsSent12h }`; lapsed `RESERVED` units return to `AVAILABLE` and `<12h` units trigger SNS alerts. |

### 4.4 Shortage Matcher & Atomic Claim
| ID | Scenario | Steps | Expected Outcome |
| --- | --- | --- | --- |
| **TC-14** | FEFO search (`Include compatible` ON) | As Sassoon, search `RDP`, `O+`, `Max Transit: 180` | Returns other banks' compatible units sorted by FEFO score (sooner-expiring safe unit ranks higher than fresher unit). |
| **TC-15** | Exact-only filter | Uncheck `Include ABO/Rh compatible secondary matches` → Search `O+ RDP` | Excludes secondary matches; returns only `O+` units. |
| **TC-16** | Unsafe expiry cutoff | Search when supplier has a unit with `< transit + 2h` left | Excluded from results; banner increments `excluded for unsafe <2h expiry margin`. |
| **TC-17** | `Rh+` platelet to `Rh-` recipient | Search `O- RDP` when `B+` `RDP` is available | Matches with `RH_PROPHYLAXIS_FLAG` warning attached. |
| **TC-18** | 1-Click Atomic Claim | Click **1-Click Claim** on a candidate | `POST /transfers/claim` returns `201`; confirmation banner appears; unit enters **Incoming Claims** as `RESERVED` with a 15:00 countdown. |
| **TC-19** | `409 Conflict` + fallback | Have another bank claim the same unit simultaneously | Returns `409 Conflict` (`UNIT_ALREADY_CLAIMED`) and opens `ConflictModal` with `fallbackCandidates`. |

### 4.5 Transfers, Cold-Chain & S3 Audit Receipts
| ID | Scenario | Steps | Expected Outcome |
| --- | --- | --- | --- |
| **TC-20** | Cancel active lease | Click **Cancel Lease** on a `RESERVED` transfer | `POST /transfers/{id}/cancel` returns `200`; transfer becomes `CANCELLED`; unit returns to `AVAILABLE`. |
| **TC-21** | Cancel expired (`Lease: 00:00`) transfer | Click **Cancel Lease** after Watchdog already reclaimed the unit | Returns `200` (`CANCELLED`) cleanly without `500`. |
| **TC-22** | Cold-chain dispatch block | As Supplier, click **Dispatch** on `RDP` → enter `4.0°C` | Rejected with `HTTP 400` (`[20.0°C, 24.0°C]`); transfer stays `RESERVED`. |
| **TC-23** | Cold-chain dispatch pass | Click **Dispatch** on `RDP` → enter `22.1°C` | `POST /transfers/{id}/dispatch` returns `200`; status moves to `IN_TRANSIT`. |
| **TC-24** | Recipient arrival block | As Recipient, click **Receive** on `IN_TRANSIT` `RDP` → enter `10.0°C` | Rejected with `HTTP 400`; stays `IN_TRANSIT`. |
| **TC-25** | Recipient arrival pass & S3 receipt | Enter `22.4°C` → Confirm | `POST /transfers/{id}/receive` returns `200`; status moves to `RECEIVED`; `Rescued` KPI increments; **S3 Receipt** button appears. |
| **TC-26** | View S3 NBTC Form A/B Receipt | Click **S3 Receipt** | `GET /transfers/{id}/receipt` returns `integritySha256` + 5-minute S3 SigV4 `presignedUrl`; opening the URL shows the canonical NBTC Form A/B JSON receipt. |
