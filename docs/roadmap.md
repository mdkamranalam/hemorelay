# HemoRelay — Phase-by-Phase Build & Testing Roadmap

**Hackathon Window:** Thursday, Dec 17 (12:50 PM IST) → Sunday, Dec 20 (Midnight IST)

**Team Split:** **Backend & AWS Lead** (AWS SAM, DynamoDB, FastAPI, Watchdog, Load Tests) | **Frontend & Demo Lead** (React/TS/Tailwind/Zustand UI, Amplify, Video & Docs)

---

### Phase 1: Cloud Foundation & Data Setup

**Timeline:** Thu Dec 17, 1:00 PM – 4:00 PM IST

**What you are building (plain explanation):**

Think of this as setting up the empty hospital building, power lines, and filing cabinets in AWS before patients arrive. Nothing has fancy screens yet—just your GitHub repo, cloud database, file storage for receipts, login system, and real Pune/Mumbai blood-bank directory loaded in.

**Tasks:**

* **Backend & AWS:**
* Initialize the `hemorelay` GitHub repo with `/backend`, `/frontend`, `/data`, `/scripts`, `/tests`, and `template.yaml`.
* Deploy `template.yaml` in `ap-south-1` (Mumbai) using `sam build --use-container && sam deploy --guided` creating: `HemoRelayTable` (DynamoDB with `GSI1`, `GSI2`, `GSI3`, TTL), S3 audit bucket (versioning enabled), Cognito User Pool (`ALLOW_USER_PASSWORD_AUTH`), SNS topic (`<12h` alerts), and HTTP API Gateway with CORS.
* Write and run `scripts/load_directory.py` to load `data/hemorelay_blood_banks_real.csv` into DynamoDB and pre-create 3 verified Cognito demo users (`kem@hemorelay.in`, `jankalyan@hemorelay.in`, `sassoon@hemorelay.in`).


* **Frontend & Demo:**
* Scaffold React + TypeScript + Vite + Tailwind CSS + Zustand inside `/frontend`.
* Build the app shell (top navbar, active-bank badge, sign-out) and `/login` page with 1-click quick-fill buttons for the 3 demo banks.



**Testing & Expected Values:**

| Test | How to Run | Expected Value |
| --- | --- | --- |
| Cloud stack deployment | Check AWS CloudFormation console in `ap-south-1` | Stack status: `CREATE_COMPLETE` |
| Directory load check | Inspect `HemoRelayTable` items in DynamoDB console | `8` items with `SK = PROFILE` (real Pune/Mumbai banks) |
| Cognito authentication | Log in via React `/login` screen or AWS CLI | Returns valid JWT `id_token` containing `custom:bankId` |
| API Gateway health check | `GET /health` | `HTTP 200` — `{"status": "ok", "table": "HemoRelayTable"}` |

---

### Phase 2: Clinical Rules, Inventory API & FEFO Matching

**Timeline:** Thu Dec 17, 4:00 PM – 10:00 PM IST

**What you are building (plain explanation):**

This is the "brain" of HemoRelay. When a blood bank adds blood bags, the system automatically sets the exact expiry date. When a hospital with a shortage searches, the system checks medical compatibility, estimates driving time, hides any bag that would expire on the way, and puts the **soonest-expiring safe bags at the very top** so nothing gets wasted.

**Tasks:**

* **Backend & AWS:**
* Build `services/compatibility.py` and `services/scoring.py` (pure Python loading `hemorelay_abo_rh_compatibility.csv` and `hemorelay_clinical_component_rules.csv`).
* Build `POST /inventory/units` (requires `ttiStatus == "NON_REACTIVE"`, auto-calculates `expiresAt`), `GET /inventory/my-bank`, and `POST /match/search` (queries `GSI1` sorted by expiry ascending).
* Run FastAPI locally against live DynamoDB (`uvicorn main:app --reload`) and test via `localhost:8000/docs`.


* **Frontend & Demo:**
* Build **My Inventory & Expiry Radar (`/inventory`)** with Add Unit drawer and urgency badges (`<6h` Red, `<12h` Amber, `>24h` Green).
* Build **Shortage Matcher (`/match`)** showing search filters, ranked candidate cards, distance/ETA, and FEFO score breakdown bars.



**Testing & Expected Values:**

