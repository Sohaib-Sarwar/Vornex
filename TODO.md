# Vornex to-do

## Done
- [x] Research with sources, requirements, threat model and plan
- [x] Escrow contract: create, claim, cancel, refund
- [x] Wallet core: keys for six networks, encrypted vault, claim links, risk rules
- [x] App: create, import, lock, fingerprint, home, assets, send, receive, scan, swap, activity, receipts, people, security, dark mode
- [x] Key work moved to native code, so the PIN opens quickly
- [x] Ask Vornex: drafts payments, answers from your own records
- [x] 65 automated tests, one against the real USDC contract on a copy of Base Sepolia
- [x] Checked on a Galaxy A14 and a Galaxy S24 Ultra
- [x] Updates over the air
- [x] Landing page, claim page and brochure
- [x] Demonstration video, README clips and architecture diagram

## Waiting for a key or test coins
- [ ] Online AI answers: add `GROQ_API_KEY` in Vercel
- [ ] Real test payments by link: send test ETH to the relayer, then run `node tools/go-live.ts` and add `RELAYER_PRIVATE_KEY` in Vercel

## Submission
- [ ] Report, in the CS-484 format
- [ ] Slides, in the app's theme

## Later
- [ ] iPhone app, with the key in the Secure Enclave design
- [ ] Signed updates (needs a paid Expo plan)
- [ ] Professional audit, before any real money
