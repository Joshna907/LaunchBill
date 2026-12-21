# LaunchBill

**See how a launch scenario turns visitor traffic into usage and estimated cost.**

LaunchBill is a local visual simulator for an AI-backed web app. Set the number of visitors, what each visitor does, cache behavior, retries, and resource usage. The studio runs those assumptions through a simple stack and shows the request path, an itemized estimate, and the inputs behind each charge.

> [!IMPORTANT]
> The bundled provider and prices are **fictional examples**. LaunchBill currently shows a **modeled subtotal**, not a prediction of your actual cloud bill. It does not connect to a provider account or fetch live rates.

![LaunchBill scenario studio showing the workload map and itemized estimate](frontend/media/launchbill-hero-poster.jpg)

## Try it locally

Requires **Node.js 22 or newer** and npm.

```sh
git clone https://github.com/Joshna907/LaunchBill.git
cd LaunchBill/backend
npm ci
npm run build
npm start
```

Open [http://127.0.0.1:3001](http://127.0.0.1:3001) for the landing page or [http://127.0.0.1:3001/studio](http://127.0.0.1:3001/studio) for the simulator. The server listens on localhost by default; set `HOST` and `PORT` to change that.

The frontend has no separate install or development server. Fastify serves the HTML, CSS, JavaScript, and recorded hero media from `frontend/`.

## What you can do

1. **Set a workload.** Start from the illustrative AI-app preset and change visitors, actions per visitor, the launch window, cache hit rate, and AI retry rate. Advanced inputs cover transfer size, active CPU time, and assumed provisioned memory time.
2. **Watch the request path.** Play or replay a sampled path through visitors → hosting → cache → AI. The chart and bill still account for every modeled action, including actions omitted from the visual sample.
3. **Inspect the estimate.** Expand a charge to see its usage, allowance remaining after earlier billing-period usage, rate, applied credit, source, and contributing assumptions. Unsupported categories remain visible as exclusions.
4. **Compare and export.** Pin a run as a baseline, change the scenario, inspect the subtotal difference, or export the full run as JSON.

The example starts with **1,000 visitors over one hour**, three actions per visitor, a 25% cache hit rate, and a 5% chance of one AI retry. These are editable assumptions, not measurements of a real app.

## How the estimate is built

| Meter | Modeled from |
| --- | --- |
| Hosting requests | Visitors × actions per visitor |
| Data transfer | Actions × upload and response bytes |
| AI operations | Cache misses plus at most one retry per miss |
| Active CPU time | Actions × configured CPU milliseconds |
| Provisioned memory time | A separate aggregate GB-seconds input |

The engine applies each meter's included allowance after opening billing-period usage, then applies the configured rate and any shared credit. It uses a fixed random seed for reproducible cache and retry decisions. Playback speed does not change the calculated usage or bill.

The initial graph is fixed. Its illustrative pricing snapshot lists database, storage, cache-service charges, taxes, negotiated discounts, and other provider products as **excluded**. An omitted charge is never presented as zero. For the exact request and billing fields, see the [backend guide](backend/README.md).

## API

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Server status and engine version |
| `GET` | `/v1/presets/ai-launch` | Example scenario and fictional pricing |
| `POST` | `/v1/simulate` | Run a scenario with an optional pricing snapshot |
| `POST` | `/v1/compare` | Compare two compatible scenarios |

For example, with the server running, PowerShell can fetch and simulate the preset:

```powershell
$preset = Invoke-RestMethod http://127.0.0.1:3001/v1/presets/ai-launch
$run = Invoke-RestMethod http://127.0.0.1:3001/v1/simulate -Method Post -ContentType 'application/json' -Body ($preset | ConvertTo-Json -Depth 30)
$run.bill.modeledSubtotal
```

The [backend guide](backend/README.md) documents the response, comparison rules, and current model limits.

## Project layout

| Path | Contents |
| --- | --- |
| `backend/src/` | Fastify API, scenario validation, simulation engine, illustrative preset |
| `backend/test/` | API and engine checks |
| `frontend/` | Responsive landing page and interactive studio |
| `frontend/media/` | Recorded desktop/mobile hero films and posters |
| `video/` | Scripts and raw recordings used to produce the hero films |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Product and engine design notes, including possible future work |

## Development

From `backend/`:

```sh
npm run typecheck
npm test
```

`npm run dev` watches and rebuilds TypeScript. Run `npm start` in another terminal and restart the server after backend changes. The tests cover API responses, deterministic runs, allowances, retries, and bill accounting.

The landing page's hero films are recordings of the working studio. To recreate them, build the backend, install Playwright with Chromium for `video/record_hero.mjs`, then install `video/requirements.txt` and run `video/edit_recording.py`. The generated MP4s and posters are already committed, so none of these tools are needed to run LaunchBill.
