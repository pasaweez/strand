# API keys and `POST /v1/links`

The first slice of outside access: an owner makes an API key in Settings, and a program creates a Link with it.

## Done when

- [ ] The owner names a key and picks Read, or Read and write. The secret is shown once.
- [ ] The list shows a short prefix, when it was made and when it was last used.
- [ ] A revoked key gets a 401 at once.
- [ ] Creating a Link follows the same rules and error codes as the dashboard.
- [ ] The key actions and the new Link write audit entries.

## Blocked by

[Enforce suspension](../../launch/issues/11-enforce-suspension.md)
