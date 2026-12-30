# TwoPeek

TwoPeek is a sealed, cross-leader batch auction on Solana. Orders go in as hashes (commit), open only after the batch closes (reveal), and every order in a batch fills at one clearing price (settle). Each batch's commit window spans two leader turns, so no single leader sees or controls a whole batch. Built for the Solana Winter Challenge (Superteam VN).

## Develop

Needs Node 20+.

```sh
npm install
npm run dev     # http://localhost:3000
npm run build   # production build (pages, plus the devnet API routes)
npm run fast    # the finished site on localhost:3000: many times lighter than dev; PORT changes the port
npm test
```

Status: pre-alpha, devnet only. See `PLAN.md` for what is built so far.
