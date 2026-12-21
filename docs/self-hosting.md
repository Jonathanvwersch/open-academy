# Self-hosting

Open Academy runs as one Node server with a Postgres database. Google identifies each learner. Open Academy stores their lessons, review schedule and settings in Postgres.

Settings for both options:

| Variable | Required | What it does |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection string. |
| `GOOGLE_CLIENT_ID` | learner accounts | The public OAuth Web client ID registered for this site. |
| `ACADEMY_DEMO` | no | Set to `1` to enable public demo mode. |
| `ACADEMY_DEMO_TTL_HOURS` | no | Demo learner lifetime in hours (positive integer, default 24). |
| `OPENAI_API_KEY` | no | Turns on the tutor. Without it, everything else works. |
| `OPENAI_APPS_CHALLENGE` | no | Optional OpenAI domain verification token served at `/.well-known/openai-apps-challenge`. Scope to the target production host; changes take effect on restart or redeploy. |
| `OPENAI_MODEL` | no | The tutor's model. |
| `TUTOR_DAILY_CALL_CAP` | no | Maximum tutor calls per day (default 200). |
| `CONTENT_DIR` | no | The course pack to load. Defaults to the demo pack in `content/`. |
| `STATS_TOKEN` | no | Bearer token for `GET /api/admin/stats`. Leave it unset to disable that endpoint. |

Migrations run automatically, so there's no separate database step.

## Vercel and Neon

