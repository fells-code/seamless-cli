---
"seamless-cli": patch
---

`seamless owner-code` prints a code for an owner whose account is already verified, so the owner of a local stack can sign in again without reading container logs. Auth API 0.24.0 stopped returning a code from registration for a verified address, so the command now falls back to the sign-in code route when registration returns none. The first registration is unchanged.
