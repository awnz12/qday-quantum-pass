# Q-Day Quantum Pass — My First Hybrid Post-Quantum Transaction

A beginner (**Quantum Pass**) entry for **Build Before Q-Day: The QoreChain
Developer Fest** (build.qorechain.io), built on the QoreChain testnet
(`qorechain-diana`).

This project does the one thing the Quantum Pass asks for, end to end:

1. **Register** a post-quantum ML-DSA-87 key (NIST FIPS 204) for a fresh
   testnet account, bound to its classical secp256k1 key.
2. **Send a hybrid-signed transaction** — one transaction signed with *both*
   keys at once — that opens the EVM authorisation window.
3. **Deploy** a small Solidity contract (`Counter`) through that window.
4. **Read the proof back from the chain**: the public REST endpoint shows the
   `PQCHybridSignature` extension (a 4,627-byte ML-DSA-87 signature next to
   the 64-byte classical one) and a `pqc_hybrid_verify` event with status
   `verified`. An original script in this repo, `scripts/verify.ts`, performs
   that read-back and prints the verdict.

Why it matters: if classical signatures are ever broken, an account whose
transactions also carry an ML-DSA-87 signature does not fall with the
classical key alone. This project is that idea, running live on the testnet,
following the official
[Workshop 1 guide](https://docs.qorechain.io/build-before-qday/workshop-1/).

## How it was built

Scaffolded with the official generator (kept visible here on purpose — the
fest jurors check its use by hand), then extended with the `verify`
read-back script and this documentation:

```sh
npx create-qorechain-dapp@latest qday-quantum-pass -t hardhat --network testnet --package-manager pnpm
```

Stack: Hardhat 3, Solidity 0.8.24, `@qorechain/sdk` + `@qorechain/evm`
0.14.x, TypeScript, pnpm.

## Testnet addresses used by this project

Throwaway account created only for this fest (test QOR only, no real funds):

| Form | Address |
| --- | --- |
| QoreChain native | `qor1t4ry5plzphwavxymrugvtgl467ypv6uhndlyuv` |
| EVM | `0x5D464A07E20dddD6189B1f10c5A3f5d788166B97` |

## On-chain proof

<!-- Filled in after the funded run; hashes are public testnet data. -->

| Step | Transaction / address |
| --- | --- |
| PQC key registration | _pending_ |
| Hybrid-signed window open (the Quantum Pass transaction) | _pending_ |
| `Counter` contract deployed | _pending_ |
| `pqc_hybrid_verify` status for the window-open tx | _pending_ |

## Run it yourself

Prerequisites: Node.js 22 or later (Hardhat 3 requires it), pnpm, and a
funded throwaway testnet account. Test QOR comes from the faucet at
[dashboard.qorechain.io/faucet](https://dashboard.qorechain.io/faucet)
(100 QOR per account and per address, once every 24 hours).

```sh
pnpm install
cp .env.example .env   # then fill in your own testnet secrets — never commit .env
pnpm test              # Counter tests on Hardhat's simulated network (2 passing)
pnpm window status     # account, PQC key, window
pnpm window register   # once per account: registers its ML-DSA-87 key (~0.09 QOR)
pnpm window open       # the hybrid-signed transaction: opens the window
pnpm deploy:testnet    # deploy Counter through the open window
pnpm verify <TX_HASH>  # read the window-open tx back and print the chain's verdict
```

## Before you deploy: open an EVM window

QoreChain admits an EVM transaction only when the sender has:

1. a registered **ML-DSA-87** key, and
2. a live **EVM authorisation window**.

Both are set up on QoreChain's native lane with messages signed with the
post-quantum key, so the secp256k1 key in `PRIVATE_KEY` can never authorise
spending on its own. A deploy from an account without them is refused.

- `pnpm window register` is a one-time step per account.
- `pnpm window open` sends the hybrid-signed message; by default the window
  lasts 600 blocks and allows 5 transactions.
- Opening a window **advances the account's nonce**: open it first, wait
  about 10 seconds, then deploy. If Hardhat stops with `HHE10402`, run
  `pnpm deploy:testnet` again.
- The account comes from `PRIVATE_KEY` together with
  `QORE_PQC_RECOVERY_CODE` (a `QRC1...` code the ML-DSA-87 key is derived
  from). Keep using the same code: a different code means a different
  post-quantum key. `pnpm window recovery-code` prints a new one.

## Networks

| Network | EVM chain id | Hardhat network | RPC |
| --- | --- | --- | --- |
| Testnet (`qorechain-diana`) | 9800 | `qorechainTestnet` | `https://evm-testnet.qore.host` |
| Mainnet (`qorechain-vladi`) | 9801 | `qorechain` | `https://evm.qore.host` |

REST endpoint: `https://api-testnet.qore.host` · Explorer:
[explore.qore.network](https://explore.qore.network) (switch to Testnet).

## Project layout

```
contracts/Counter.sol          the contract (workshop starter, Apache-2.0)
test/Counter.ts                tests (node:test + viem)
ignition/modules/Counter.ts    the deploy module
scripts/window.ts              the EVM window helper (pnpm window)
scripts/verify.ts              read a tx back and check the hybrid verdict (pnpm verify)
hardhat.config.ts              compiler settings and the QoreChain networks
```

## Safety

- The deployer account is a throwaway testnet account created for this
  exercise. `.env` is git-ignored and never committed; never put a key that
  controls real funds in it.
- Testnet QOR has no real value and cannot move to mainnet.

## License

Apache-2.0 — see [LICENSE](LICENSE).
