# ALBANIA AI RISK WATCH · LRE 2027
National Dashboard Online V1.0 — public, read-only.

The local Python platform continues independently. Only `snapshot.json` is refreshed by a future publishing process. The initial dataset was exported from the LRE normalized status dated 2026-12-31T13:24:38Z. It is not a live feed. The site displays the snapshot date, a staleness notice after 60 minutes, and the source check times. Browser refresh only checks whether a newer snapshot has been published.

## Export
The provided Python 3 script is a strict field-selection exporter. On Windows, run it using the actual local normalized JSON path and a separate output path:

`python export_snapshot.py "C:\Users\LENOVO\Desktop\ALBANIA_AI_RISK_WATCH\02_DATA_INTEGRATION\RISK_NORMALIZED_STATUS.json" snapshot.json`

Only the resulting `snapshot.json` is intended for publication. Never publish the original normalized file, API keys, secrets.env, local paths, logs or raw AI reports. Future authenticated automatic publishing should write only the snapshot file, using separate scoped credentials stored locally. That connection has not yet been configured.

## Attribution
The public snapshot contains selected, transformed data from GDACS, USGS, EMSC-CSEM SeismicPortal (CC BY 4.0), Copernicus Emergency Management Service GloFAS (CEMS-FLOODS datasets licence), NASA LANCE/EOSDIS FIRMS and Copernicus CAMS/Open-Meteo (CC BY 4.0). See the source attribution section in the dashboard.

Educational monitoring prototype, not an official public warning system. Deterministic flow thresholds are not probabilities and thermal anomalies are not confirmed fires. No official safety decisions should be based on this page.
