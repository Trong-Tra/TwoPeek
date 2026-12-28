# Blood notes

What we find using Blood (pinned v0.0.22) for the TwoPeek feed server. Each entry: what we ran, what we expected, what happened, outcome.

## Measurements

### 2026-12-25 · `/health` spike (`server/main.blood`)

A `http.App` layer with one route, served by `http.serve(8787)` on 127.0.0.1. No RPC, TLS or SSE yet.
Machine: Apple Silicon Mac, macOS (Darwin 25.5). Build: `blood build feed.main -o ./feedsrv` (default release).

| What | Result | How |
|---|---|---|
| Build time | 2.6 s wall | `time blood build …`, deps already fetched |
| Binary | 683,268 bytes (667 KB) | `ls -l`; only links `libSystem` (`otool -L`) |
| Start to listening | 1.4–4.6 ms over 5 runs | spawn, then poll a TCP connect |
| First run ever | 603 ms | first launch of a new binary; macOS checks it once, later runs are 1–5 ms |
| Memory | 1,984 KB RSS idle; 2,064 KB after load | `ps -o rss` |
| Throughput | 42,289 req/s, 0 failed, mean 0.76 ms, p99 3 ms | `ab -n 20000 -c 32 /health`, same machine |

Next: the same on Render's free tier (Linux, shared CPU), then with `wss` to RPC and SSE out.

### 2026-12-27 · the feed server on mainnet (`server/main.blood`), partial soak

wss to `api.mainnet-beta.solana.com` (`slotSubscribe`, Blood's TLS), `getSlotLeaders` over HTTPS, one SSE client on `/feed`. Machine: Apple Silicon Mac. Stopped by hand after 8 of the planned 30 minutes; the full 30-minute run is still to do.

| What | Result |
|---|---|
| Events | 2,205 in 8 min (~276 a minute, one per slot, ~217 ms each) |
| Reconnects | 0 (one `connected` line in the log) |
| Memory | 13.6 MB RSS at minute 1, then flat at 12.0–12.1 MB |
| In Docker (linux/arm64, debian-slim) | 2.2 MiB, wss to devnet with the system roots; image 107 MB |
| Binary | 1.9 MB (`feedsrv`, with TLS, the HTTP client and SSE) |

Every compile error while writing it was our misuse, and each diagnostic named the fix: linear `WsConn` must close on every path, `WorkerLane` has no default layer, `try` wraps one failure, enum errors aren't struct patterns, `std.time.millis` takes `i64`. **Outcome:** nothing to report upstream.

## Findings

### `blood pkg add http` prints the manifest lines instead of writing them

Ran `blood pkg add http` (and with `--caps …`). It printed the `Dep { … }` and three `Grant { … }` lines and left `package.blood` unchanged. `blood guide packages` says it "prints these lines", so this matches the docs. We pasted them in and ran `blood pkg lock`. **Outcome:** expected behaviour, not reported.

### `blood lint` shows advice from the `tls` dependency

`blood lint` in `server/` passes on our code but lists `advice` lints (`large_copy_struct`, `unused_fails`, `unmarked_copy`) inside `tls.*`. Advice only, no errors. **Outcome:** noted; ask the user whether to mention it upstream when we file the first real report.

### 2026-12-25 · the same `/health` in Node, for reference

`node:http` server answering `/health`, Node v24.10.0, same machine, same `ab` run.

| What | Blood | Node |
|---|---|---|
| On disk | 667 KB binary | 112 MB `node` runtime + script |
| Start to listening | 1.4–4.6 ms | 34–58 ms |
| Memory idle / after load | 1.9 / 2.0 MB | 54.8 / 76.3 MB |
| Throughput | 42,289 req/s | 42,324 req/s |

Throughput is a tie: one `ab` process at 32 connections is likely the limit, not either server. The landing page shows these numbers with this caveat.
