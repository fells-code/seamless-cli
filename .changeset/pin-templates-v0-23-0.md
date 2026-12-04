---
"seamless-cli": patch
---

New projects scaffold the starter templates v0.23.0. Its API starters use the adapter releases that default the auth cookies to `SameSite=Lax` and refuse a state-changing request from an `Origin` the API does not allow (`@seamless-auth/express` 0.27.0, `@seamless-auth/fastify` 0.18.0, and `seamless-auth` 0.7.0 for Go, Rust and Python). The web starters send security headers and a Content-Security-Policy, the Docker builds default to the production stage, and the Express and Fastify starters run in production mode from `npm start`. Existing projects keep the templates they were scaffolded with.
