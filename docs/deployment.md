# Sokos VPS and deployment

Document created: 2026-11-20 (Asia/Shanghai).
Infrastructure and production state below were verified on 2026-11-19. Creating this
file did not recheck or change the server. Recheck live state before every operation.

## Confirmed infrastructure

| Item | Value |
| --- | --- |
| Public website | https://sokos-machine.com |
| CMS | https://sokos-machine.com/admin |
| GitHub repository | https://github.com/AsaHoo8888/sokos-machine.com-202608 |
| Deployment branch | `main` |
| VPS address | `179.197.84.125` |
| SSH user / port | `root` / `22` |
| Local SSH alias | `hostinger-vps` |
| Local SSH identity path | `/Users/asa/.ssh/hostinger_codex` |
| Deployment platform | Coolify on Docker |
| Coolify application ID | `1` |
| Coolify application UUID | `dv1hfz5zs6ptgojvc8ho1z0e` |
| VPS deployment configuration directory | `/data/coolify/applications/dv1hfz5zs6ptgojvc8ho1z0e` |
| Application project directory inside container | `/app` |
| Build pack | Railpack |
| Database | PostgreSQL, `sokos_machine_db` |
| Database connection configuration | Application environment variable `DATABASE_URI` |
| Last verified PostgreSQL container | `li2uyjldfwe7ilgxuxcprj8h` |
| Database backup directory | `/data/backups/sokos-machine` |

The SSH alias and identity path are specific to Asa's Mac. Other machines need their
own authorized SSH configuration. Database credentials come from the production
runtime environment; do not copy the local `.env.local` connection into production.
The VPS configuration directory is not a source checkout: application commands run
inside the current application container at `/app`.

## Deployment behavior

GitHub changes on `main` triggered automatic Coolify builds and container replacement
in the verified deployments. Verify the resulting deployment status; a successful Git
push alone does not prove a successful deployment. Application container names include
a deployment timestamp and change with each deployment.

Last verified production versions: Node `v22.23.4`, Next.js `15.4.11`, React `19.1.0`,
Payload CMS `3.92.0`. Consult `package.json` and the current container for current versions.

## Connect and identify the target

From the configured Mac:

```bash
ssh hostinger-vps
```

On the VPS, find the running application container:

```bash
docker ps \
  --filter name=dv1hfz5zs6ptgojvc8ho1z0e \
  --format '{{.Names}} {{.Status}}'
```

If multiple containers appear, confirm the active deployment in Coolify before choosing
one. Set the verified names for this shell session; replace the placeholder values:

```bash
app_container='<verified-current-application-container>'
db_container='<verified-current-postgresql-container>'
```

Before mutations, confirm the deployed revision, that `DATABASE_URI` targets
`sokos_machine_db`, and the pending migrations. Never print the full connection string.

```bash
docker exec -e NODE_ENV=production -w /app "$app_container" \
  npm run payload -- migrate:status
```

## Back up before migration

Run on the VPS after verifying the database container. Keep the backup on the VPS:

```bash
(
  set -eu
  umask 077
  mkdir -p /data/backups/sokos-machine
  backup="/data/backups/sokos-machine/pre-migration-$(date -u +%Y%m%dT%H%M%SZ).dump"
  docker exec "$db_container" sh -c \
    'pg_dump -U "$POSTGRES_USER" -d sokos_machine_db -Fc' > "$backup"
  test -s "$backup"
  docker exec -i "$db_container" pg_restore --list < "$backup" > "$backup.list"
  chmod 600 "$backup" "$backup.list"
  ls -lh "$backup"
  sha256sum "$backup"
)
```

Listing the archive verifies that its table of contents can be read; it is not a
restore rehearsal. Stop if backup creation or validation fails.

## Migrate and import products

The deployed source must contain the intended migration and import script. Run each
command only after the preceding step succeeds:

```bash
docker exec -e NODE_ENV=production -w /app "$app_container" \
  npm run payload -- migrate

docker exec -e NODE_ENV=production -w /app "$app_container" \
  npm run sync:products
```

