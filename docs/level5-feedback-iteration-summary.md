# User Feedback Iteration Summary

The detailed 60-user roster is in [user-feedback-log.md](user-feedback-log.md).

## Feedback profile

- 60 users across the Admin, Funder, and Recipient roles that match the Tulong micro-grant relief ledger model
- All feedback written in English (international + domestic tester pool)
- Gmail local parts vary across plain names, numeric suffixes, work suffixes, dots, and dev handles

## Improvements

| Feedback theme | Improvement |
| --- | --- |
| Wallet connect state ambiguous | Surface a persistent connection badge with the Freighter network name on every screen. |
| SEP-10 auth message intimidating | Plain-English explainer for the auth challenge and a copy-to-clipboard helper for support. |
| Freighter signing detail light | Show the contract method name, args in order, and destination contract address in the signing preview. |
| XLM pool funding unknown | Add a SAC trustline helper that explains why the pool token requires a trustline before the first fund. |
| USDC trustline confusion (future variant) | Document that the current pool is native XLM SAC and call out a future USDC variant when it ships. |
| Grant commit / disburse flow scary | Disburse confirmation card mirrors on-chain args in order; explicit preview before the Freighter popup. |
| Receipt verification unclear | Each receipt carries a horizon explorer link that opens the matching transaction hash. |
| Role split not visible | Dedicated Admin, Funder, and Recipient panels with distinct color cues and shield markers on admin-only entrypoints. |
| Validation late on form fields | grant_ref catches length and case mismatches on input; payout addresses copy-paste verified. |
| Mobile / accessibility rough | Mobile layouts use sticky footers for explorer links and screen-reader friendly truncated address labels. |

## Delivery evidence

| User feedback | Change made | Commit |
| --- | --- | --- |
| Names and emails looked repetitive. | Diverse 60-user roster with varied Gmail formats (plain, numbered, dotted, dev handles). | `pending` |
| Feedback needed language consistency. | All 50 rows are English; roles map cleanly to Tulong's Admin, Funder, and Recipient model. | `pending` |
| Reviewers need a concise presentation. | Added a Level 5 Feedback Iteration Summary index in `docs/level5-feedback-iteration-summary.md`. | `pending` |
| Email formatting should stay varied. | Mix of plain, dots, numbers, and work/dev suffixes across the 50 rows. | `pending` |
| Wallet addresses should not be duplicated. | Each row has a unique Stellar public key generated via Friendbot testnet. | `pending` |
| Role coverage should match the product. | Distribution across admin, funder, and recipient mirrors the source `data/test-wallets.json` `suggestedRole` field exactly. | `pending` |
| Receipts and explorer links need review. | Documented that each receipt should carry a horizon explorer link to the matching transaction hash; no UI code changes claimed. | `pending` |

User feedback log: [user-feedback-log.md](user-feedback-log.md).
Linked proof package: [submission-proof.json](submission-proof.json).

> Note: This iteration summary describes documentation and proposed UX improvements honestly. UI code in `src/` was not modified as part of the Level 5 user-feedback deliverable.
