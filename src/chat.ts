import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { ensureApiKey, resolveAuthToken } from "./config";
import type { WebhookServer } from "./webhook";

type PokeSdk = {
  sendMessage: (text: string) => Promise<{ success: boolean; message: string }>;
};

async function createPokeClient(): Promise<PokeSdk> {
  const apiKey = await ensureApiKey();
  const authToken = await resolveAuthToken(apiKey);
  const pokeModule = await import("poke");
  const poke = new pokeModule.Poke({ apiKey: authToken });
  return poke as PokeSdk;
}

export async function runChatLoop(webhook: WebhookServer): Promise<void> {
  const client = await createPokeClient();
  const rl = createInterface({ input, output });

  output.write("poke-request-handler ready.\n");
  output.write("Type messages and press Enter. Use /quit to exit.\n\n");

  try {
    while (true) {
      const userText = (await rl.question("you> ")).trim();
      if (!userText) continue;
      if (userText === "/quit" || userText === "/exit") break;

      output.write("sending to poke...\n");
      const sendResult = await client.sendMessage(userText);
      if (!sendResult.success) {
        output.write(`send failed: ${sendResult.message || "unknown error"}\n`);
        continue;
      }

      output.write("waiting for webhook reply on POST / ...\n");
      try {
        const reply = await webhook.waitForNextReply(120000);
        if (reply.text) {
          output.write(`poke> ${reply.text}\n\n`);
        } else {
          output.write("poke> [received webhook with no extractable text]\n\n");
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        output.write(`timeout/error waiting for webhook: ${msg}\n\n`);
      }
    }
  } finally {
    rl.close();
  }
}