1. Click **Deploy with Vercel** in the README. Vercel copies the repository to your GitHub account and creates a project.
2. When it asks for `DATABASE_URL`, create a database at [neon.tech](https://neon.tech) and paste its connection string. Alternatively, add Neon from the project's **Storage** tab, which sets `DATABASE_URL` for you.
3. Set `GOOGLE_CLIENT_ID`. Set `OPENAI_API_KEY` if you want the tutor. Set `STATS_TOKEN` in the production environment to enable `GET /api/admin/stats`.
4. Deploy. The build runs the migrations, so the database has to be reachable at build time. If Neon gives you a direct (unpooled) connection string as well, set it as `DATABASE_URL_UNPOOLED`, and migrations will use it.

For a split-domain build, set `VITE_SITE_ORIGIN=https://openacademy.dev` and `VITE_APP_ORIGIN=https://app.openacademy.dev`.

Set `VITE_DEMO_ORIGIN` on the public site's build to point `/demo` at a separate guest deployment. By default, the Open Academy site links to `https://app.openacademy.dev/demo`. Opening `/demo` starts or resumes a guest account and opens Learn. Selecting Start learning begins a study session.

To use your own course pack, commit the pack folder to your copy of the repository and set `CONTENT_DIR` to its path, for example `packs/organic-chemistry`. The pack is bundled at build time, so push to redeploy after editing it.

## Google sign-in

1. Choose the Open Academy project in Google Cloud and enter the app name and support email. Choose **External** for a public course. [Google Auth Platform](https://console.cloud.google.com/auth/overview)
2. Open [Clients](https://console.cloud.google.com/auth/clients), create an OAuth client, and choose **Web application**.
3. Under **Authorized JavaScript origins**, add the exact origin that serves the learner’s sign-in screen. For local development, register `http://localhost` and the origin including its port, typically `http://localhost:5173`. The local course preview uses `http://localhost:5189` and `http://127.0.0.1:5189`. Add the HTTPS learner origin before launch. [Google’s setup guide](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)
4. Set the API’s `GOOGLE_CLIENT_ID` to that client’s public ID and restart the API. The Google button uses a popup. It only needs the Web client ID.

Use the same learner host and database for guest study and returning accounts. Point `VITE_DEMO_ORIGIN` at that host on the public site. Signing in for the first time upgrades the guest profile in place, so lessons, XP and review dates survive the guest expiry. If a guest tries to save into a Google account that already has a profile, Open Academy asks which profile to continue using.

Previous single-password installs keep their learner data in the database. Old password sessions cannot open a Google learner account. The app creates separate profiles for Google users and never hands an existing personal profile to the first visitor. A localhost development server without a Google client can still use its local development learner.

## Public demo

Set `ACADEMY_DEMO=1` for guest access. Each browser gets its own learner through an HTTP-only cookie. Guests can study without signing in. With `GOOGLE_CLIENT_ID` configured, guests see **Save my progress** after completing their first lesson. The default guest lifetime is 24 hours. The API removes expired guest records when new learners arrive. Saved accounts keep their progress across devices.

The tutor is disabled in demo mode. Guest creation, sign-in challenges, and MCP registration have shared database quotas. Keep ingress rate limits for public deployments.

### Connect your own AI

Set `ACADEMY_DEMO=1` on the learner host. For a public deployment, set `ACADEMY_MCP_ORIGIN` to its exact HTTPS origin, with no trailing slash. Serve `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/api/mcp/study`, `/api/mcp` and `/api/mcp/study` from that origin, including the trailing-slash forms `/api/mcp/` and `/api/mcp/study/`. Run the database migrations. Localhost and 127.0.0.1 can use HTTP. Use the same hostname throughout so the browser links the right learner.

On the public site, open **Study in AI Chat** and choose your app for the study connection instructions. In the learner app, **Settings → Use your own AI** shows the public reading connection and offers a link to the signed-in study setup. Both use Streamable HTTP.

| In your AI app | Server path | Access |
| --- | --- | --- |
| Study and save progress | `/api/mcp/study` | OAuth. Allow dynamic client registration and approve the connection in your Academy browser. A new browser starts its own guest learner. |
| Read public lessons | `/api/mcp` | No authentication. Search the catalog and read published lessons. |

For study, ask “Start my next Open Academy activity. Show one question at a time and wait for my answer.” Academy saves work to the same profile as the browser. After an exercise, the AI can show feedback and fetch the next activity. Quizzes with a clock start on the learner’s confirmation. Each answer is timed when Academy receives it. Reconnecting or changing a time allowance preserves a running quiz’s deadline. Local project verifiers run on the learner’s computer.

Tokens stay in the MCP client. A connected guest can return for reviews while its grant remains valid. After saving a guest learner to a Google account, reconnect from the signed-in browser to approve study access to the saved profile. The one-time security migration also requires existing connections on signed-in accounts to reconnect. Disconnect a client in **Settings → Use your own AI**. A desktop client can reach localhost. Cloud-hosted clients need a publicly reachable HTTPS endpoint. Academy makes no paid model calls on these paths.

The public endpoint and each authorized study connection allow 180 requests per minute per running instance. Client registration allows 30 requests per IP per hour. Configure edge quotas for read and study traffic across replicas. Vercel supplies the client IP. A self-hosted server uses the socket peer unless `ACADEMY_TRUSTED_PROXY` matches it. If configured, the proxy must replace `X-Forwarded-For` with exactly one client IP.

The paper reader’s **Copy AI prompt** button prepares the current PDF page or selection for a connected AI chat. The study connector’s `read_paper_page` tool reads the PDF text for that page.

The [reviewer guide](mcp-review.md) describes the wire contract and submission checks. [MCP authorization specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization)

## Docker Compose

This works on any machine with Docker: a VPS, a home server, or your laptop.

```sh
git clone https://github.com/Jonathanvwersch/open-academy.git
cd open-academy
docker compose -f deploy/docker-compose.yml up -d --build
```

Set `GOOGLE_CLIENT_ID` in the environment that starts Compose. Inject `OPENAI_API_KEY` through your secret manager if you want the tutor.

Open http://localhost:3000 and choose **Sign in with Google**. The database is kept in the `academy-postgres-data` volume, so it survives restarts and rebuilds.

To use your own course pack, uncomment the `volumes` and `CONTENT_DIR` lines in `deploy/docker-compose.yml` and point the volume at your pack folder:

```yaml
    environment:
      CONTENT_DIR: /pack
    volumes:
      - ../my-pack:/pack:ro
```

The pack is read when the server starts, so restart the app after editing it: `docker compose -f deploy/docker-compose.yml restart app`.

Compose binds the host port to loopback by default. If your reverse proxy needs a different bind address, set `ACADEMY_BIND_ADDRESS` to that address and restrict access to the proxy. Put the app behind a reverse proxy with HTTPS (Caddy, nginx, or a Cloudflare tunnel) before you expose it to the internet. Without HTTPS, your sign-in requests and session cookie travel unencrypted.

## Switching packs

Progress is stored by topic ID. If you point one database at a different pack, topics that the new pack doesn't have are hidden and kept, so switching back restores them. Two packs that use the same topic ID would share progress for it, so give each pack its own database unless their IDs are distinct.

## Backups

Everything a learner has done is in Postgres. With Compose:

```sh
docker compose -f deploy/docker-compose.yml exec db pg_dump -U academy academy > academy-backup.sql
```

On Neon, use its point-in-time restore or run `pg_dump` against `DATABASE_URL`.
