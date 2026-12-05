# Windglass Keep Luna extended authored coverage

From the repository root with Node 24:

```sh
npm ci --prefix coverage-tools --ignore-scripts
node .github/test-fixtures/windglass-luna-extra/report.cjs
```

Opt-in extension of the existing locked report. Temporarily stages the
existing suite plus three regression cases. It adds spell-button elements to
the in-memory DOM stand-in; the shipped and instrumented game files are
otherwise exercised as before. No browser pixel verification or gate changes.
