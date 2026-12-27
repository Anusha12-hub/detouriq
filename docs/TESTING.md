# Verification

See [the final audit](../FINAL_AUDIT_REPORT.md#6-restart-and-reproduce) for the Docker suite, including six viewport widths, search and live checks. The commands below use the standalone profile. Maven needs network access on first run.

```powershell
Set-Location backend
.\mvnw.cmd verify
Set-Location ../frontend
npm ci
npm run build
npm run test:unit
$env:BASE_URL='http://127.0.0.1:5174'
npm test
```

Browser tests require the two servers in README and installed Chrome. CI uses Playwright Chromium. Use an isolated database. Tests create disposable accounts and trips. External map tiles are blocked in the browser test. The deterministic flow covers sign-up, a 120-minute ₹1,000 simulation, saving, starting, visiting, waiting, revising, skipping, completing and checking the passport. CSS widths are 1440 and 390. Screenshots are written into docs.

One local Chrome run took 9.2 seconds for both scenarios including browser setup. Desktop took 4.5 seconds and mobile 3.8 seconds. These times describe test automation on one machine. They do not predict provider latency or production throughput.

The optional live check sends public city names and a route corridor to third parties. From backend set `$env:LIVE_SMOKE='true'` and run `.\mvnw.cmd "-Dtest=LiveTest" test`. Clear the variable afterward. Never run it as a load test.
