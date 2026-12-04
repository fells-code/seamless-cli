---
"seamless-cli": patch
---

New projects scaffold auth API v0.24.3 and the starter templates v0.23.0.

The auth API release brings the v0.24 security fixes: magic links need the code from the link fragment, step-up and factor enrollment are stricter, refresh token reuse is detected at any age, pre-auth endpoints answer the same whether or not an account exists, and the OpenID Provider contract is version 4, so a scaffolded stack can run `@seamless-auth/oidc-provider` 0.5.x.

The templates' API starters use the adapter releases that default the auth cookies to `SameSite=Lax` and refuse a state-changing request from an `Origin` the API does not allow (`@seamless-auth/express` 0.27.0, `@seamless-auth/fastify` 0.18.0, and `seamless-auth` 0.7.0 for Go, Rust and Python). The web starters send security headers and a Content-Security-Policy and read the magic link code from the fragment, the Docker builds default to the production stage, and the Express and Fastify starters run in production mode from `npm start`. Existing projects keep the versions they were scaffolded with.

On auth API 0.24 a step-up only accepts an authenticator app enrolled before the session signed in. When the app is newer, the CLI now says to sign in again and keeps the session, where it used to refresh the session, retry, and then clear it with a message that the session was rejected.
