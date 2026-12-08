---
"seamless-cli": patch
---

`seamless verify` now gives the Next.js starter a capture token and sends it when reading back codes. The starter's `/api/verify-capture/<recipient>` route is moving to answer only `Authorization: Bearer <SEAMLESS_VERIFY_CAPTURE_TOKEN>`, so the stack sets `SEAMLESS_VERIFY_CAPTURE_TOKEN` on the `nextjs` and `nextjs-dev` services and the harness sends it on every read. It defaults to a fixed development value of 42 characters, separate from the service token, and can be overridden from the environment. A starter from before that check ignores the variable and the header.
