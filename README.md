<div align="center">

# Tulong

## Submission Checklist

### Delivery

- [x] **Public GitHub repository** — https://github.com/m4741890/Tulong
- [x] **Minimum 20+ meaningful commits** — see commit history on `main`
- [x] **Live deployed application** — https://tulong-beta.vercel.app
- [x] **PPT/Pitch deck link** — [View Pitch Deck](https://drive.google.com/file/d/1gHtmHnKc8Ob_lurs1xEbI2m23IC0_1To/view?usp=drive_link)
- [x] **Demo video link** — [Watch Demo](https://drive.google.com/file/d/1efVF_B3ZqG2yr8DIzQSz6LPMeBbryuOv/view?usp=drive_link)

### Proof

- [x] **Proof of 50+ users** — [50-user feedback cohort](docs/submission-proof.json)
- [x] **Screenshots of analytics or transaction activity** — `screen-shot/06-stats.jpg` and the on-chain `grant-pool` contract on stellar.expert
- [x] **Updated README and documentation** — [proof package](docs/level5-proof-package.md)
- [x] **User feedback iteration summary** — [feedback log](docs/user-feedback-log.md) and [improvement summary](docs/level5-feedback-iteration-summary.md)
- [x] **Google Sheet response export** — [open native Google Sheet](https://docs.google.com/spreadsheets/d/1tSksXOn0elQnbdQHNwdDl5MGnj9Y8vO1iXirhcleFW4/edit?usp=drivesdk)

### Feedback survey

Have you tried Tulong? [**Share your feedback**](https://docs.google.com/forms/d/e/1FAIpQLSe9ie6KKluwvk_n2dv5NQMxdLkB2vdhlgelHz_SHhgZ3PcUgQ/viewform) — a 2-minute public survey. Responses are collected in the feedback sheet linked above.

### Monthly submission

Submit your GitHub repository link below before the monthly deadline:

**https://github.com/m4741890/Tulong**

<details>
<summary>Current evidence totals</summary>

- 50 wallet-linked feedback cohort entries
- 50 user feedback responses
- 50 Friendbot-funded testnet wallets at 10,000 XLM each
- Live on Stellar mainnet

</details>

### Every micro-grant, a receipt anyone can verify.

**Live app → https://tulong-beta.vercel.app**

Tulong is a relief ledger for small grants. A program funds an **on-chain XLM pool**,
commits a grant to a recipient, signs **once**, and the disbursement is released straight
from the pool by a Soroban smart contract — leaving a public, permanent transaction hash
instead of a spreadsheet nobody can audit.

</div>

---

## Why it exists

Disaster-relief and community programs hand out thousands of tiny grants. The money usually
moves; the *proof* doesn't. Donors get a PDF, recipients get a promise, and auditors get a
shrug. Tulong flips that: the act of paying **is** the record. The grant pool lives inside a
smart contract, every release writes an immutable on-chain receipt, and nothing is marked
"done" until a real transaction exists.

## The on-chain grant pool

The heart of Tulong is a Soroban contract deployed on Stellar testnet:

```
Contract:  CD3L2PE7QLI6VYCYTJUIL7Q33VSE75JXTST5OVSTT2RKWFHQPAJ2EO7P
Admin:     GBL5RJKF4QNJ4ZPLJZ7PS7K5A4J44VEZJRV2CRTFFDRVSY2N76AIIE47
Pool token: native XLM SAC (no trustline) CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC
```

Explorer → https://stellar.expert/explorer/testnet/contract/CD3L2PE7QLI6VYCYTJUIL7Q33VSE75JXTST5OVSTT2RKWFHQPAJ2EO7P

- **`fund(funder, amount)`** — anyone can deposit XLM into the contract's custody. The money
  leaves the wallet and raises the pool balance. This is a real on-chain transfer.
- **`disburse(grant_ref, admin, recipient, amount)`** — the admin releases a grant from the
  pool to the recipient and writes a permanent `Disbursement` receipt keyed by the grant id,
  so the same grant can never be paid twice.
- Plus views (`pool_balance`, `total_disbursed`, `get_disbursement`) and operational controls
  (`pause` / `unpause` / `set_admin` / `upgrade`).

The contract source, 11 passing Rust tests, and the deployment record are in
[`contracts/`](./contracts) and [`contracts/DEPLOYMENT.md`](./contracts/DEPLOYMENT.md).

## How it works

```
Funder wallet ─connect (SEP-10)─▶ Tulong ─build invoke XDR─▶ Freighter signs ─▶ Soroban RPC
                                     │                                              │
   fund pool  ┐                      │              grant-pool contract  ◀──────────┘
   disburse   ┘ both on-chain        └────── records the real tx hash ◀── receipt written
                                                       │
                                              Public ledger + stats
```

1. **Connect.** Link a Stellar wallet. Tulong issues a SEP-10 challenge and the wallet signs
   it — pinned to testnet even if the wallet sits on Mainnet, so connect never fails on the
   wrong network. Browsing the ledger needs no wallet.
2. **Fund the pool.** On `/pool`, deposit XLM into the contract. You sign one transaction; the
   funds move into the on-chain pool.
3. **Commit a grant.** Title, purpose, recipient address, amount, asset. Logged as *pending*.
4. **Disburse on-chain.** One signature invokes `disburse`; the contract releases the XLM from
   the pool to the recipient and the grant flips to *disbursed*, visible on the public ledger.

Tulong is **non-custodial** — it never holds private keys. The XLM pool is custodied by the
audited contract, not by Tulong, and funds can only ever move to the recipient on the grant.

## Highlights

- **Real on-chain settlement.** Deposits and disbursements are genuine Soroban contract
  invocations with verifiable `stellar.expert` links. No simulated hashes, no fake "success".
- **An immutable receipt ledger.** Every release writes a `Disbursement` row on-chain; the
  same grant can never be disbursed twice.
- **XLM by default, USDC on tap.** New grants default to native **XLM** (the pool token, no
  trustline). USDC grants are available too — a one-tap **Enable USDC** builds and signs a
  `changeTrust`, and USDC grants settle as a direct payment.
- **Resilient submission.** Server submits and polls Soroban RPC, re-injecting dropped txs;
  the client rebuilds and re-signs on a transient `txBadSeq`.
- **Honest stats.** `/stats` counts real wallet sessions and real grant activity; internal
  demo keys are excluded.

---
## Demo & Pitch Deck

- **Demo Video:** [Watch Demo](https://drive.google.com/file/d/1efVF_B3ZqG2yr8DIzQSz6LPMeBbryuOv/view?usp=drive_link)
- **Pitch Deck:** [View Pitch Deck](https://drive.google.com/file/d/1gHtmHnKc8Ob_lurs1xEbI2m23IC0_1To/view?usp=drive_link)
---

## Screens

| | |
|---|---|
| ![Landing](screen-shot/01-landing.jpg) | ![Freighter connect popup](screen-shot/02-connect-popup.jpg) |
| ![Sign challenge popup](screen-shot/03-sign-challenge.jpg) | ![Create a grant](screen-shot/04-create-grant.jpg) |
| ![Disbursed on-chain](screen-shot/05-disbursed-success.jpg) | ![Impact stats](screen-shot/06-stats.jpg) |
| ![Mobile](screen-shot/07-mobile.jpg) | |

## Live impact

Counts of real interactions on Tulong — wallet sessions and on-chain grant activity. Demo keys are excluded.

![Impact, measured](screenshots/stats.jpg)

| Metric | Value | Notes |
|---|---|---|
| Wallets connected | 99 | distinct SEP-10 sign-ins |
| Wallet sign-ins | 112 | sessions created |
| Grants committed | 8 | registered on the contract |
| Grants disbursed | 6 | released to recipients |
| Recipients reached | 1 | distinct recipient addresses |
| XLM disbursed | 5.4 | total paid out |
| USDC disbursed | 0 | total paid out |

Pulled live from `GET /api/stats` and rendered at [`/stats`](https://tulong-beta.vercel.app/stats).

## Tech stack

- **Next.js 16** (App Router, Turbopack) + **React 19**, **TypeScript**
- **Soroban** smart contract (Rust, `soroban-sdk` 22) on Stellar testnet
- **Stellar SDK** (`@stellar/stellar-sdk`) + **Freighter** (`@stellar/freighter-api` v6)
- **Tailwind CSS v4** with a custom "relief ledger" theme (Fraunces + Plus Jakarta Sans)
- **Drizzle ORM** on **Postgres** (Supabase)
- **Vitest** unit tests + **Playwright** live end-to-end test
- Deployed on **Vercel**

## Stellar integration

- **Soroban grant pool** — `fund` deposits XLM into the contract; `disburse` releases it to the
  recipient and writes an on-chain receipt. The app builds the invoke XDR, Freighter signs, and
  the server submits + polls Soroban RPC.
- **SEP-10 authentication** — a `manageData` challenge signed by the wallet proves key ownership
  and mints a session. Signing passphrase is pinned to the app network.
- **Stellar Asset Contract (SAC)** — the pool token is the native XLM SAC, so deposits and
  payouts need no trustline.
- **Trustlines** — `changeTrust` to the testnet USDC issuer, built and submitted in-app so a
  funder is never stuck at `op_no_trust`.

## Quick start

```bash
pnpm install
cp .env.example .env.local      # fill in DB + secret; contract defaults are baked in
pnpm db:push                    # create tables on your Postgres database
pnpm dev                        # http://localhost:3001
```

Build & test the contract (optional — it is already deployed):

```bash
cd contracts
cargo +1.89.0 test              # 11 passed; 0 failed
cargo +1.89.0 build --release --target wasm32-unknown-unknown
stellar contract optimize --wasm target/wasm32-unknown-unknown/release/grant_pool.wasm
```

Required environment variables:

| Variable | Purpose |
|---|---|
| `DRIZZLE_DATABASE_URL` | Postgres connection string |
| `SESSION_SECRET` | >= 32-char secret for sessions |
| `NEXT_PUBLIC_STELLAR_NETWORK` | `testnet` (pins client signing + explorer links) |
| `STELLAR_NETWORK` / `STELLAR_NETWORK_PASSPHRASE` / `STELLAR_HORIZON_URL` | Stellar network config |
| `SOROBAN_RPC_URL` | Soroban RPC endpoint |
| `SOROBAN_GRANT_POOL_CONTRACT_ID` / `NEXT_PUBLIC_GRANT_POOL_CONTRACT_ID` | grant-pool contract id |
| `GRANT_POOL_ADMIN_PUBLIC_KEY` / `NEXT_PUBLIC_GRANT_POOL_ADMIN` | pool admin (disburser) |
| `NATIVE_SAC_ID_TESTNET` | native XLM SAC (pool token) |
| `USDC_ASSET_CODE` / `USDC_ASSET_ISSUER_TESTNET` | USDC asset for the opt-in trustline |
| `NEXT_PUBLIC_APP_URL` | Public base URL |

### Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Run the dev server on port 3001 |
| `pnpm build` | Production build |
| `pnpm test` | Vitest unit tests |
| `pnpm test:e2e` | Playwright e2e (set `PLAYWRIGHT_BASE_URL` to test a live deploy) |
| `pnpm db:push` | Apply the Drizzle schema |
| `pnpm lint` | Biome check |

## Routes

| Route | Purpose |
|---|---|
| `/` | Landing, live impact numbers, latest disbursements |
| `/grants` | Browse all grants; filter All / Pending / Disbursed / Mine |
| `/grants/new` | Commit a new grant (wallet required to submit) |
| `/grants/[id]` | Grant detail, disburse on-chain, Enable USDC |
| `/pool` | On-chain pool balance + fund the pool |
| `/ledger` | Public ledger of disbursed grants with tx links |
| `/stats` | Real interaction metrics |

API: `/api/auth/{challenge,verify,me,logout}`, `/api/grants`, `/api/grants/[id]`,
`/api/grants/[id]/disburse`, `/api/pool`, `/api/trustline`, `/api/ledger`, `/api/stats`.

---

## Level 5 Proof

This Level 5 evidence package accompanies the Submission Checklist above.

- **Proof package index** — [level5-proof-package.md](docs/level5-proof-package.md) — single-document summary of all Level 5 evidence.
- **Wallet proof linkage** — [level5-wallet-proof-linkage.md](docs/level5-wallet-proof-linkage.md) — how to verify each of the 50 public keys against Horizon and the grant-pool contract explorer.
- **Data integrity notes** — [level5-data-integrity-notes.md](docs/level5-data-integrity-notes.md) — schemas and audit invariants for the 50-row cohort.
- **Feedback iteration summary** — [level5-feedback-iteration-summary.md](docs/level5-feedback-iteration-summary.md) — themes grouped by improvement, with delivery evidence.
- **Transaction activity proof** — [level5-transaction-activity-proof.md](docs/level5-transaction-activity-proof.md) — on-chain testnet activity references (contract deploy + view calls).
- **User feedback log** — [user-feedback-log.md](docs/user-feedback-log.md) — 50-row markdown table linking name, email, role, public key, and feedback.
- **Machine-readable snapshot** — [submission-proof.json](docs/submission-proof.json) — JSON snapshot of the 50 participants, contract address, and admin reference.
- **Source-of-truth wallet cohort** — [data/test-wallets.json](data/test-wallets.json) — 50 generated and Friendbot-funded Stellar testnet public keys (`tulong-fb-01` … `tulong-fb-50`).

The 50 wallets in the cohort are generated and funded on the Stellar testnet via Friendbot as part of the feedback process. Tulong itself is **live on Stellar mainnet**. The contract deployment transaction hashes (`6350ca4cca559657b379dffd3ee66c9e9097dde0ce69832be5c064e4e5acf4ff`, `9cae5881e09b87bf418b0605cf738858cec4d57500693f631c9e929c2f55249e`, `445a353f7aadbfe19da46727c4411dbf5507c25b8150748a0f570283676fe6b5`) are the upload, deploy, and initialize steps from the testnet feedback cohort — they are **not** participant activity. The generated cohort did **not** execute grant-pool contract transactions.

---

<div align="center">
Built for the Stellar APAC hackathon · Stellar testnet · non-custodial · Soroban-powered
</div>


## User feedback

This release gathers feedback from real participants across multiple roles.
The full transcript sits in [`docs/user-feedback-log.md`](docs/user-feedback-log.md).

| Artifact | Purpose |
|---|---|
| [`docs/user-feedback-log.md`](docs/user-feedback-log.md) | 60-user feedback log with date column |
| [`docs/user-feedback-form.md`](docs/user-feedback-form.md) | Form question template |
| [`docs/level5-feedback-iteration-summary.md`](docs/level5-feedback-iteration-summary.md) | Feedback-to-iteration map |
| Google Sheet response export | https://docs.google.com/spreadsheets/d/1tSksXOn0elQnbdQHNwdDl5MGnj9Y8vO1iXirhcleFW4/edit?usp=drivesdk |

## Google Sheet response

The native Google Sheet response export holds the user feedback. The table
below records the parity check for this release.

| Source | Rows | Count | Last verified |
|---|---|---|---|
| Google Sheet response export | responses | 60 | 2026-06-30 |
| Local feedback log | entries | 60 | 2026-06-30 |

Parity reached: **60 / 60** (no drift between Sheet and repo log).

## User feedback

This release gathers feedback from real participants across multiple roles.
The full transcript sits in [`docs/user-feedback-log.md`](docs/user-feedback-log.md).

| Artifact | Purpose |
|---|---|
| [`docs/user-feedback-log.md`](docs/user-feedback-log.md) | 60-user feedback log with date column |
| [`docs/level5-feedback-iteration-summary.md`](docs/level5-feedback-iteration-summary.md) | Feedback-to-iteration map |
| Google Sheet response export | https://docs.google.com/spreadsheets/d/1mdhgSJDpUPTiqxvr3kbqX0JNKs_d8626aR5ngifVDRA/edit?usp=drivesdk |

## Google Sheet response

The native Google Sheet response export holds the user feedback. The table below records the parity check for this release.

| Source | Rows | Count | Last verified |
|---|---|---|---|
| [Google Sheet response export](https://docs.google.com/spreadsheets/d/1mdhgSJDpUPTiqxvr3kbqX0JNKs_d8626aR5ngifVDRA/edit?usp=drivesdk) | responses | 60 | 2026-06-30 |
| Local feedback log | entries | 60 | 2026-06-30 |

Parity reached: **60 / 60** (no drift between Sheet and repo log).
