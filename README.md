# poke-request-handler

`poke-request-handler` is a Node.js/TypeScript CLI that uses:

- outbound requests to Poke via the `poke` SDK (`sendMessage`)
- inbound replies via a local HTTP webhook (`POST /` on port `3141`)

This project intentionally does **not** use MCP tunnel transport.

## API key setup

The app checks credentials in this order:

1. `POKE_API_KEY` environment variable
2. `~/.poketui.json` file

Example `~/.poketui.json`:

```json
{
  "apiKey": "pk_your_key_here"
}
```

You can also export from your shell:

```bash
export POKE_API_KEY=pk_your_key_here
```

If no key is found, the CLI prompts and writes it to `~/.poketui.json`.

## Webhook setup (public exposure)

This app listens locally on `http://localhost:3141`.

To receive webhook replies from Poke, expose it publicly, for example with ngrok:

```bash
ngrok http 3141
```

Then configure your Poke webhook target URL to the ngrok HTTPS URL (root path `/`), e.g.:

`https://<your-ngrok-subdomain>.ngrok-free.app/`

Health endpoint:

`GET https://<your-public-url>/health`

## Run

```bash
npm start
```

## Scripts

- `npm start` - run the webhook server + interactive chat loop
- `npm run build` - compile TypeScript to `dist/`
- `npm run test:smoke` - send one test message via SDK and wait for webhook reply
