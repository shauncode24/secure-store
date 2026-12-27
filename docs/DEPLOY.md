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

## 2. Upload

```sh
npx wrangler pages deploy
```

Keep Web Analytics, Rocket Loader, email obfuscation and Zaraz off, because they inject scripts.

## 3. Install

- **iPhone:** open the address in Safari, Share → Add to Home Screen, then open the new icon. Set up the vault only inside that icon.
- **Laptop:** open the address in Edge or Chrome and use the address bar's install button.

Windows may ask whether the browser can use the local network. Allow it on private networks, or sync cannot connect.

## Optional: require sign-in

Cloudflare Access can put a sign-in in front of the site. **It is not set up here**, because Zero Trust asks for billing details, even on the free plan (SECURITY.md, section 5). The dashboard changes often, and these steps have not been completed once.

Choose the **Free** Zero Trust plan first, then:

1. **Workers & Pages** → your project → **Settings** → **Restrict previews** (under **Preview access**). This covers previews only.
2. Select **Manage** on that policy, then **Access** → **Applications** → your project → **Configure**.
3. The **Subdomain** field there is locked, so create a second application for the main address: **Create new application** → **Self-hosted**, with `<project>.pages.dev` as the public hostname and the subdomain empty.
4. Give it an **Allow** policy that includes only your email.
5. Check that there are two applications, for `<project>.pages.dev` and `*.<project>.pages.dev`, and that each allows only your email. Set the session to 24 hours.

Cloudflare's own page for this is [Pages known issues](https://developers.cloudflare.com/pages/platform/known-issues/); follow it if the dashboard has changed.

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
