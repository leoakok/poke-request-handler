import { ensureApiKey, resolveAuthToken } from "./config";
import { startWebhookServer } from "./webhook";

type PokeSdk = {
  sendMessage: (text: string) => Promise<{ success: boolean; message: string }>;
};

async function runSmokeTest(): Promise<void> {
  const apiKey = await ensureApiKey();
  const authToken = await resolveAuthToken(apiKey);
  const pokeModule = await import("poke");
  const poke = new pokeModule.Poke({ apiKey: authToken }) as PokeSdk;

  const webhook = await startWebhookServer(3141);
  process.stdout.write("Smoke test: webhook server started on port 3141.\n");
  process.stdout.write("Sending smoke-test message via Poke SDK...\n");

  const tag = `smoke-${Date.now()}`;
  const sendResult = await poke.sendMessage(
    `Smoke test ${tag}: please send your reply to the configured webhook endpoint.`
  );
  process.stdout.write(`SDK send result: ${JSON.stringify(sendResult)}\n`);

  try {
    const reply = await webhook.waitForNextReply(120000);
    if (!reply.text) {
      throw new Error("Received webhook call, but reply text was empty.");
    }
    process.stdout.write(`Smoke test passed. Webhook reply text: ${reply.text}\n`);
  } finally {
    await webhook.close();
  }
}

runSmokeTest().catch((err) => {
  const msg = err instanceof Error ? err.stack ?? err.message : String(err);
  process.stderr.write(`Smoke test failed: ${msg}\n`);
  process.exit(1);
});
