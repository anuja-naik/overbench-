# OverBench | Guided PCB voltage checks

Experimental local dashboard for an electronics lab. No account, server database or build step required.

## Run on Mac
```sh
git clone https://github.com/anuja-naik/overbench-.git
cd overbench-
python3 -m http.server 8000 --bind 127.0.0.1
```
Open http://127.0.0.1:8000 in desktop Chrome. Keep the terminal running.

## Two-minute demo
1. Choose Arduino Uno R3 and Demo. Record a normal reading, then enable low voltage and record again.
2. Open Health check and select the second rail. Switch back to Live inspection. Start the camera and click a verified pad. A phone must already appear as the default webcam. Keep the camera fixed. Tracking uses the centroid of red pixels and fails with other red objects.
3. Rotate the reference model in 3D explorer. Change R1 in Simulation lab and observe the ideal RC response.
4. Compare the saved samples in Reports and export JSON. History is browser-local, grouped by board type and source across sessions. Clear site data to reset. Theme is saved locally.

## Instrument interface
Manual accepts meter entries. USB expects one JSON object per line at 115200 baud, e.g. `{"volts":3.29}`. Samples expire after 1.2 seconds. Close Serial Monitor before connecting. Disconnect in USB mode when done. Only recorded checks persist.

Probe/Probe.ino is an uncompiled experimental Arduino sketch for a separate classic ESP32 measurement unit. It assumes a 3:1 input divider and calibrated ADC. No input protection or isolation is provided. Do not connect to a target until a lab supervisor has reviewed and validated the front end against a reference meter. Never use on mains. Use Demo for evaluation.

## Tests
Run `node check.cjs` for 11 pure engine logic checks. For the browser smoke test use a Python virtual environment and run:
```sh
python -m pip install playwright
python -m playwright install chromium
python test.py
```
The browser test uses a fake camera. Physical hardware validation is separate.

## Scope
The three profiles use illustrative geometry and example ±5% voltage windows. A passing reading says nothing about overall functionality. No automatic pin identification, schematic recovery, photogrammetry, ML fault classifier, repair verification or general circuit editor yet. Simulation lab covers three ideal models: loaded RC divider, series resistors and RC low-pass. These are analytical models, not SPICE.

## Dashboard
Use the left sidebar for all nine views. The moon button switches themes. The schematic is conceptual, and diagnostics and repair guidance are rule-based. Camera-off previews are drawings. Icons from Lucide (license in icons.js).