Product imports use a database transaction, match existing records by `slug`, and skip
existing products. They do not overwrite CMS edits or delete records. The original
catalog has 38 products across 9 categories; later CMS additions may change live totals.

Production uses `payload --disable-transpile`. Migration types must be imported with
`import type`; mixing type-only names into runtime imports caused a verified migration
startup failure and was corrected.

Afterward, confirm migration status, import counts, the public products API at
`https://sokos-machine.com/api/products?limit=100&depth=0`, and product/category pages.
Do not create, edit, or unpublish production products solely for a verification test.

## Last verified production record — 2026-11-19

- Commit `dda3075d87c094f51c17c554c40084c2dd7114b5`: automatic deployment finished.
- Migration `20261119_014515_products`: applied; repeat migration found nothing pending.
- Import: 38 created initially; repeat import created 0 and skipped 38.
- Data: 9 categories, 38 published products, fields matched the original import source.
- Public API: HTTP 200 with 38 products; 55 related URLs returned HTTP 200.
- Pre-migration backup: `/data/backups/sokos-machine/pre-products-20261119T022608Z.dump`.
- Backup SHA-256: `981ebf57c67f750a0bc2b8e96ec2fed96c5bb34b246fe8bf8a5f835154f2c17e`.
- Backup archive listing was readable; restoration was not rehearsed.
- Authenticated CMS form editing was not tested in that verification.

## GitHub access on the configured Mac

The tested SSH GitHub deploy key could read but could not push to this repository;
GitHub CLI authentication was also invalid when last checked. The connected GitHub
plugin successfully wrote commits. Verify current authorization instead of assuming
that either failure or success remains unchanged. No GitHub credentials are stored here.

## Local preview verification — 2026-11-20

The local Docker context is `colima`. Start the existing environment with
`colima start` before `npm run dev`. The existing `sokos-machine-postgres`
container resumed automatically and passed its health check. With Docker stopped,
product pages returned HTTP 500 because PostgreSQL at `127.0.0.1:5432` was unavailable.
After restart, `/products/filling-machine` rendered successfully; browser verification
confirmed six products on pages 1 and 2 and working pagination. No database migration,
product import, or production change was performed during this recovery.

## Local preview via server database — 2026-11-20

This supersedes the earlier local PostgreSQL preview setup. Local `.env.local`
now targets `127.0.0.1:15432` for `sokos_machine_db`, preserving the configured
server credentials. Do not commit the environment file.

The SSH alias `hostinger-vps` was verified. The current PostgreSQL container
`li2uyjldfwe7ilgxuxcprj8h` was accepting connections; its existing proxy exposes
PostgreSQL on server port 5432. The tunnel listens only on local loopback:

```bash
ssh -fNT -o BatchMode=yes -o ConnectTimeout=10 \
  -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 \
  -o ServerAliveCountMax=3 \
  -L 127.0.0.1:15432:127.0.0.1:5432 hostinger-vps
```

The initial manual tunnel was replaced by the login service documented below.
Do not start a second manual tunnel while the service owns port 15432.
Local Colima/PostgreSQL is no longer required for this connection.

Verification: a PostgreSQL session with `default_transaction_read_only=on`
connected successfully, identified `sokos_machine_db` at server address
`172.16.1.8`, and counted 38 products, all published. The local category page
returned HTTP 200 with six product cards and category navigation.

Payload schema push is explicitly disabled in `src/payload.config.ts` so the
local development process does not automatically change the shared server schema.
Explicit migrations still require the production backup procedure above.
The application connection retains its existing privileges: CMS edits, submissions,
and import commands can write to the server database. No migration, import, or
manual database write was executed for this connectivity test.

## Automatic SSH tunnel — 2026-11-20

User LaunchAgent `com.asa.sokos-db-tunnel` is installed at
`/Users/asa/Library/LaunchAgents/com.asa.sokos-db-tunnel.plist` (mode 0600).
It starts when Asa logs in to macOS and keeps `/usr/bin/ssh` running in the
foreground under launchd supervision. The existing SSH alias and identity are
used, with strict host-key checking and non-interactive authentication.
No credentials are embedded in the service definition.

