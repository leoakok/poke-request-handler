import { runChatLoop } from "./chat";
import { startWebhookServer } from "./webhook";

async function main(): Promise<void> {
  const webhook = await startWebhookServer(3141);
  process.stdout.write(`Webhook server listening on http://0.0.0.0:${webhook.port}\n`);
  process.stdout.write("Health check: GET /health\n");
  process.stdout.write("Reply endpoint: POST /\n\n");

  try {
    await runChatLoop(webhook);
  } finally {
    await webhook.close();
  }
}

main().catch((err) => {
  const msg = err instanceof Error ? err.stack ?? err.message : String(err);
  process.stderr.write(`${msg}\n`);
  process.exit(1);
});
