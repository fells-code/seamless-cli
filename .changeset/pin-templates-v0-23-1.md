---
"seamless-cli": patch
---

New projects scaffold the starter templates v0.23.1.

The API starters refuse the example database password, `mypassword`, unless they run in development; a scaffolded project's `api/.env` keeps development mode, so the local stack starts as before. FastAPI refuses `UI_ORIGINS=*`. Request logs no longer record magic link tokens: Fastify's per-request logging and uvicorn's access log are off, Gin's panic recovery logs the route pattern, and the nginx web starters log the path without the query string or referrer. The Expo starter shows fixed error messages, waits for the session before rendering signed-in screens, drops the unused app link claims, and requires an `https` API URL outside local addresses. The React OAuth starter uses the SDK's OAuth helpers. The Next.js starter's conformance read-back route needs `SEAMLESS_VERIFY_CAPTURE_TOKEN`, which `seamless verify` already sends. Existing projects keep the versions they were scaffolded with.
