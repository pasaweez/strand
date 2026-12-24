# Which Cloudflare account runs Strand (withdrawn, open again)

The first decision put Strand in an account it would share with other projects. That was withdrawn on 24 Dec 2026, when Strand became its own public project. The account is not chosen yet.

What we learned still holds for the next decision:

- A Worker can only attach a Custom Domain on a zone in its own account. Delegating a subdomain zone to another account needs the Enterprise plan. So the account must hold the zones of the site, the app and the Short domain.
- Every Worker in an account shares the Workers Free cap of 100,000 requests a day. Hitting it breaks links until 00:00 UTC. Move to Workers Paid before a public launch or past 60,000 requests a day, whichever comes first, and alert at 60% of each free limit.
- The 100 free Cloudflare for SaaS custom hostnames are shared by everything in the account.
- Moving to another account later means moving zones, Workers and the D1 database together.
