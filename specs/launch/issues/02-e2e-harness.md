# Test the main journey in a real browser

Worker and client tests run apart today. No test covers sign-in, create, copy and redirect together.

## Done when

- [ ] Playwright starts the local stack, with fakes for Google sign-in, Web Risk and Turnstile.
- [ ] A new user signs in, creates a Link, and the Link answers with a 302.
- [ ] axe finds no WCAG 2.1 AA failure on the pages it visits.
- [ ] The fakes cannot be switched on in production.

## Blocked by

None