`RunAtLoad` and `KeepAlive` are enabled. Retry throttling is 10 seconds;
SSH keepalives run every 30 seconds and terminate the connection after three
unanswered probes, allowing launchd to reconnect. The listener remains restricted
to `127.0.0.1:15432`. This is a login service, not a system service before login;
network loss or sleep can temporarily interrupt database access.

Verification: plist lint passed; launchd started the listener. Terminating only
the managed SSH process caused launchd to create a new listener automatically.
A read-only PostgreSQL query after reconnection returned `sokos_machine_db` and
38 products. Actual macOS reboot/login and physical network loss were not tested.

Inspect service and logs:

```bash
launchctl print gui/$(id -u)/com.asa.sokos-db-tunnel
tail -n 30 /Users/asa/Library/Logs/sokos-db-tunnel.log
```

Unload (also stops the tunnel):

```bash
launchctl bootout gui/$(id -u) /Users/asa/Library/LaunchAgents/com.asa.sokos-db-tunnel.plist
```

Reload after unloading:

```bash
launchctl bootstrap gui/$(id -u) /Users/asa/Library/LaunchAgents/com.asa.sokos-db-tunnel.plist
```

## Inquiry tracking rollout — 2026-11-26

Preflight verified application `dv1hfz5zs6ptgojvc8ho1z0e-20261124T144800`, image revision `2065f08d691e105ab932a7d75b27026f85443fe1`, database target `sokos_machine_db` on the discovered PostgreSQL container, and all six preceding migrations applied. Baseline counts: 7 inquiries, 38 products. Existing GTM ID: `GTM-KBTG6364`; direct GA4 ID empty.

Backup: `/data/backups/sokos-machine/pre-tracking-20261126T135237Z.dump` (101 KiB); SHA-256 `401ee250f115a41b1ea90573f10355776cf853552dbbbb150992fa41e1a6b792`. Archive listing validated; no restore rehearsal. Migration `20261126_080000_inquiry_attribution` applied successfully before the new application rollout. It adds a nullable JSONB column without changing existing records.

Local validation: inquiry tests 5 passed, product tests 5 passed, TypeScript and focused ESLint passed, final production build passed. All 9 inquiry form templates contain name/email/phone and matching field IDs. Application rollout verification is recorded below. GTM container configuration and platform receipt are outside this deployment verification.

### Verified rollout result

- Feature commit `e16a00497e8191bbe023e65935e22c18d8deeffc`: deployment 20 finished at 2026-11-26 14:24:34 UTC.
- Final code commit `4231f90e42a4d6239971963f733a3aef5d1d1f4c`: deployment 21 finished at 2026-11-26 14:30:19 UTC (22:30:19 Asia/Shanghai). It also supplies IDs for the existing GTM chat widget without changing its vendor field names or submission logic.
- Discovered running container: `dv1hfz5zs6ptgojvc8ho1z0e-20261126T142810`; image revision matches the final code commit. Discover it again before future operations.
- New-image migration status: all seven migrations applied; post-rollout database counts remained 7 inquiries and 38 products. No production test lead or notification was created.
- HTTP inspection: 79 pages, 116 first-party form instances; name/email/phone fields present and IDs unique on each page. Browser checks: final contact IDs and dynamically injected chat IDs correct; GTM loaded; UTM preserved after client-side and full navigation; ordinary navigation emitted no lead. Invalid API input returned 400.
- GTM Preview, GA4 lead receipt, and Ads attribution remain unverified; see `docs/gtm-form-tracking.md`.
- Rollback: redeploy prior application revision `2065f08d691e105ab932a7d75b27026f85443fe1` while retaining the nullable attribution column. Do not run the destructive down migration merely to roll back application code. Restore a database backup only if recovery requires it and after preserving newer inquiries.

This documentation-only follow-up uses `[skip ci]`; the running image is the verified final code revision above. Coolify's installed GitHub webhook handler was checked to honor this marker for a push whose commits all contain it. Existing unrelated local setup/type-comment changes were excluded from these commits.
