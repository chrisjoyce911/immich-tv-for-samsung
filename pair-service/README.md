# Immich TV pairing service

A small optional service that pairs Immich TV for Samsung with your Immich account from your phone, so nobody types an API key with the remote. It runs beside your Immich server, at the same address, for example `https://photos.example.com/tv-pair`. See [ADR 0024](../docs/architecture/0024-pairing-service.md) for why it exists and how it is built.

## How pairing works

1. The TV starts a pairing and shows a QR code and a short code, such as `K7QM-4XDP`.
2. You scan the QR code with your phone (or open `https://<your-immich>/tv-pair` and type the code).
3. The page shows which TV you are pairing and its code. Check it matches the TV, then sign in with your Immich email and password.
4. The service signs in to Immich once, creates an API key for that TV that can only view your library (the permissions in the main README's "Required API key permissions"), named "Immich TV – <TV name>", and signs out again.
5. The TV collects the key once and from then on talks to Immich directly. The service isn't used again until you pair another TV.

If you sign in to Immich another way (OAuth, passkeys), choose "Use an API key instead" on the page and paste a key you created in Immich. The service checks it with Immich and hands it to the TV.

Each TV's key appears in Immich under Account Settings → API Keys, where you can remove it at any time.

## What it keeps

Nothing on disk. Pairings in progress are held in memory for at most 10 minutes; an approved one is forgotten as soon as the TV collects it, or after 2 minutes. Passwords and keys pass through but are never stored or logged; the log only says when a pairing starts, is approved and is collected. Restarting the service forgets any pairing in progress, and the TV starts again.

## Running it with Docker Compose

Add it next to Immich, on Immich's Docker network so it can reach `immich_server` directly, and route `/tv-pair` on your Immich address to it. With Traefik:

```yaml
services:
  immich-tv-pair:
    container_name: immich_tv_pair
    build: ./immich-tv-for-samsung/pair-service # or an image, once one is published
    restart: unless-stopped
    environment:
      IMMICH_URL: http://immich_server:2283
      PUBLIC_IMMICH_URL: https://photos.example.com
      TRUST_PROXY: "true"
    mem_limit: 128m
    networks:
      - immich # Immich's network
      - traefik
    labels:
      - traefik.enable=true
      - traefik.http.routers.immich-tv-pair.rule=Host(`photos.example.com`) && PathPrefix(`/tv-pair`)
      - traefik.http.routers.immich-tv-pair.tls=true
      - traefik.http.services.immich-tv-pair.loadbalancer.server.port=3000
```

Traefik prefers the longer rule, so `/tv-pair` goes to the service and everything else still goes to Immich. With nginx, add a `location /tv-pair/ { proxy_pass http://immich-tv-pair:3000; }` block beside Immich's, and set `X-Forwarded-For`.

Without a reverse proxy, publish the port and set `PUBLIC_PAIR_URL` to the address the phone should open.

## Settings

| Variable | Required | Meaning |
| --- | --- | --- |
| `IMMICH_URL` | yes | Immich as the service reaches it, such as `http://immich_server:2283` |
| `PUBLIC_IMMICH_URL` | yes | Immich as your TV and phone reach it, such as `https://photos.example.com`; given to the TV with its key |
| `BASE_PATH` | no | Where the service is mounted; default `/tv-pair` |
| `PUBLIC_PAIR_URL` | no | The page's public address for the QR code; default `PUBLIC_IMMICH_URL` + `BASE_PATH` |
| `PORT` | no | Default `3000` |
| `TRUST_PROXY` | no | `true` behind a reverse proxy, so rate limits use the client's address from `X-Forwarded-For` |

## Protocol (version 1)

All paths are under `BASE_PATH`, with JSON bodies.

For the TV (cross-origin allowed, no cookies):

- `GET api/info` → `{ "service": "immich-tv-pair", "protocol": 1 }`. A TV can look for this at `<server>/tv-pair/api/info` to offer pairing.
- `POST api/pairings` with `{ "deviceName": "Lounge" }` → `201 { "pollSecret", "code", "pairUrl", "expiresAt", "pollIntervalSeconds" }`. Show `code` and a QR code of `pairUrl`; keep `pollSecret` to yourself.
- `POST api/pairings/poll` with `{ "pollSecret" }` → `{ "status": "waiting" }`, or once `{ "status": "approved", "serverUrl", "apiKey", "userName" }`, then `404 { "status": "expired" }`.

For the phone page (same origin only):

- `POST api/link` with `{ "token" }` (from the QR link's `#t=`) or `{ "code" }` → `{ "deviceName", "code" }`.
- `POST api/approve` with the same `token` or `code`, and `{ "email", "password" }` or `{ "apiKey" }` → `{ "deviceName", "userName" }`.

Errors are `{ "error": "<message for people>" }` with a 4xx or 5xx status.

## Limits

- 30 pairings started, 30 code look-ups and 10 sign-in attempts per client address every 10 minutes; 200 pairings waiting at once.
- The QR link carries a 256-bit token in the address's `#fragment`, which browsers don't send to servers, so it stays out of proxy logs. A typed code is 8 characters (40 bits) and only usable while the TV shows it, behind the look-up limit.
- The page shows the TV's code so you can check you are pairing your own TV, not one someone else sent you a link for.

## Development

`npm run pair-service` with `IMMICH_URL` and `PUBLIC_IMMICH_URL` set runs it on port 3000 (Node 22.18 or later runs the TypeScript directly). Its tests run with the app's: `npm test`.