| Test | How to Run | Expected Value |
| --- | --- | --- |
| Medical compatibility | `pytest tests/test_compatibility.py` | `O-` PRBC matches `AB+`; `AB` platelet matches `O+`; `Rh+` platelet to `Rh-` emits `RH_PROPHYLAXIS_FLAG` |
| Expiry-first ranking | `pytest tests/test_scoring.py` | Safe 8-hour platelet (25m away) scores higher than fresh 96-hour platelet (10m away) |
| Unsafe-expiry filter | Search `B+ RDP` with 1 bag at `2.1h` left and `30m` transit | Rejected & excluded (`2.1h < 0.5h + 2.0h buffer`); `rejectedUnsafeExpiry >= 1` |
| TTI safety guardrail | `POST /inventory/units` with `ttiStatus: "PENDING"` | `HTTP 400 Bad Request` (unit rejected from database) |

---

### Phase 3: Atomic Locking, Cold-Chain Handoff & S3 Audit Receipts

**Timeline:** Fri Dec 18, 9:00 AM – 5:00 PM IST

**What you are building (plain explanation):**

This is the core Amazon-grade engineering feature. If two hospitals click **Claim** on the same rare blood bag at the exact same millisecond, DynamoDB locks the bag for the first hospital for 15 minutes and cleanly tells the second hospital *"just claimed"* with a backup bag to pick instead. Then the supplier packs the cold box, enters the temperature, dispatches it, and when it arrives, HemoRelay saves a tamper-proof digital receipt in Amazon S3.

**Tasks:**

* **Backend & AWS:**
* Build `POST /transfers/claim` using low-level `boto3.client("dynamodb").transact_write_items()` with `Idempotency-Key`, optimistic `version` check, and 15-minute `leaseExpiresAt`. Return `HTTP 409 Conflict` with fresh `fallbackCandidates` on `TransactionCanceledException`.
* Build `POST /transfers/{id}/dispatch` (validates `20–24°C` for platelets, `2–10°C` for PRBC), `POST /transfers/{id}/receive`, `POST /transfers/{id}/cancel`, and `GET /transfers/{id}/receipt` (writes SHA-256 hashed NBTC Form A/B JSON to S3 and returns a 5-minute SigV4 presigned URL).


* **Frontend & Demo:**
* Wire 1-click **Claim** button (generates `crypto.randomUUID()` for `Idempotency-Key`) and the **`409 Conflict` Fallback Modal**.
* Build **Transfers (`/transfers`)** with Incoming/Outgoing tabs, live 15-minute lease countdown, Dispatch/Arrival temperature modals, and **View S3 NBTC Receipt** modal.



**Testing & Expected Values:**

| Test | How to Run | Expected Value |
| --- | --- | --- |
| Idempotent retry | Send same `POST /transfers/claim` twice with identical `Idempotency-Key` | Both return the same `transferId`; unit `version` increments only once |
| Wrong cold-box temp | Dispatch `RDP` (platelets) at `4.0°C` | `HTTP 400 Bad Request` (`Valid range: 20.0–24.0°C`) |
| Valid cold-chain handoff | Dispatch `RDP` at `22.1°C` → Receive at `22.4°C` | Status moves `RESERVED → IN_TRANSIT → RECEIVED`; `tempRangeValid: true` |
| Tamper-evident receipt | Call `GET /transfers/{id}/receipt` & check S3 console | Valid 5-min presigned URL opens JSON receipt in S3 with `integritySha256` hash |

---

### Phase 4: Automated Watchdog & Live Concurrency Proof

**Timeline:** Fri Dec 18, 5:00 PM – 10:00 PM IST

**What you are building (plain explanation):**

This phase makes HemoRelay run itself automatically—even when nobody is clicking buttons. Every 15 minutes, a background timer wakes up, unlocks any 15-minute reservation that was abandoned, and sends urgent email alerts for platelets with under 12 hours left. Then you run a real automated attack test where 50 hospitals try to grab 1 blood bag at the exact same moment to prove your lock never fails.

**Tasks:**

* **Backend & AWS:**
* Build `backend/watchdog/handler.py` triggered by EventBridge (`rate(15 minutes)`): queries `GSI3` to flip lapsed `RESERVED` leases back to `AVAILABLE`, marks expired units `EXPIRED`, and publishes `<12h` alerts to SNS.
* Add `POST /demo/trigger-watchdog` so you can run the sweep live on demand during the demo video.
* Deploy updated stack via `sam build --use-container && sam deploy`.
* Write and run `scripts/concurrency_stress_test.py` firing 50 async simultaneous `POST /transfers/claim` requests at 1 target unit.


* **Frontend & Demo:**
* Add a **"Run Watchdog Sweep"** button on `/inventory` showing live reclaimed leases and alerts sent.
* Add a simple **"50-Way Race Result"** display badge or terminal overlay plan for the demo video.



