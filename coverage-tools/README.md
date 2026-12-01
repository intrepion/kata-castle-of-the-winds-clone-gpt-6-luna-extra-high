# Windglass authored gameplay coverage

From a clean checkout with Node 24:

```sh
npm ci --prefix coverage-tools --ignore-scripts --no-audit --no-fund
npm run --prefix coverage-tools coverage
```

The report verifies the checked-in JavaScript is exactly what the pinned TypeScript compiler emits. It runs the same ten gameplay checks against both shipped JavaScript and a fresh instrumented build, then counts authored lines and branches across the entire application (`game.ts`). Source coordinates and counter IDs must match before aggregation. The script writes temporary files only and does not launch a browser or use network access during the report.

Tests exercise real app callbacks using a seeded random source and small in-memory DOM, Canvas, storage and timer boundaries. Later-floor fixtures use the app’s Continue path. These tests do not validate browser drawing, pixels, or screenshots, and are not a substitute for the existing loopback browser smoke test. Generated JavaScript, tests, and the separate arcade metadata verifier are not application source and are not counted twice.

Report only: no minimum coverage gate. This addition does not change the existing workflow, website, or screenshots.
