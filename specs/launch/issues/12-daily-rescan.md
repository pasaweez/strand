# Check destinations again

A destination is checked only when its Link is created. It can turn bad later.

## Done when

- [ ] A daily job checks active Links whose verdict is older than 7 days.
- [ ] A bad verdict flags the Link and writes an audit entry.
- [ ] Each run stays under a set number of Web Risk lookups.

## Blocked by

None
