# Deploying

You do these steps once, from the Windows laptop, signed in to your own Cloudflare account. The free plan is enough. Before starting, protect that account with a passkey or hardware key (SECURITY.md, section 6).

## 1. Relay and app

```sh
npx wrangler login
npx wrangler deploy -c relay/wrangler.toml      # the relay; it has no public address
npm ci
npm run build                                   # note the "Secure Store build …" ID it prints
npx wrangler pages project create secure-store --production-branch main
```

If Cloudflare says the name is taken, pick another and change `name` in [wrangler.toml](../wrangler.toml).

## 2. Cloudflare Access, before the first visit

Both the live address and the preview addresses need a policy. In the dashboard:

1. **Workers & Pages** → your project → **Settings** → **Enable access policy**. This covers previews only.
2. Select **Manage** on that policy, then **Access** → **Applications** → your project → **Configure**.
3. Under **Public hostname**, delete the `*` in **Subdomain** and save (change the application name if asked). This now covers `<project>.pages.dev`.
4. Back in the Pages project, **Settings** → **Enable access policy** again, for the previews.
5. Check that there are two applications, for `<project>.pages.dev` and `*.<project>.pages.dev`, and that each allows only your email. Set the session to 24 hours.

Cloudflare's own page for this is [Pages known issues](https://developers.cloudflare.com/pages/platform/known-issues/); follow it if the dashboard has changed.

Also turn off anything that injects scripts: Web Analytics, Rocket Loader, email obfuscation and Zaraz.

```sh
npx wrangler pages deploy
```

Then open the address in a private window and check that it asks you to sign in.

## 3. Install

- **iPhone:** open the address in Safari, sign in, Share → Add to Home Screen, then open the new icon. Set up the vault only inside that icon.
- **Laptop:** open the address in Edge or Chrome and use the address bar's install button.

Windows may ask whether the browser can use the local network. Allow it on private networks, or sync cannot connect.

## Updating

```sh
npm run build                                   # note the build ID
npx wrangler deploy -c relay/wrangler.toml      # only if relay/ changed
npx wrangler pages deploy
```

In the app: **Sync** → **Check for update**. Check that the ID matches your build, then **Install**. Do this on each device.

## Trying it locally

`npm run dev` runs the app without the relay, so sync and pairing don't work there. To run everything:

```sh
npm run build
npx wrangler dev -c relay/wrangler.toml         # in one terminal
npx wrangler pages dev                          # in another
```

`localhost` works for one device. The iPhone needs the deployed HTTPS address.
