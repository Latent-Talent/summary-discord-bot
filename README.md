# Winn Bot — Discord intelligence

Subject-focused daily extraction using Discord REST, Groq, Cloudflare Workers/Workflows and D1. Optional Vectorize adapter and FTS5 index are included; semantic indexing is not wired into the daily job yet.

## Interactive setup wizard

[Open the setup wizard](https://latent-talent.github.io/summary-discord-bot/) after GitHub Pages is enabled. In repository Settings → Pages, choose Deploy from a branch, main, /docs, then Save. The wizard is static, generates SQL and commands locally, and never asks for API credentials. Only self-reported completion checkmarks are persisted in the browser. The guide auto-publishes with changes to main. Optionally exclude `docs/*` in Cloudflare Workers build watch paths.

For local preview: `python3 -m http.server 8080 --directory docs` and open http://localhost:8080. Run generator tests with `node --test tests/wizard.test.mjs`.

## Management dashboard

[Open dashboard](https://latent-talent.github.io/summary-discord-bot/dashboard.html) (after Pages publishing). Use it to resume setup, find service settings, generate configuration through the wizard and view authenticated read-only runtime status. No GitHub Actions secrets are required. Discord and Groq credentials remain native Cloudflare secrets.

Optional live status: after Worker deployment, generate a unique lowercase 64-character hexadecimal token with `openssl rand -hex 32`. Add it to the Worker runtime secrets as DASHBOARD_TOKEN. The workers.dev route is enabled by default for the read-only dashboard; the endpoint fails closed without the token. Preview URLs remain disabled. In Cloudflare copy the exact winn-bot workers.dev URL, then enter that URL and DASHBOARD_TOKEN on the dashboard. The dashboard token is not the Discord or Groq key, is never stored in browser storage, and can be rotated in Cloudflare. The status endpoint only returns service presence, approval state, aggregate database counts and ten recent run states, not private message content or credential values. Status refreshes are manual. Secret presence is not a connection test. The dashboard does not write to Cloudflare, and commands/settings links guide all privileged operations. Do not enable the status endpoint if you do not need it (set workers_dev=false or remove DASHBOARD_TOKEN).

## One-time setup and automatic deployment

1. Create a Discord application at https://discord.com/developers/applications. On Bot enable Message Content Intent and generate a bot token. On Installation enable Guild Install, bot scope, View Channels, Read Message History and Send Messages (only where needed); invite it to an authorized server. Enable Discord Developer Mode and copy server ID, source channel IDs and output channel ID. Do not grant Administrator. Keep the output accessible only to people authorized to see all sources.
2. Create a Groq free-tier API key at https://console.groq.com/keys. Confirm provider terms, no training on Discord API data, applicable written service-provider restrictions and retention settings before processing. Inform members and establish deletion procedures. Do not enable paid inference.
3. Create a Cloudflare Workers Free account at https://dash.cloudflare.com/. In a local terminal with Node.js 22.13+:

```sh
git clone https://github.com/Latent-Talent/summary-discord-bot.git
cd summary-discord-bot
npm install
npm test
npm run check
npx wrangler login
npx wrangler d1 create winn-bot
```

4. Copy the returned database UUID into wrangler.toml in place of REPLACE_WITH_D1_DATABASE_ID. Run:

```sh
npx wrangler d1 migrations apply winn-bot --local
npx wrangler d1 migrations apply winn-bot --remote
git add wrangler.toml
git commit -m "Configure D1 binding"
git push origin main
```

The D1 UUID is not an API credential. Do not commit tokens, real topic SQL or private channel data. Apply future database migrations before deploying dependent code.

5. After the D1 setup is complete, in Cloudflare Workers & Pages select Create application > import/connect Git repository (Workers, not Pages), then GitHub. Authorize the [Cloudflare Workers and Pages GitHub app](https://github.com/apps/cloudflare-workers-and-pages) when prompted. Choose Latent-Talent, Only select repositories, summary-discord-bot, and Install/Install & Authorize. If already installed, reuse it and ensure this repo is included in its access. If the account is missing, choose Add GitHub account; if the repository is missing, check [GitHub installed apps](https://github.com/settings/installations) and configure its repository access. Return to Cloudflare and select Latent-Talent/summary-discord-bot and production branch main. For an existing Worker, use Settings > Builds > Connect. No Cloudflare Pages project or GitHub Actions secrets are required. Worker name must be winn-bot; root directory is repository root. Set Node version to 22 (build variable NODE_VERSION=22 if necessary), build command `npm run check && npm test`, deploy command `npm run deploy`. Disable non-production branch previews for now. Cloudflare installs dependencies before the build. Connect using the native Workers Builds integration, not a scheduled GitHub Actions job. The initial deployment should be inert without secrets or an enabled topic. Every subsequent push to main triggers checks and deployment. See https://developers.cloudflare.com/workers/ci-cd/builds/configuration/.
6. Under the deployed Worker's Settings > Variables and Secrets add runtime secrets DISCORD_TOKEN and GROQ_API_KEY (not build-time variables). Leave PROCESSING_APPROVED unset. Alternatively run `npx wrangler secret put DISCORD_TOKEN` and `npx wrangler secret put GROQ_API_KEY`. Never paste tokens into GitHub or chat.
7. Copy topic.example.sql to topic.sql locally; replace every placeholder ID, name and subject. Keep enabled=0 initially. Run:

```sh
npx wrangler d1 execute winn-bot --remote --file=topic.sql
```

8. After checking authorization, privacy and provider terms, set the runtime secret PROCESSING_APPROVED to the literal true (CLI: `npx wrangler secret put PROCESSING_APPROVED`). Enable the one test topic:

```sh
npx wrangler d1 execute winn-bot --remote --command="UPDATE topics SET enabled=1 WHERE id='example';"
```

Default cron is 00:15 UTC every day and processes the previous UTC calendar day. Change the cron in wrangler.toml and push to main to redeploy. Check Workers logs, Workflows > winn-daily instances, and D1:

```sh
npx wrangler d1 execute winn-bot --remote --command="SELECT id,status,window_start,discord_message_id FROM runs ORDER BY window_start DESC LIMIT 10;"
```

To pause, set PROCESSING_APPROVED to false and disable topics; cancel in-flight workflow instances if necessary. Runtime secrets persist across normal code deployments.

## Optional semantic memory

After verifying free-tier availability, create an index with `npx wrangler vectorize create winn-knowledge --dimensions=384 --metric=cosine`. The adapter uses Workers AI @cf/baai/bge-small-en-v1.5. D1 remains authoritative. Do not add bindings or activate indexing until reconciliation, deletion and quota handling are implemented. Similarity is candidate evidence only.

## Development status / limitations

This is the v0.1 foundation, not a production-ready service. Local core tests were run in the earlier source package; full Cloudflare type checking and live deployment need verification. One enabled topic, UTC schedule, roughly 600 raw messages per run (30 pages of up to 20 messages, potentially fewer). An over-limit run fails rather than publishes a partial digest. Bot/webhook and attachment-only messages are ignored. Output is one deterministic 2,000-character digest; excess findings remain in D1. No automatic thread discovery, slash commands, incremental mode, cross-batch synthesis, semantic deduplication, global quota accounting, retention/deletion automation or search UI yet. Failed or ambiguous publishing runs require operator reconciliation. No raw chat archive is retained in D1. External services may retain input under their terms. Verify provider commitments and restrict output permissions before activation. Keep all services on free plans; the prototype does not guarantee quota compliance on shared accounts.

## Development

Node.js 22.13+; npm install, npm test, npm run check. Use npm run check:core for non-Cloudflare modules. The runtime exposes only an optional token-authenticated read-only status endpoint; it has no HTTP write/admin endpoints. Next: durable checkpoints, quota metering, synthesis and vector indexing outbox.
