# Världsträdet v3 operating cost estimate

**Status:** Budget assumptions in USD per month, before tax. These are planning allowances rather than vendor quotes, billing records or spending commitments. No billed resources are requested in this phase.


**First-family-test scenario:** Tobias selected existing hardware where capacity permits and browser-preferred delivery. Use the platform-specific setup and recurring comparisons in [hosting and distribution evidence](hosting-and-distribution-evidence.md). The cloud ranges below are sensitivity estimates.
## Monthly model

| Cost area | Isolated prototype | Private family alpha |
|---|---:|---:|
| Game compute and short-lived previews | $0–25 | $30–120 |
| Database and backups | $0–15 | $20–90 |
| CI builders, cache and retained artifacts | $0–20 | $10–80 |
| Asset object storage, delivery and egress | $0–10 | $5–90 |
| Monitoring and log retention | $0–10 | $0–40 |
| **Subtotal** | **$0–80** | **$65–420** |
| **With 25% contingency, rounded up** | **$0–100** | **$82–525** |

Prototype assumes existing desktops and a physical tablet are available, CI fits partly inside existing allowances and a single proof environment runs only as needed. Alpha assumes one region, one small always-on server, short-lived shared previews, up to 20 concurrent test users, a small managed database or equivalent operated service, and routine off-host backups. These are sizing inputs for measurement. Engine builder licensing, hardware purchases, tablet test services, signing accounts, relay/voice, storefront fees, personnel time and production uptime expectations need separate estimates once selected.

## Cost drivers to validate

- **Compute.** A continuous instance is about 730 hours/month. At an assumed $0.05/hour that is $36.50/month per instance before database and egress. Measure server tick headroom per party, memory and bandwidth with two clients first, then at the candidate alpha population.
- **CI.** At 120 runs/month × 15 billable runner-minutes the allowance must cover 1,800 minutes before quota. OS, runner size, queue concurrency and platform export needs can alter the effective rate. Report commit-to-build duration, artifact size and cache hit rate weekly during feasibility.
- **Delivery.** At an illustrative 2 GB initial install × 100 downloads per month there are 200 GB of transfers before updates. Add patch and retry traffic, asset fetches from CI and archive recalls. Compare measured package download and streaming behavior before selecting a backend.
- **Storage.** Track primary assets, Git LFS history and bandwidth, generated packages, databases, backup retention and logs independently. Keep temporary builds and previews on explicit expiry. Measure restores as well as steady-state storage.
- **Monitoring.** Begin with service and client error counters, budgets on log ingestion and a named alert owner. Agree a retention window and check it against data protection and cost needs.

Track cost per active family-hour as attributable monthly spend divided by the sum of participating families’ session-hours. At 40 family-hours in a pilot month, the contingency-inclusive alpha estimate implies about $2.05–$13.13 per family-hour. This illustrative figure changes with utilisation and excludes the items listed above.

DevOps should present a vendor-specific estimate after the engine, distribution model and alpha population are selected. Tobias approves the cap, target devices, regions and any public service commitment. Suggested budget notifications are 50%, 80% and 100% of the approved cap. Current provider invoices, credits and ownership remain unverified. [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) · [Git LFS billing](https://docs.github.com/en/billing/concepts/product-billing/git-lfs)
