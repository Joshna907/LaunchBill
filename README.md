# LaunchBill

A visual scenario simulator that explains estimated web-app costs through the workload assumptions and pricing rules behind them.

Current milestone: working local simulator. See [ARCHITECTURE.md](ARCHITECTURE.md) for the product design and [backend/README.md](backend/README.md) for the API.

The TypeScript backend provides a deterministic simulation, sampled visual timeline, usage ledger, and itemized cost estimate. The responsive browser interface is served by the backend. It lets you edit assumptions, play the traffic simulation, inspect the cost calculation, compare against a pinned baseline, and export the run.

To run locally, open `backend`, then run `npm install`, `npm run build`, and `npm start`. Visit `http://127.0.0.1:3001/` for the landing page and `/studio` for the simulator.

The landing page includes silent desktop and mobile recordings of the working studio. The interaction uses the illustrative AI-app preset and fictional unit rates, not a price quote. Reduced-motion visitors see a poster instead of autoplay.

To recreate the films, build the backend, install Playwright and its FFmpeg helper in `video`, then run `node video/record_hero.mjs` from the project root. Install `video/requirements.txt` and run `python video/edit_recording.py` to produce the MP4s and posters in `frontend/media`. Chrome must be available to Playwright, or set `CHROME_PATH`; for an existing Playwright installation outside `video`, set `PLAYWRIGHT_MODULE` to its `index.mjs` file. The raw WebM recordings are in `video/raw`.

The source files, generated hero media, and recording scripts are included in this repository. Installed dependencies and build output are generated locally.
