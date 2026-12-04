# Seamless CLI

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![npm version](https://img.shields.io/npm/v/seamless-cli.svg?style=flat)](https://www.npmjs.com/package/seamless-cli)
![coverage](resources/coverage-badge.svg)
[![conformance](https://github.com/fells-code/seamless-cli/actions/workflows/conformance.yml/badge.svg)](https://github.com/fells-code/seamless-cli/actions/workflows/conformance.yml)

Seamless CLI is the CLI for Seamless Auth, open source passwordless auth. It scaffolds, checks, and verifies Seamless Auth projects.

## Quick start

```bash
npm install -g seamless-cli
seamless init my-app --local --yes --email=you@example.com
```

It never prompts (a missing value exits with an error naming the flag), so it is safe for coding agents and CI.

Run without flags, `seamless init` guides you through creating a fully working authentication stack with a web app, API, and auth server that are already connected and ready to run.

---

## Start here

New to Seamless Auth? The [self-hosted quickstart](https://docs.seamlessauth.com/start/quickstart/) runs the full stack locally with Docker. If Seamless hosts your auth instance, follow the [managed quickstart](https://docs.seamlessauth.com/start/managed-quickstart/) instead.

This repo is the CLI, which sits outside the diagram below: `seamless init` scaffolds the whole stack from the [seamless-templates](https://github.com/fells-code/seamless-templates) starters, and `seamless check` and `seamless verify` test it once it runs.

```mermaid
flowchart LR
  browser["Browser<br/>@seamless-auth/react"] -- "signed httpOnly cookies" --> backend
  native["Native app<br/>@seamless-auth/react-native"] -- "bearer tokens" --> backend
  backend["Your backend<br/>@seamless-auth/express, fastify, or nextjs<br/>mounted at /auth"] -- "bearer token + service token" --> api
  api["seamless-auth-api<br/>owns the session"] --> db[("Postgres")]
  backend -. "verifies tokens with JWKS" .-> api
```

[How the pieces connect](https://docs.seamlessauth.com/start/overview/#how-the-pieces-connect) explains each hop. [Compatibility matrix](https://docs.seamlessauth.com/build/ecosystem/#compatibility-matrix) lists which package versions work together.

### Scaffold a project

Run the CLI with `npx`:

```bash
npx seamless-cli init my-app
```

Or run it in your current directory:

```bash
npx seamless-cli init
```

You’ll be guided through a short setup process. For a local stack, `init` asks, in order:

- **Web example**: the web starter. Full-stack templates such as Next.js are offered here too.
- **Backend framework**: the api starter. Skipped for a full-stack template, which serves `/auth`
  itself.
- **Mobile app**: an optional mobile starter (defaults to none).
- **Your email**: the owner email, which becomes the admin when you register.
- **How would you like to run Seamless Auth?**: the auth server as a Docker container
  (recommended) or a local dev server.
- **How would you like to host the admin console?**: served by your API at `/console`
  (recommended), a separate container from the official image or a cloned repo, or none. A
  full-stack template is offered only served by the web app at `/console` (recommended) or none.
- **Which OAuth providers do you want to enable?**: only for a template that sets up OAuth (such as
  `react-oauth`), followed by each chosen provider's client ID and secret
  (and directory tenant ID where the provider needs one).

Before these, `init` may ask whether to scaffold into a non-empty directory, and, when you are
signed in with a managed application, whether to connect to it instead (see below).

---

## Getting help

`seamless --help` lists every command, and every command documents itself:

```bash
seamless init --help
```

`-h` is the short form, and `seamless help <command>` is the spelled-out one, so
`seamless verify -h`, `seamless verify --help`, and `seamless help verify` all print the flags,
subcommands, and examples for `verify` only. If a command takes a value that is literally `-h`,
put it after `--` (`seamless config set key -- -h`).

---

## Connecting to a managed instance

If you are signed in to the Seamless portal (`seamless login`) and your account has at least one
provisioned application, `init` offers to connect the new project to it instead of scaffolding a
local auth server. Managed leads the prompt, since being signed in signals intent, but it is a
question rather than an assumption.

```bash
seamless login          # once, no profile needed
seamless init my-app    # asks: connect a managed application, or scaffold local
```

With no session, nothing provisioned yet, or `--local`, you get the local stack below. An account
whose applications are still provisioning is told so and continues to a local scaffold rather than
failing.

What happens:

- The CLI lists your applications from the control plane and, when you have more than one, asks
  which to connect. Skip the prompt with `--app <id>` (an application id or infra id).
- It issues the application's service token from the control plane (the real credential, not a
  locally generated secret) and writes it as `SEAMLESS_SERVICE_TOKEN`, with the managed auth server
  URL and the JWKS key id, into `api/.env`. The frontend keeps pointing at your backend, which runs the adapter at `/auth`; the
  browser never talks to the auth server directly.
- It reads the application's bundled database and writes `DATABASE_URL` into `api/.env` as
  `postgres://USER:PASSWORD@host:port/db?sslmode=require`. **The user and password stay as literal
  placeholders**: the CLI never asks the control plane to reveal them, so no live database credential
  reaches your disk or your terminal. Copy them from the dashboard. An application whose database is
  still provisioning gets a warning instead, and the scaffold continues.
- No local auth server, Docker Compose, or admin dashboard is generated. Auth, users, and OAuth
  providers are managed from the dashboard.

Because the service token is shown only once at issue time, `init` confirms before issuing a new
one for an application that already has a token (issuing a new token invalidates the old one).

Run inside an existing project (a non-empty directory) to wire it up in place: `init` updates
`api/.env` when an `api` directory is present, otherwise it prints the values to set by hand.
A project scaffolded before 0.24.0 reads its token from `API_SERVICE_TOKEN`; when `api/.env` has
that variable and not `SEAMLESS_SERVICE_TOKEN`, the new token goes into `API_SERVICE_TOKEN` in
place (`seamless add` does the same), so the app keeps reading it. Your own source is never
overwritten.

### Seeing your managed applications

```bash
seamless apps list              # reference, name, plan, status, instance URL
seamless apps list --json
seamless apps get <id>          # detail for one application
seamless apps get my-app        # a name or infra id works too
seamless apps get <id> --json
```

`apps` uses the portal session, so it needs `seamless login` and never an instance profile.
Applications the control plane has not finished provisioning are listed with `(provisioning)` in
place of an instance URL.

`apps get` reports whether a service token has been issued, showing the masked value and its issue
date. The live token exists only at rotation time, so the control plane never re-shows it. Checking
here first is worth doing before `init` connects a project, since connecting rotates the token and
invalidates the old one.

Escape hatches:

- `seamless init --local` forces the self-hosted flow below without contacting the control plane.
- `seamless init --app <id>` is explicit managed intent: it skips both questions and fails rather
  than silently scaffolding local if you are not signed in.
- With no portal session, `init` uses the self-hosted flow automatically. A profile session is not
  consulted: signing in to an auth instance you administer says nothing about whether you have a
  managed account.
- In a directory that already has files, `init` asks whether to connect it to a managed application
  or scaffold in place. Starter files overwrite anything with the same name, so scaffolding there is
  never assumed.
- `SEAMLESS_PORTAL_API_URL` overrides the control-plane host (defaults to the managed service), and
  `SEAMLESS_PORTAL_AUTH_URL` overrides the portal auth instance the login targets.

---

## Choosing a starter

`seamless templates list` shows every starter `init` can scaffold, with the flags that select it:

```bash
seamless templates list
```

```text
ID           KIND       FRAMEWORK  FLAGS                   STATUS
react-vite   web        react      --basic, --react-vite   stable
react-oauth  web        react      --oauth, --react-oauth  stable
angular      web        angular    --angular               beta
vue          web        vue        --vue                   beta
svelte       web        svelte     --svelte                beta
express      api        express    --express               stable
fastify      api        fastify    --fastify               beta
gin          api        gin        --gin                   beta
axum         api        axum       --axum                  beta
fastapi      api        fastapi    --fastapi               beta
expo         mobile     expo       --mobile, --expo        beta
nextjs       fullstack  nextjs     --nextjs                beta

Pass a flag to seamless init to skip that layer's prompt, e.g. seamless init --oauth
```

Every template answers to `--<id>`; some also declare a shorter `--<alias>`, and the two are
interchangeable. Passing a flag skips that layer's prompt:

```bash
seamless init my-app --react-oauth --express
```

A web and an api starter are always placed. A mobile starter is optional: the prompt defaults to
none, and `--mobile` (or `--expo`) includes it at `mobile/`. Its email codes and sign-in links work
against the local stack as soon as `init` finishes; passkeys need an associated domain, which the
starter's README walks through.

`--json` emits the registry entries for scripting. The command needs no login and reads the same
registry `init` does, so `SEAMLESS_TEMPLATES_DIR` and `SEAMLESS_TEMPLATES_REF` apply.

---

## Scripting init

`--yes` answers every question with the recommended option instead of prompting, so `init` runs from
CI, a Dockerfile, or a script with no terminal attached:

```bash
seamless init my-app --local --yes --email=you@example.com
```

Each question also has its own flag, honored with or without `--yes`:

| Flag | Question | Default under `--yes` |
| --- | --- | --- |
| `--web=<id\|alias>` | Web example (also takes a full-stack template) | first selectable web template |
| `--api=<id\|alias>` | Backend framework (not asked for a full-stack template) | first selectable api template |
| `--mobile=<id\|alias>` | Mobile app | none |
| `--email=<address>` | Owner email (becomes the admin) | required |
| `--auth=<docker\|local>` | How the auth server runs | `docker` |
| `--admin=<api\|image\|source\|none>` | Where the admin console is hosted (`api` or `none` for a full-stack template) | `api` |

Two things `--yes` deliberately will not decide for you:

- **Managed or local.** With a portal session and neither `--local` nor `--app <id>`, `init` stops
  rather than guessing where the project's auth lives.
- **Anything destructive.** Scaffolding into a directory that is not empty (starter files overwrite
  anything with the same name) and rotating a managed application's existing service token (which
  breaks whatever is deployed on the old one) both take `--force`, not `--yes`.

`--email` has no safe default, so under `--yes` it is required unless `seamless login` has left a
portal session to take it from. Templates that would prompt for OAuth provider credentials are
scaffolded with none configured; add them afterwards with `seamless config oauth-providers add`.

Without a terminal on stdin, `init` will not render a prompt nobody can answer. It stops on the
first unanswered question and names the flag that answers it:

```text
$ seamless init --local < /dev/null
Error: "Web example" needs an interactive terminal, and this run does not have one.
Pass --web=<id> to choose one (see `seamless templates list`), or --yes to take the
recommended template.
```

A fully flagged run works the same on a pipe as it does on a terminal.

---

## What gets created

Depending on your selections, the CLI generates a project like this:

```text
my-app/
├─ auth/                  # Seamless Auth server source (local auth mode), or just its .env
├─ web/                   # React web application, or a full-stack app (see below)
├─ api/                   # Express or Fastify API server (not for a full-stack app)
├─ mobile/                # Expo mobile app (--mobile only)
├─ admin/                 # Admin console source (--admin=source only)
├─ docker-compose.yml     # not written for a managed project; holds no secrets
├─ .gitignore             # keeps every .env and key file out of git
├─ seamless.config.json
├─ AGENTS.md              # guide for coding agents, written from your choices
└─ CLAUDE.md              # "See @AGENTS.md", so Claude Code loads it
```

All services are preconfigured to work together.

The root `AGENTS.md` describes this project as init built it: which directory came from which
template (linking each starter's own `AGENTS.md`), the ports and admin console, how to start the
stack, who the first admin is, and the rules an agent should follow (use the SDK and adapter, never
hand-rolled JWT, password, session cookie or login code). Like the other root files, it replaces
one already there when you scaffold into a non-empty directory with `--force`.

- Web calls the API
- API communicates with the auth server
- Auth manages sessions and tokens

The API and the auth server share one service token, `SEAMLESS_SERVICE_TOKEN`, written to
`auth/.env` and to `api/.env` (or `web/.env` for a full-stack app). Every secret lives in those
`.env` files, written with mode 0600 and loaded by compose through `env_file:`, so the generated
`docker-compose.yml` holds none and the root `.gitignore` keeps them out of git.

### Full-stack templates

A full-stack template is the web app and its own backend in one: it serves the `/auth` routes
itself, so the project has no `api/`. The first is the Next.js App Router starter
(`seamless init --nextjs`, or pick it at the web prompt):

- `web/` holds the Next.js app, which runs `/auth` through `@seamless-auth/nextjs`. The backend
  question is skipped, and `--api` is refused alongside it.
- On the local stack, `docker compose up` runs it in development on port 5173, with the source
  mounted for reload. One-time codes and sign-in links print in `docker compose logs web`.
- `--admin=api` (the default) has the web app serve the admin console at
  `http://localhost:5173/console`, proxied from the auth server through `@seamless-auth/nextjs`,
  so it shares the app's origin and session cookies. `--admin=none` leaves it out. The container
  modes (`image`, `source`) are refused: a dashboard on `:5174` would call the app's `/auth`
  cross-origin, which its route handler does not allow.
- `seamless check` expects no API and checks the web app's `/health`. `seamless verify` runs the
  starter from its own Dockerfile's `runtime` target against specs written for its screens, and
  `--dev` adds a second pass on `next dev` (see [`seamless verify`](#seamless-verify)).

No manual wiring is required.

---

## Adding Seamless Auth to an existing project

`seamless init` starts a new project. For an app you already have, run `seamless add` in it:

```bash
seamless add --local --email=you@example.com   # an auth server on this machine
seamless add --app <id>                        # or a managed application (needs seamless login)
```

It finds a backend and a web app, at the project root or `api/`, `server/`, `backend/`, `web/`, `client/`, `frontend/`, `app/`, `apps/*` or `packages/*`, then:

The backend can be Express or Fastify, Go (net/http, Gin, chi or Echo), Rust (Axum), or Python (FastAPI or Django). The web app can be React, Angular, Vue or SvelteKit.

- connects an auth server. `--local` writes `seamless/docker-compose.yml` (the auth server and its Postgres) with its secrets in `seamless/.env`, which is gitignored. The compose file names its project after the repository (`<repo>-seamless`, kept on a re-run), so each repository gets its own database and signing keys. `--app` connects a managed application instead.
- writes the backend's `.env` (auth server URL, service token as `SEAMLESS_SERVICE_TOKEN`, service token kid, and a cookie secret if you have none) and the web app's API URL in `.env.local` (Angular, which does not read `.env`, gets it in the printed code). It keeps every value you already have and every comment.
- installs the adapter and the web binding (with `react-router-dom`, `vue-router` or `@angular/router` when the app has no router yet, and for Python `python-dotenv`, plus `django-cors-headers` for Django) with your own tool: npm, pnpm, yarn or bun, `go get`, `cargo add`, `uv add` or `poetry add`. A plain pip project gets the `pip install` printed, since only you know which environment it belongs in. `--skip-install` prints every command instead.
- prints the lines to add to your server and to your web app, file by file: the adapter with credentialed CORS for your web origin, the provider or plugin, the bundled sign-in screens as routes, and guards for signed-in and signed-out pages. Each comes in the project's own language, TypeScript or JavaScript to match it. It never edits your source files.

The backend's origin defaults to `http://localhost:<port>`: `PORT` from its `.env`, else the port in the entry file's listen call, else 3000 for Node, 8000 for FastAPI and Django, and 8080 for Go and Rust. Pass `--api-url` (and `--web-url`) when yours differ.

Then start the auth server (`docker compose -f seamless/docker-compose.yml up -d`), add the printed lines, and sign in. In development the one-time codes print in your backend's console. `seamless add --help` lists every option.

A Svelte app without SvelteKit needs a navigator for its own router, so it is reported rather than wired; see the [Svelte bindings](https://github.com/fells-code/seamless-auth-js/tree/main/packages/svelte#without-sveltekit).

## Running your project

### Option 1: Docker

If you choose Docker during setup:

```bash
docker compose up
```

This starts PostgreSQL, the auth server, the API server, and the web app, plus a
standalone admin console container under `--admin=image` or `--admin=source`.

All services are configured to communicate correctly inside the container network.
Ports are published on `127.0.0.1` only: the auth server returns OTP codes in the
response for local login, which would be an authentication bypass for anyone else
on the network.

---

### Option 2: Local development

If you choose to run locally:

#### 1. Start PostgreSQL

Make sure you have a local PostgreSQL instance running on port `5432`.

---

#### 2. Start the auth server

```bash
cd auth
npm install

npm run db:create
npm run migrate:up

npm run dev
```

The Docker path runs both of these for you at container start, so they are only
needed when the auth server runs on the host.

---

#### 3. Start the API

```bash
cd api
npm install
npm run dev
```

---

#### 4. Start the web app

```bash
cd web
npm install
npm run dev
```

---

## Checking and verifying

Two commands answer two different questions: is *this project* healthy, and does the
*whole auth surface* still behave.

### `seamless check`

Health-checks the project in the current directory, reading `seamless.config.json` to
decide what applies. A local project gets the Docker and Compose checks; a managed one
skips them and validates the remote instance instead. Every check runs, so one failure
never hides the rest.

```bash
seamless check           # always exits 0, whatever it reported
seamless check --strict  # exit 1 if any check failed, for a CI gate
```

The exit status is 0 without `--strict` because this output has been parsed by scripts
since before the flag existed.

### `seamless verify`

The cross-package conformance harness. It stands up the ecosystem with Docker Compose
(Postgres, the auth API, an Express adapter, a Fastify adapter, and the web starter),
runs a Playwright matrix over it, and prints a flow x layer pass/fail grid plus JUnit and
HTML reports. It ships with the package, so it needs no checkout of its own, but it does
need Docker and a sibling `seamless-auth-api` source tree to build the auth server from.

```bash
seamless verify                    # everything, against the published SDKs
seamless verify --api-only         # fast pass: the API layer alone
seamless verify --no-react         # skip the browser layer, keep the adapters
seamless verify --dev              # browser specs on dev servers too (Strict Mode)
seamless verify --local            # build @seamless-auth/* from source first
seamless verify --filter=passkey   # one flow (the = form only)
seamless verify --keep-up          # leave the stack running afterwards
seamless verify --adapter-url=http://localhost:8080  # one external adapter
```

`--local` is the pre-publish check: it builds and packs the local SDK source rather than
installing from npm, so an SDK regression surfaces before a release rather than after.
The browser layer runs once per web template in the registry, each scoped to the flows
its `template.json` declares. Full-stack templates (the Next.js starter) run too, built from
their own Dockerfile's `runtime` target and driven by specs written for their own screens.
Mobile templates are announced and skipped: the harness has no
simulator to drive, so a native app is checked by running it against a `--keep-up` stack.

Angular, Vue and Svelte run the same browser specs as React. `@seamless-auth/angular`,
`@seamless-auth/vue` and `@seamless-auth/svelte` keep the React screens' accessible names, so the
`angular`, `vue` and `svelte` Playwright projects point at the React specs and drive an app of that
framework instead: a web template whose `template.json` sets `verify.project` (or whose registry
`framework` is) `angular`, `vue` or `svelte`, or, until one exists, the reference app in
[verify/angular-app](verify/angular-app), [verify/vue-app](verify/vue-app) or
[verify/svelte-app](verify/svelte-app) (SvelteKit 3, as a single-page app).
`SEAMLESS_ANGULAR_DIR`, `SEAMLESS_VUE_DIR` and `SEAMLESS_SVELTE_DIR` point the run at another app.
With `--local`, the client and each binding are packed into that app's vendor directory and
installed over the published ones.

`--adapter-url` holds a server adapter this repository does not build (Go, Rust, Python)
to the same contract as the Express and Fastify adapters. It starts only Postgres and the
auth API and runs the adapter specs against a reference app you started at that URL. What
the reference app must serve, and how it reaches the API, is in
[verify/CONFORMANCE.md](verify/CONFORMANCE.md).

`--dev` runs every browser template a second time on its development server (`vite`,
`ng serve`, `vite dev` for SvelteKit, or `next dev`). Production React runs each effect once; Strict Mode in development runs it
twice, so an effect that is not idempotent (a single-use magic link verified twice, say)
passes the production pass and fails this one, the way it fails on a developer's first
`npm run dev`. The conformance workflow passes `--dev` on every pull request.

Sibling repositories are resolved next to this one and can be pointed elsewhere with
`SEAMLESS_API_DIR`, `SEAMLESS_SERVER_DIR`, `SEAMLESS_REACT_SDK_DIR`, and
`SEAMLESS_TEMPLATES_DIR` (`SEAMLESS_REACT_SDK_DIR` is the client SDK workspace, which also
holds the Angular package).

---

## Creating the first admin

`init` asks for your email and writes it to the auth server as `OWNER_EMAIL`. The auth server grants
the admin role at account creation to any signup matching that address, so registering in the
scaffolded web app is all it takes:

```bash
seamless init my-app
cd my-app
docker compose up
# register at http://localhost:5173 with the email you gave init, then:
seamless owner-code
```

The local stack sends no email, so when the page asks for a code, `seamless owner-code` prints one
for the owner. It waits for the auth server, defaults to the project's `OWNER_EMAIL`, and only talks
to a local auth server (`--url`, default `http://localhost:5312`). The code replaces any code sent
before, so run it after the page asks, and enter it within 5 minutes. It also works when the owner
signs in again later: for an address that has already registered, it prints a sign-in code.

The owner gets `admin:write` (or `admin` on an instance whose available roles list only that). Email
OTP registration creates the account before the address is verified, but an unverified account
cannot sign in, so only someone who receives the code at that address can use it.

**The grant is signup-time only.** Changing `OWNER_EMAIL` after an account already exists promotes
nobody. To hand ownership to a different address, set it in `auth/.env` before that
person registers.

## Authenticating against an instance

Beyond scaffolding, the CLI can log in to a Seamless Auth instance (self-hosted, a managed
tenant, or local dev) and call its authenticated and admin endpoints from the terminal. It talks
to the instance directly over Bearer and JSON, so no server or contract changes are required.

### Two kinds of account

The CLI signs in to two different things, and they are separate accounts even when they share an
email address:

| | Command | What it is | What it authorizes |
| --- | --- | --- | --- |
| Portal | `seamless login` | Your Seamless customer account on the managed control plane. There is one. | Listing managed applications and connecting a project to one (`init`) |
| Instance | `seamless profile login <name>` | An admin account inside a specific auth instance's own user pool. There are many. | `users`, `config`, `org`, `sessions` against that instance |

The portal session is stored beside the profile map in `config.json`, not inside it.

### Profiles

The CLI targets instances through named profiles stored at `~/.config/seamless/config.json`
(respecting `XDG_CONFIG_HOME`). Profiles hold no secrets; tokens live in the OS keychain (see
below). Pick the active profile per command with `--profile <name>` or the `SEAMLESS_PROFILE`
environment variable, otherwise the `default` profile is used.

```bash
# Add a profile (prompts if you omit the flags)
seamless profile add prod --instance-url https://auth.example.com
seamless profile add local --instance-url http://localhost:5312

seamless profile list          # active profile is marked with *
seamless profile use local     # switch the active profile
seamless profile remove local  # delete a profile (also clears its keychain tokens)
```

`instanceUrl` is normalized: the trailing slash is stripped and `https` is required for any host
that is not local. Local means `localhost` and any `.localhost` subdomain, the loopback ranges
(`127.0.0.0/8`, `::1`), the unspecified addresses a dev server binds to (`0.0.0.0`, `::`), the
private IPv4 ranges (`10/8`, `172.16/12`, `192.168/16`), link-local (`169.254/16`, `fe80::/10`),
IPv6 unique-local (`fc00::/7`), and mDNS `.local` names. The same rule gates `--local` OTP
delivery, so a dev instance reached at a container or LAN address works the same way `localhost`
does.

### Logging in

`seamless login` and `seamless profile login` on a profile with no OpenID Provider use email OTP:
you paste the code from your inbox, so nothing needs to be delivered to the CLI and no service token
is required.

```bash
# The portal, for managed work. Needs no profile.
seamless login                       # prompts for the identifier, then the code
seamless login you@example.com       # identifier as an argument

# An auth instance, for admin work against it.
seamless profile login prod          # defaults to the active profile
seamless profile login prod --identifier you@example.com
```

### Signing in through the OpenID Provider

On an instance running the OpenID Provider (auth server v0.23 and the provider edge), `seamless
profile login` signs in through your browser instead, which brings passkey sign-in to the CLI. An
instance that advertises its provider in `GET /system-config/public` needs nothing more, apart from
a question the first time if the provider is on another origin. For one that does not, tell the
profile where the provider is and which client to use. Either way they are saved after the first
successful sign-in. Flags win over what the profile saved, and that wins over
what the instance advertises:

```bash
seamless profile login prod            # the advertised provider, or what the profile saved
seamless profile login prod --device   # from a machine with no browser

seamless profile login prod \
  --oidc-issuer https://auth.example.com \
  --client-id <client id>
seamless profile login prod --email-code   # the email code, on purpose
```

- **In a browser,** the CLI listens on `127.0.0.1` on a random port for one redirect, for up to five
  minutes, and opens your system browser (`BROWSER` overrides which). The page asks "Continue to
  \<app\>?" and names your account, every time, because any program on your machine could have
  started the sign-in. Continue only if you did.
- **With `--device`,** the CLI prints a URL and a code. Open the URL on any device with a browser and
  enter the code. Nothing has to reach back to the machine you are on, so this works over SSH. The
  machine still needs a keychain to store the session in (see
  [Token storage](#token-storage-and-the-keychain)).
- **Either way,** the CLI exchanges the sign-in for a session of its own at `POST
  /sessions/exchange`, stores that session in the OS keychain, and keeps no token from the provider.
  `seamless logout` ends that session and leaves your browser signed in. When you sign out at the
  provider, or the session the browser holds ends, the CLI's session ends too, and its `refreshTtl`
  never outlasts it.
- **If an exchange fails, sign in again.** The CLI never retries one: the token works once, and
  presenting it a second time revokes the session the first one created. If you are told the token
  had already been used, your sign-in may have been intercepted, so check `seamless sessions`.
- **Check the issuer it names.** A sign-in prints the provider it uses. The first time an instance
  advertises a provider on another origin, the CLI asks before using it, and without a terminal it
  stops and asks for `--oidc-issuer` and `--client-id`. The sign-in pages are the provider's own, so
  they look right even when the instance you pointed the CLI at is not the one you meant.
- **An advertisement is read only over https or on this machine.** On plain http, such as a LAN
  address or a `.local` name, anyone on the network could write it, so pass `--oidc-issuer` and
  `--client-id` there.
- **With no provider anywhere,** on the profile or advertised, you get the email code, with or
  without `--device`. Once an issuer is known, one that cannot be read stops and says so, rather than
  quietly using the weaker sign-in, and an instance that stops advertising does not change a profile
  that saved one. Pass `--email-code` if you want it.
- **Every sign-in checks the keychain first,** before a browser opens or a code is sent, so you are
  never sent through an approval that could not end in a stored session. See
  [Token storage](#token-storage-and-the-keychain).

The client has to exist first. An admin registers a first-party public client with a loopback
redirect, even if you will only use `--device`, with the device grant on for `--device`:

```bash
seamless clients create "Seamless CLI" --public --first-party --auth-method none \
  --redirect-uri http://127.0.0.1/callback --device-flow --session-exchange

seamless clients update <id> --session-exchange      # on an existing client
seamless clients update <id> --no-session-exchange   # revokes the sessions it exchanged for
```

`seamless profile login` does not change which profile is active, so a one-off command against
another instance leaves your default alone.

`seamless login --profile <name>` still performs an instance login for one more minor version and
prints a pointer to `seamless profile login`.

The command honors the instance's advertised login methods, caps local retries so it does not trip
the OTP rate limiter, and refreshes the code automatically if the five minute window lapses.

### Identity and sessions

```bash
seamless whoami                 # sub, email, roles, and instance URL for your portal session
seamless whoami --profile prod  # the same for an instance session
seamless whoami --json          # the same fields as JSON, for scripting
seamless logout                 # end the portal session and clear local tokens
seamless logout --profile prod  # end an instance session instead
seamless logout --all           # revoke every session for the user, then clear local tokens

seamless sessions               # list active sessions (current one marked)
seamless sessions --json        # the same list as JSON
seamless sessions revoke <id>   # revoke one session (confirms if it is the current one)
seamless sessions revoke --all  # revoke every session (confirms, then clears local tokens)
```

`--json` on either prints machine-readable output and nothing else, so an empty session list
is `[]` rather than a message. `whoami --json` reports a missing `sub` or `email` as `null`
instead of the `(unknown)` the table shows.

### Configuration as code

Read and write the instance system configuration (requires an admin role). This turns the
dashboard's config panel into something you can version, diff, and apply in CI.

```bash
seamless config get                       # print the whole config
seamless config get access_token_ttl      # print a single key
seamless config get --json > config.json  # capture as JSON

# Values are parsed as JSON, falling back to a string, so every shape works:
seamless config set access_token_ttl 15m
seamless config set rate_limit 250
seamless config set passkey_login_fallback_enabled false
seamless config set login_methods '["email_otp","passkey"]'

seamless config roles                     # list the instance's roles

seamless config diff config.json          # show how a local file differs from the instance
seamless config apply config.json --dry-run   # preview the delta
seamless config apply config.json             # apply after a confirmation prompt
```

`apply` sends only the changed keys and ignores read-only or unknown keys, so a full config
captured with `config get --json` can be edited and applied directly. Token TTLs, origins, login
methods, and the WebAuthn RP id are all readable and writable.

From auth server v0.21, the OpenID Provider is configured the same way:

```bash
seamless config set oidc_issuer https://id.example.com   # the provider's public URL (null clears it)
seamless config set oidc_provider_enabled true           # refused until oidc_issuer is set
seamless config set allow_client_secrets true            # allow shared-secret clients
seamless config set third_party_clients_enabled true     # allow third-party clients
```

`allow_client_secrets` enables the weaker shared-secret client authentication; `seamless clients`
refuses shared-secret clients until it is on. Third-party clients need
`third_party_clients_enabled`. `config set` checks these values before sending: the three switches
take `true` or `false`, and `oidc_issuer` takes a URL or `null`.

### OAuth providers

`config oauth-providers` manages sign-in providers one at a time. Each takes a provider JSON
object, inline or with `--file`; client secrets stay on the instance, referenced by
`clientSecretEnv`.

```bash
seamless config oauth-providers list
seamless config oauth-providers add --file google.json
seamless config oauth-providers add --issuer https://idp.example.com --file acme.json
seamless config oauth-providers update google '{"enabled":false}'
seamless config oauth-providers refresh acme      # re-read the issuer's discovery document
seamless config oauth-providers remove google --force
```

From auth server v0.21, a provider with an `issuer` (an https URL) can leave out
`authorizationUrl`, `tokenUrl`, `userInfoUrl`, and `jwksUri`; the instance reads whichever are
missing from `<issuer>/.well-known/openid-configuration` when the provider is used and caches
them for an hour. Without an issuer the first three are required, and `add` refuses before
sending anything. `refresh` (alias `discover`) reads the document again now, drops the cached
signing keys, and prints the endpoints sign-in will use; nothing is stored.

### Hosted page branding

Branding for the hosted sign-in pages lives in the `hosted_ui` system config key (auth server
v0.21 and later). The instance replaces the whole object on every write, so `set` and `reset`
read the current branding, change only the fields you name, validate the result with the shared
`@seamless-auth/types` schema, and write it back.

```bash
seamless config hosted-ui get              # print the current branding (--json for JSON)
seamless config hosted-ui set --app-name Acme --logo https://cdn.example.com/acme.svg
seamless config hosted-ui set --primary '#0b5fff' --on-primary '#fff' --font-family 'Inter, system-ui, sans-serif'
seamless config hosted-ui reset colors.primary logoUrl   # remove single fields
seamless config hosted-ui reset --force                  # clear all branding

# The whole object, as config as code:
seamless config set hosted_ui '{"appName":"Acme","colors":{"primary":"#0b5fff"}}'
seamless config set hosted_ui null
```

Colors are `#rgb`, `#rrggbb`, or `#rrggbbaa`. The logo must be an https URL where the image is
already hosted: the instance does not store uploaded files, so a local path is refused with that
message. `branding` is an alias for `hosted-ui`.

### Admin: users and organizations

Manage users and organizations from the terminal (requires an admin role).

```bash
seamless users list --limit 50 --offset 0
seamless users delete <id>                 # confirms first
seamless users credentials <id>            # registered credentials for a user
seamless users prepare-device-replacement <id> --proofing in_person --evidence-ref CASE-42

seamless org list
seamless org create "Acme Inc" --slug acme
seamless org get <id>
seamless org update <id> --name "Acme" --slug acme

seamless org members list <orgId>
seamless org members add <orgId> --email person@example.com --roles member,billing
seamless org members update <orgId> <userId> --roles admin
seamless org members remove <orgId> <userId>
```

A non-admin user receives a clear permission error rather than a stack trace.

`prepare-device-replacement` clears a user's credentials so they can enroll a new device, which is
the step social engineering aims at, so the instance records how their identity was established.
`--proofing` is `in_person` or `remote_exception`, `--evidence-ref` is a ticket or case number for
the audit trail (never personal data), and `--approver` names who approved a remote exception.

### Admin: permissions and roles

Define what roles can do (requires an admin role and auth server v0.23 or later; an older instance
gets a message saying so). Permissions are a catalogue of exact names such as `invoices:read`.
Instance roles are the instance's `available_roles`; organization roles are shared by every
organization, with `owner`, `admin` and `member` built in.

```bash
seamless permissions create invoices:read --description "Read invoices"
seamless permissions list
seamless permissions delete invoices:read                 # confirms; refused while a role grants it

seamless roles create billing --permissions invoices:read  # an organization role
seamless roles set organization billing invoices:read invoices:write
seamless roles set instance support --none                # confirms before taking any away
seamless roles list --kind organization --json
seamless roles delete billing                             # confirms; refused while a member holds it
```

`roles set` replaces everything the role grants. A change reaches a holder on their next access
token.

### Admin: webhooks, login hooks, custom claims and audit sinks

These need an admin role and auth server v0.23 or later; an older instance gets a message saying
so. Webhook and login hook calls are signed with the Standard Webhooks scheme, and each signing
secret is printed once, when it is issued.

```bash
seamless webhooks create https://example.com/hooks/seamless --events user.created,user.deleted
seamless webhooks list
seamless webhooks test <id>                               # exits 1 when the endpoint refuses it
seamless webhooks deliveries --status dead --json         # pass nextCursor back as --cursor
seamless webhooks redeliver <deliveryId>
seamless webhooks rotate-secret <id>                      # the old secret signs for 24 more hours
seamless webhooks disable <id>

seamless hooks set post_login --url https://example.com/hooks/login --failure-mode open
seamless hooks set pre_token --disable                    # changes only what a flag names
seamless hooks invocations post_login --outcome denied

seamless claims set organization_role billing '{"tier":"gold"}'   # replaces the set; confirms removals
seamless claims list

seamless audit-sinks create datadog --kind otlp --endpoint https://otlp.example.com \
  --header DD-API-KEY=DD_AUDIT_SINK_SECRET
seamless audit-sinks test <id>
```

A login hook fails closed by default: while it is down, the sign-ins it runs on fail. Break-glass
sign-in and recovery never call a hook. Audit sink credentials are never stored: a sink names env
vars on the auth server that end in `_AUDIT_SINK_SECRET`.

### Admin: OpenID Provider clients and resources

Register the OIDC clients that sign users in through the OpenID Provider, and the APIs
(resources) they may get tokens for (requires an admin role). Managed applications in the portal
stay under `seamless apps`.

```bash
seamless clients create Docs --redirect-uri https://docs.example.com/callback \
  --jwks-uri https://docs.example.com/jwks.json             # confidential, private_key_jwt
seamless clients create Desk --public \
  --redirect-uri http://127.0.0.1/callback --redirect-uri com.example.desk:/callback
seamless clients list
seamless clients update <id> --grants authorization_code,refresh_token --disable
seamless clients rotate-secret <id>                       # confirms, prints the secret once
seamless clients keys <id> --jwks-file jwks.json
seamless clients resources <id> --set https://api.example.com=orders:read
seamless clients delete <id>                              # confirms first

seamless resources create https://api.example.com --name "Orders API" --scopes orders:read,orders:write
seamless resources list
seamless resources update <id> --scopes orders:read
seamless resources delete <id>                            # confirms first
```

Redirect URIs are checked before the instance is asked: exact `https`, loopback `http` on
`127.0.0.1` or `[::1]` (any port), or a private-use scheme in reverse domain form. `localhost` is
refused. Shared-secret clients (`--auth-method client_secret_basic` or `client_secret_post`) are
weaker than registered keys and need `allow_client_secrets` on the instance.

### Step-up for admin writes

From auth server v0.20, every admin write needs a fresh step-up on the session: `config set`,
`config apply`, `config oauth-providers add|update|refresh|remove`, `config hosted-ui set|reset`, `users delete`,
`users prepare-device-replacement`, the `org` and `org members` writes, the `clients` and
`resources` writes, the `permissions` and `roles` writes, the `webhooks`, `hooks`, `claims` and
`audit-sinks` writes (including `test` and `redeliver`), and `migrate`. When the
instance asks for one, the CLI prompts for the code from your authenticator app, verifies it on the
same session (`POST /totp/verify-mfa`), and retries the write once.

```text
This action needs a fresh step-up on your session.
◆  Enter the code from your authenticator app
```

- A wrong or already used code can be re-entered, up to three attempts.
- A locked account or a rate limit stops the command and says how long to wait.
- An account with no authenticator app enrolled cannot step up from the CLI. Enroll one from the
  admin dashboard or your app, or make the change from the dashboard.
- The step-up lasts five minutes. A long `migrate` run that outlasts it asks for a new code before
  the next batch, and one that cannot get one stops with a report of the batches already applied.

Without a terminal, set `SEAMLESS_TOTP_CODE` to a current code. It is used for the first step-up of
the run only: a code is single use, so a second one needs a terminal.

A session from a browser sign-in can also step up with a passkey. The CLI asks which you want, signs
in again in the browser, replaces its session with the new one, and ends the old one. An account with
no authenticator app goes straight to the passkey. If your browser had no session at that moment, the
instance counts that as a sign-in rather than a step-up, and the CLI says so: run the command again,
and the browser asks you to confirm with your passkey.

A session from `--device` has its own rules, because whoever approved the code in a browser may not
be whoever holds this terminal:

- It needs a step-up before reads too: everything under `users`, `config`, `clients`, `resources` and
  `migrate`, every `org` command, and any change to how the account
  signs in or recovers. `seamless whoami`, `seamless logout` and `seamless sessions`, including
  `sessions revoke`, need none.
- It steps up with the authenticator app only. No passkey is offered, since a terminal cannot run the
  ceremony.
- An account with no authenticator app cannot get one from here. Enroll one from a browser, then run
  `seamless profile login --device` again.
- A refresh clears the step-up, so it can ask again sooner than five minutes.

### Token storage and the keychain

The refresh token is the durable secret, so sessions are stored in the operating system keychain,
never in a plaintext file:

- macOS: Keychain
- Windows: Credential Manager
- Linux: Secret Service (libsecret, for example GNOME Keyring or KWallet)

Signing in needs one of these, and the CLI checks before it starts. On a headless machine, install
and unlock one, for example gnome-keyring in a D-Bus session, or sign in from a machine with a
keychain. Tokens never go in a file instead.

Tokens are keyed per profile (by name and instance URL) so multiple instances never collide, and
they are removed when you log out or remove the profile. Access tokens are refreshed transparently:
on a `401` the CLI refreshes via `/refresh`, stores what came back, and retries once. Concurrent
requests share a single refresh rather than racing, because the instance would read the second
use of the old token as reuse and revoke the session. A refresh that renews only the access token
keeps the existing refresh token instead of discarding the session. A rejected refresh token, or a
`401` that survives a refresh, clears the local session and prompts a fresh login.

### Headless and CI

When no OS keychain is available (for example a headless CI runner), the CLI does not fall back to
a plaintext file. Instead, set `SEAMLESS_REFRESH_TOKEN` to a valid refresh token and the CLI will
use it to obtain an access token for the run:

```bash
export SEAMLESS_PROFILE=prod
export SEAMLESS_REFRESH_TOKEN=<refresh-token>
seamless whoami
```

`/refresh` rotates the refresh token on every call, and the instance treats a second use of a
spent one as theft: it revokes the whole session chain. So a token that has already been
refreshed once must not be sent again on a later run. The CLI keeps a rotated token in memory
for the process and deliberately does not write it to the keychain, since `SEAMLESS_REFRESH_TOKEN`
is read fresh on every run and would shadow it anyway.

Issue a fresh refresh token per job rather than reusing one across builds. If a stale one is sent,
the CLI says so and names the command that issues a new one.

No command will render a prompt when stdin is not a terminal. Each one stops instead, naming the
flag that answers the question, so a CI step fails immediately rather than hanging until its job
times out.

The commands that ask before destroying something take `--force` (with `--yes` and `-y` accepted as
aliases), which is both how you skip the confirmation and how you run them unattended:

```bash
seamless users delete <id> --force
seamless sessions revoke --all --force
seamless org members remove <orgId> <userId> --force
seamless config apply config.json --force
seamless config oauth-providers remove google --force
```

`--force` never overrides `--dry-run`: `config apply --dry-run --force` still changes nothing.

The prompts that gather input rather than confirm an action are answered by the flags those
commands already take, for example `seamless login --identifier you@example.com` and
`seamless profile add prod --instance-url https://auth.example.com`. The one-time code at login is
the exception: it only exists after the code is sent, so that step genuinely needs a terminal.
The step-up code for an admin write is answered by `SEAMLESS_TOTP_CODE` (see
[Step-up for admin writes](#step-up-for-admin-writes)).

---

## Migrating users from another system

Start with `seamless migrate assess`, which reads the source alone (no instance, no login) and
writes a Markdown readiness report: users found, how many would import and why the rest would not,
contact coverage for the passkey enrollment campaign, where groups and attributes land, source
features Seamless Auth does not cover, and a cost calculator link. It takes any source below and its
arguments, plus `--report <path>` and `--json`, and the report holds counts and names of fields,
roles and organizations, never a user's email, phone or id.

```bash
seamless migrate assess auth0 auth0-users.json   # writes auth0-users.migrate-assess.md
```

`seamless migrate csv` imports users from a CSV export (an HR system, a directory export, a
spreadsheet) into the instance you are signed in to with `seamless profile login`. It needs an admin
role and an auth server with `POST /admin/users/import`.

```bash
seamless migrate csv users.csv            # dry run: nothing is written
seamless migrate csv users.csv --apply    # import
```

It is a dry run unless you pass `--apply`, and it always writes a report next to the input
(`users.migrate-plan.csv` and `.json`, or `users.migrate-result.*` after `--apply`) with one line per
row: created, updated, unchanged, rejected (with the server's reason) or invalid. Exits 1 when any
row is rejected or invalid.

Columns are found by header: `email` (required), `externalId` (or `id`, `employee id`), `phone`,
`roles`, and `organizations` (or `department`). Cells holding several values are split on `;`.
Organizations are slugs or ids and must already exist. When the headers are different, keep a
mapping file beside the export so the import can be re-run the same way:

```json
{
  "source": "hr-export",
  "columns": { "email": "Work Email", "externalId": "Employee ID", "organizations": "Dept" },
  "separator": "|",
  "roles": ["staff"],
  "organizationRoles": ["member"]
}
```

```bash
seamless migrate csv export.csv --map hr-mapping.json --apply
```

Re-running is safe. People are matched on `source` plus their external id, then on email, so a
second run reports them `unchanged`. Imports carry no passwords: each user signs in for the first
time by registering with the imported email, which proves they control it. Roles and memberships are
only ever added, an existing account's email is never changed, and admin roles are refused (grant
admin to individuals afterwards).

### From Microsoft Entra ID

`seamless migrate entra-id` reads users straight from Entra ID through Microsoft Graph, so the
directory's object id becomes each user's `externalId` and re-runs stay safe without a hand-edited
export in the middle. It has the same dry run, batches and report as `migrate csv`.

It signs in as an app registration with app-only permissions: `User.Read.All`, plus
`GroupMember.Read.All` for `--group` and `--groups`, with admin consent granted. The tenant id,
client id and secret come from the environment, never flags:

```bash
export ENTRA_TENANT_ID=<directory id> ENTRA_CLIENT_ID=<application id>
export ENTRA_CLIENT_SECRET=<secret>                           # better: load it from a secret store
seamless migrate entra-id                                     # dry run of the whole directory
seamless migrate entra-id --group <group id> --apply          # import one department first
seamless migrate entra-id --groups entra-groups.json --apply  # map groups to organizations and roles
```

Email is `mail` and phone is `mobilePhone`. A user with no `mail` is reported invalid unless you pass
`--allow-upn`, because a `userPrincipalName` is not always a mailbox and the imported address is how
the user first signs in. Disabled accounts and guests are skipped and listed in the report (guests
are imported with `--include-guests`). A group mapping names groups by object id:

```json
{
  "groups": [
    { "id": "<group id>", "organization": "engineering", "organizationRoles": ["member"] },
    { "id": "<group id>", "roles": ["staff"] }
  ]
}
```

### From Auth0 or Amazon Cognito

`seamless migrate auth0` and `seamless migrate cognito` read the vendor's export file as the vendor
produces it, so there is no conversion step. They share the dry run, batches and report of
`migrate csv`, and need no Auth0 or AWS credentials.

```bash
seamless migrate auth0 auth0-users.json                       # the export job's NDJSON (or .gz)
seamless migrate auth0 auth0-users.json --map auth0-map.json  # roles and orgs from app_metadata
seamless migrate cognito cognito-users.json --groups cognito-groups.json
seamless migrate cognito cognito-export/users-*.json          # one file per exported chunk
```

- **Auth0:** `user_id` is the `externalId`, then `email` and `phone_number`. Metadata is imported only
  through `--map`, whose columns name `app_metadata` or `user_metadata` paths, for example
  `{ "columns": { "roles": "app_metadata.roles", "organizations": "app_metadata.org" } }`.
- **Cognito:** the `sub` attribute is the `externalId`, then `email` and `phone_number`. `--groups`
  takes a map of username to group names and turns groups into roles. `--map` can read roles or
  organizations from an attribute, for example `{ "columns": { "organizations": "custom:tenant" } }`.
  Any `list-users` output shape is accepted: one response, the `Users` array, an array of responses,
  or responses concatenated.

Blocked or disabled users, users whose email the source marks unverified (`--allow-unverified`
imports them), and Cognito users who never confirmed their sign-up (`--include-unconfirmed`) are
skipped and listed in the report. A user with no email is reported invalid. The source defaults to
`auth0` or `cognito`, which is the `externalIdSource` the cutover provider links on.

## What is configured for you

Seamless CLI handles the parts that are usually difficult to get right:

- Shared API service tokens
- JWT signing configuration
- JWKS key generation for production mode
- Cross-service environment variables
- CORS and cookie-based session handling

Everything is aligned across services so the system works immediately after setup.

---

## Included projects

Seamless CLI scaffolds from, and conformance-tests against, these repositories:

| Repository | What it provides | How the CLI uses it |
| --- | --- | --- |
| [seamless-auth-api](https://github.com/fells-code/seamless-auth-api) | The auth server | Run as a pinned image (`--auth=docker`) or cloned into `auth/` at a pinned commit (`--auth=local`) |
| [seamless-templates](https://github.com/fells-code/seamless-templates) | The web, API, mobile, and full-stack starters | Scaffolded from its registry at a pinned ref |
| [seamless-auth-server](https://github.com/fells-code/seamless-auth-server) | `@seamless-auth/core`, `/express`, `/fastify` | The adapters the scaffolded `api/` runs on |
| [seamless-auth-js](https://github.com/fells-code/seamless-auth-js) | `@seamless-auth/client`, `/react`, `/react-native` | The client SDKs the scaffolded `web/` and `mobile/` run on |

The starters live in the templates monorepo and are listed in its registry, so the set of
frameworks the CLI offers grows there. Each project can be used independently, but the CLI connects
them into a working system, and `seamless verify` checks that connection holds across all four.

---

## Documentation

Full documentation is available at:

[https://docs.seamlessauth.com](https://docs.seamlessauth.com)

---

## Philosophy

Seamless Auth is built around a few principles:

- Passwordless authentication only (passkeys, magic links, email and phone OTP)
- Optional OIDC sign-in, configured explicitly and self-hosted like everything else
- Self-hosted by default
- Production-shaped local development
- Explicit configuration over hidden behavior

Seamless CLI exists to make this setup fast and repeatable.

---

## Requirements

- Node.js 22 or newer (the package `engines` requires `>=22`; `.nvmrc` pins 24 for development)
- npm or pnpm
- Docker (optional)

---

## Testing local CLI changes

From the repository root, build the CLI and link the local package:

```bash
npm install
npm run build
npm link
```

Then run the linked command:

```bash
seamless --version
seamless --help
```

When you are done testing, remove the global link:

```bash
npm unlink -g seamless-cli
```

To smoke test the package artifact before publishing:

```bash
npm run build
TARBALL=$(npm pack --pack-destination /tmp)
TEST_DIR=$(mktemp -d)

cd "$TEST_DIR"
npm install "/tmp/$TARBALL"
npm exec -- seamless --version
npm exec -- seamless --help
```

If npm cache permissions block local testing, use a writable temporary cache:

```bash
npm --cache /tmp/npm-cache exec -- seamless --version
```

---

## License

Apache-2.0 © 2026 Fells Code LLC

This license ensures:

- transparency of security-critical code
- freedom to self-host and modify
- sustainability of the managed service offering

See `LICENSE` for details.

Project governance, including the
[Seamless Auth License Pledge](https://github.com/fells-code/.github/blob/main/GOVERNANCE.md#the-seamless-auth-license-pledge),
is in the fells-code [GOVERNANCE.md](https://github.com/fells-code/.github/blob/main/GOVERNANCE.md).
