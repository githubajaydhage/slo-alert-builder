# SLO alert builder

**Live: https://githubajaydhage.github.io/slo-alert-builder/**

Say how reliable a service has to be, and get the error budget, the Prometheus alert rules and a test for those rules. The page also shows how long it takes until someone is paged for a full outage, for 10% errors or for a slow leak, so you can judge the alerts before you trust them.

The method is the one from [Google's SRE Workbook](https://sre.google/workbook/alerting-on-slos/): four alerts, each with a long window that decides and a short window that makes the alert stop soon after the trouble does.

## Architecture

You say how reliable a service has to be. The page turns that into a budget, four alerts and a test, and Prometheus itself checks the result with every change to the code. On the page you can click through the same map, with the code behind every part: https://githubajaydhage.github.io/slo-alert-builder/#architecture

```mermaid
flowchart LR
  link["The address"]
  delay["How soon you know"]
  you["You"]
  budget["Error budget"]
  rules["Alert rules"]
  prometheus["Your Prometheus"]
  test["Test for the rules"]
  ci["Check with every change"]
  you --> budget
  link --> budget
  budget --> delay
  budget --> rules
  budget --> test
  rules --> prometheus
  test --> ci
  rules --> ci
```

**Follow an outage, step by step**

1. You promise 99.9%. One request in a thousand may fail.
2. The fast alert asks: is 2% of the whole budget gone within one hour? That is 14.4 times too fast.
3. At night, half of all requests start to fail. Prometheus sees the share rise in both windows.
4. Both windows are over the limit for two minutes. Somebody is paged, less than four minutes after it began.
5. The problem is fixed. The short window is clean after five minutes, and the alert stops, although the long one still remembers.
6. A slow leak would not page anyone. It opens a ticket for the next working day.

## How it is tested

- Unit tests compare the budget and burn rates with the numbers in the workbook
- On every change, CI writes rules for five different targets and lets Prometheus judge them: `promtool check rules` for the syntax, and `promtool test rules` to prove that healthy traffic stays silent and an outage pages

```
npm test
npm run rules    # writes rules and their tests to out/
```

`src/slo.mjs` holds all the maths and has no dependencies.
