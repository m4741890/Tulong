# Tulong Grant Pool — Deployment Record

## Testnet (LIVE)

- Contract ID: `CD3L2PE7QLI6VYCYTJUIL7Q33VSE75JXTST5OVSTT2RKWFHQPAJ2EO7P`
- Admin: `GBL5RJKF4QNJ4ZPLJZ7PS7K5A4J44VEZJRV2CRTFFDRVSY2N76AIIE47` (deployer)
- Pool token (SAC): native XLM `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`
- Network passphrase: `Test SDF Network ; September 2015`
- Soroban RPC: `https://soroban-testnet.stellar.org`
- WASM hash: `0e1ceb461698cd9b5544998d7007af74cc9f42a3790539c29d9d69f2d07aff3b`
- Optimized wasm: 14,069 bytes

Explorer: https://stellar.expert/explorer/testnet/contract/CD3L2PE7QLI6VYCYTJUIL7Q33VSE75JXTST5OVSTT2RKWFHQPAJ2EO7P

### Deploy transactions
- upload:     `6350ca4cca559657b379dffd3ee66c9e9097dde0ce69832be5c064e4e5acf4ff`
- deploy:     `9cae5881e09b87bf418b0605cf738858cec4d57500693f631c9e929c2f55249e`
- initialize: `445a353f7aadbfe19da46727c4411dbf5507c25b8150748a0f570283676fe6b5`

## Entrypoints

| Method | Auth | Effect |
|---|---|---|
| `initialize(admin, token)` | admin | one-time; records admin + pool SAC token |
| `fund(funder, amount)` | funder | SAC transfer funder -> contract; raises pool balance |
| `disburse(grant_ref, admin, recipient, amount)` | admin | SAC transfer contract -> recipient; writes permanent receipt |
| `get_disbursement(grant_ref)` | — (view) | read a receipt |
| `is_disbursed(grant_ref)` | — (view) | true once a grant is paid |
| `pool_balance() / total_disbursed() / total_disbursements()` | — (view) | pool + ledger totals |
| `pause() / unpause() / set_admin(a) / upgrade(hash)` | admin | operational controls |

`grant_ref` = sha256(Tulong grant id), 32 bytes.

## Reproduce

```bash
cd source-code/contracts
cargo +1.89.0 test                                    # 11 passed; 0 failed
cargo +1.89.0 build --release --target wasm32-unknown-unknown
stellar contract optimize --wasm target/wasm32-unknown-unknown/release/grant_pool.wasm
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/grant_pool.optimized.wasm \
  --source deployer --network testnet
stellar contract invoke --id <ID> --source deployer --network testnet -- \
  initialize --admin <ADMIN_G...> --token CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC
```

## Mainnet

- Contract ID: (not deployed) — switch via `./scripts/deploy.sh public`, set
  `STELLAR_NETWORK=public` and `SOROBAN_RPC_URL=https://soroban.stellar.org`
  in `.env.local`, and re-`initialize` with the mainnet native SAC.