**Testing & Expected Values:**

| Test | How to Run | Expected Value |
| --- | --- | --- |
| 50-way race test | `python scripts/concurrency_stress_test.py --unit-id <id>` | `HTTP 201: 1` · `HTTP 409: 49` · `Double bookings: 0` · DynamoDB `version == 2` |
| Lease reclamation | Claim unit with short test lease → trigger watchdog | Unit status flips from `RESERVED` back to `AVAILABLE` |
| Urgent expiry alert | Keep 1 platelet unit at `<12h` left → trigger watchdog | Real email received from Amazon SNS listing unit ID & hours left |
| CloudWatch audit | Open CloudWatch log group for `watchdog_lambda` | Structured JSON execution log with zero errors |

---

### Phase 5: Live Hosting, Polish & Feature Freeze

**Timeline:** Sat Dec 19, 10:00 AM – 8:00 PM IST

**What you are building (plain explanation):**

Stop adding new features here. You put the frontend live on a public AWS HTTPS link, tighten security permissions, test everything like a first-time stranger, and write a clean README with your real test numbers so both judges and Amazon engineers can verify your work in 60 seconds.

**Tasks:**

* **Frontend & Demo:**
* Connect GitHub repo to **AWS Amplify Hosting**, set `VITE_*` environment variables, and deploy the public HTTPS site.
* Test the entire flow (Login → Search → Claim → Dispatch → Receive → Receipt) in two separate browser windows (Chrome + Incognito) on the live Amplify URL.
* Fix any confusing labels, empty states, or toast errors. **Freeze features at 7:00 PM IST.**


* **Backend & AWS:**
* Verify `template.yaml` IAM policies contain zero `*` action wildcards (strict least-privilege on `HemoRelayTable`, S3 bucket, and SNS topic).
* Finalize `README.md`: problem evidence links, architecture diagram, Single-Table schema, exact 50-way benchmark output, demo login credentials, deployment commands, and **AI Tools Used** disclosure.



**Testing & Expected Values:**

| Test | How to Run | Expected Value |
| --- | --- | --- |
| Public Amplify URL | Open live `https://*.amplifyapp.com` in Incognito | Loads cleanly over HTTPS; zero DevTools console or CORS errors |
| Full two-bank flow | Chrome (Recipient) + Incognito (Supplier) on live URL | Complete cycle finishes in under 60 seconds end-to-end |
| Security check | Inspect `ApiLambdaRole` & `WatchdogLambdaRole` | Zero wildcard `*` IAM permissions; no secrets committed to Git |

---

### Phase 6: Demo Recording & Final Submission

**Timeline:** Sun Dec 20, 9:00 AM – 9:00 PM IST (Midnight Hard Cutoff)

**What you are building (plain explanation):**

There is no live demo round—judges watch only your under-3-minute recorded video. Keep it fast, clear, and proof-heavy so every key feature and live AWS service is visible on screen.

**Tasks:**

* **Backend & AWS:**
* Reset DynamoDB demo state cleanly right before recording.
* Pre-open 3 AWS Console tabs in `ap-south-1`: DynamoDB `HemoRelayTable`, S3 audit bucket, and EventBridge/CloudWatch logs.


* **Frontend & Demo:**
* Record a **2:45–2:55 (1080p)** video following this exact split:
* `0:00–0:20` — Winter shortage problem (50–65% Pune drop + 5-day platelet expiry).
* `0:20–0:55` — Live Shortage Matcher showing FEFO ranking & unsafe `<2h` cutoff.
* `0:55–1:35` — Live **50-way concurrent claim race** (`1 × 201`, `49 × 409`, `0` double-bookings).
* `1:35–2:05` — Cold-box temperature block (`4.0°C`) → valid dispatch (`22.1°C`) → receive → S3 Form B receipt.
* `2:05–2:45` — Live AWS Console proof (DynamoDB, S3 object, EventBridge/SNS email).


* Upload video, verify GitHub repo is public, confirm submission links, and **submit by 9:00 PM IST**.



**Testing & Expected Values:**

| Check | How to Verify | Expected Value |
| --- | --- | --- |
| Video duration | Check exported MP4 length | Strictly under **3:00** (target `2:45–2:55`) |
| Mandatory AWS proof | Watch video once before upload | Real AWS services visibly shown executing in `ap-south-1` |
| Submission confirmation | Check WeMakeDevs portal status | Status: **Submitted** (before Sun Dec 20, 11:59 PM IST) |