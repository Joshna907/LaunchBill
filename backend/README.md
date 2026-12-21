# LaunchBill backend

The backend accepts explicit workload and price assumptions, simulates a bounded AI app launch, and returns a deterministic usage ledger, a sampled visual timeline, and an itemized bill. All bundled prices are **fictional examples**, not current vendor rates.

## Run

Requires Node 22 and npm.

```sh
npm install
npm run build
npm start
```

Default address: `http://127.0.0.1:3001`. Open that address for the landing page and `/studio` for the visual simulator. Set `PORT` and `HOST` to override. `npm run dev` watches and rebuilds TypeScript; use `npm start` in a second terminal. Use `npm test` and `npm run typecheck` for checks.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Health and engine version. |
| GET | `/v1/presets/ai-launch` | Valid example scenario and fictional price snapshot. |
| POST | `/v1/simulate` | Body: `{ "scenario": ..., "pricing": ... }`. Pricing is optional and defaults to fictional example rates. |
| POST | `/v1/compare` | Body: `{ "baseline": {"scenario": ..., "pricing": ...}, "alternative": {"scenario": ..., "pricing": ...} }`. |

Try the preset with PowerShell:

```powershell
$preset = Invoke-RestMethod http://127.0.0.1:3001/v1/presets/ai-launch
$result = Invoke-RestMethod http://127.0.0.1:3001/v1/simulate -Method Post -ContentType 'application/json' -Body ($preset | ConvertTo-Json -Depth 30)
$result.bill
```

The response includes frozen scenario/pricing snapshots and their hash. Each line shows quantity, opening period usage, included amount, remaining allowance, billable amount, rate, credit, net charge, source, and contributing input IDs. `coverage.excluded` lists missing categories; the result is labeled a **modeled subtotal** when exclusions exist. Timeline events are a bounded sample spread over the duration, while all actions contribute to billed usage. Sixty cumulative usage/cost points support the visual chart. The separately assumed provisioned memory time is spread evenly across those points for display.

## Current model

The graph is fixed to visitors → hosting → cache → AI. Every visitor performs the configured number of actions. Cache hits avoid AI calls. A cache miss can trigger one AI retry. Hosting requests, transfer bytes, AI operations, active CPU time, and separately assumed aggregate provisioned GB-seconds are metered. Seeded random decisions make reruns reproducible. The configured maximum is 100,000 actions per run.

No live provider account is connected. Real vendor pricing, plan fees, shared credits, and opening usage must be entered with appropriate sources. Database, storage, taxes, discounts, and other excluded products are not inferred. The simulator gives a scenario estimate, not a guaranteed future invoice.
