# SLO alert builder

**Live: https://githubajaydhage.github.io/slo-alert-builder/**

Say how reliable a service has to be, and get the error budget, the Prometheus alert rules and a test for those rules. The page also shows how long it takes until someone is paged for a full outage, for 10% errors or for a slow leak, so you can judge the alerts before you trust them.

The method is the one from [Google's SRE Workbook](https://sre.google/workbook/alerting-on-slos/): four alerts, each with a long window that decides and a short window that makes the alert stop soon after the trouble does.

## How it is tested

- Unit tests compare the budget and burn rates with the numbers in the workbook
- On every change, CI writes rules for five different targets and lets Prometheus judge them: `promtool check rules` for the syntax, and `promtool test rules` to prove that healthy traffic stays silent and an outage pages

```
npm test
npm run rules    # writes rules and their tests to out/
```

`src/slo.mjs` holds all the maths and has no dependencies.
