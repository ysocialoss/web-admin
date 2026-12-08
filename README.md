# Ysocial Admin

[![ci](https://github.com/ysocialoss/web-admin/actions/workflows/ci.yml/badge.svg)](https://github.com/ysocialoss/web-admin/actions/workflows/ci.yml)

> *The staff dashboard for ysocial: waitlist, content review, users, moderation history and system status.*

Ysocial Admin is a React and Vite app for admins and moderators. It runs on its own origin and uses the same [API](https://github.com/ysocialoss/api) as the main client.

Full documentation lives at [docs.ysocial.cc](https://docs.ysocial.cc).


## Highlights

- Review the waitlist and approve accounts, and manage how many invites members have
- Search and remove posts and replies, and review images rejected by NSFW screening
- Change roles, edit or clear profiles, ban, unban and remove users
- Searchable activity history with filters in the URL and CSV or JSON export
- Live system status for the database, storage, login provider, GIF provider and NSFW scanner


## Overview

There are two staff roles, `admin` and `moderator`. Both can read the dashboard: overview metrics, recent signups and posts, service health, and user and post details. Changes are limited to admins where noted below.

| Page | What it does |
| --- | --- |
| **Waitlist** | Review new signups after they choose a handle. Admins approve accounts. Pending accounts can browse but cannot make changes. Members can skip the waitlist with an invite link. Admins change a member's invites under **Profile actions**, **Manage Invites**. |
| **Content review** | Search by author or text, filter by posts or replies, and inspect content, attachments, author and related posts. Admins can permanently remove an item, which also deletes the replies under it. |
| **Flags** | Image uploads rejected by NSFW screening in the last seven days. Staff can reveal the image or open the uploader's profile. Admins can remove a flag and its image. |
| **Users** | Search by name or handle. Admins edit roles one by one or with **Apply role** on a selection. **Profile actions** edits names or clears profile content. Your own role and the reserved admin role are protected. |
| **Ban User** | Makes an account read-only and hides its posts. The user sees the reason, time and moderator; the reason also appears on the public profile. **Unban User** restores everything. **Remove User** permanently deletes the profile, its posts and the replies below them. |
| **Activity history** | Content removals, profile edits and role changes. Search and filter by action, staff member, target handle and date. **Export CSV** and **JSON** download up to 100,000 matching rows; cells that could run as spreadsheet formulas are prefixed with an apostrophe. |
| **System status** | Live probes with latency, API process health, database size and connections, queue backlogs, configured integrations and moderation workload. Refreshes every 15 seconds. |


## Usage

1. Run `pnpm db:migrate` in `api` to apply the moderation migrations.
2. Set `ADMIN_ORIGIN=http://localhost:3200` in `api/.env`. Use the dashboard's HTTPS origin in production.
3. Register `<ADMIN_ORIGIN>/auth/callback` with CNS. If both apps use the same origin, they share one redirect URI.
4. Start the API on port 3100, then in `web-admin`:

   ```sh
   pnpm install
   pnpm dev
   ```

5. Open [http://localhost:3200](http://localhost:3200) and sign in with CNS.

New and existing accounts start with the `user` role. To grant dashboard access, assign `admin` or `moderator` to an existing account over a trusted database connection:

```sql
UPDATE users
SET role = 'admin', approved_at = COALESCE(approved_at, now())
WHERE handle = 'your_handle';
```


## Installation

Build the app:

```sh
pnpm install --frozen-lockfile
pnpm build
```

In production, serve the build over HTTPS and reverse proxy `/api`, `/auth` and `/health` on the dashboard origin to the API. The included `Dockerfile` and `Caddyfile` do this. In development, Vite proxies these paths to port 3100 unless you set `API_URL`.


## Contributing

Open an issue or a pull request. Before you push, run `pnpm build`, `pnpm lint` and `pnpm test` in `web-admin`, and `pnpm test` and `pnpm typecheck` in `api`.


## Further reading

- [Authentication](https://docs.ysocial.cc/guides/authentication)
- [Deployment](https://docs.ysocial.cc/operations/deployment)
- [Observability](https://docs.ysocial.cc/operations/observability)
