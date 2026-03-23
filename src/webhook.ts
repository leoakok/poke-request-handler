import express, { type Request, type Response } from "express";
import { EventEmitter } from "node:events";
import { createServer, type Server } from "node:http";

type ReplyPayload = {
  text: string;
  raw: unknown;
};

class ReplyBus extends EventEmitter {
  private queue: ReplyPayload[] = [];

  push(reply: ReplyPayload): void {
    this.queue.push(reply);
    this.emit("reply");
  }

  async waitForNextReply(timeoutMs = 120000): Promise<ReplyPayload> {
    const queued = this.queue.shift();
    if (queued) return queued;

    return new Promise<ReplyPayload>((resolve, reject) => {
      const onReply = () => {
        const next = this.queue.shift();
        if (!next) return;
        clearTimeout(timer);
        this.off("reply", onReply);
        resolve(next);
      };

      const timer = setTimeout(() => {
        this.off("reply", onReply);
        reject(new Error(`Timed out waiting for webhook reply after ${timeoutMs}ms.`));
      }, timeoutMs);

      this.on("reply", onReply);
    });
  }
}

export type WebhookServer = {
  port: number;
  waitForNextReply: (timeoutMs?: number) => Promise<ReplyPayload>;
  close: () => Promise<void>;
};

function collectStrings(value: unknown, out: string[]): void {
  if (typeof value === "string") {
    out.push(value);
    return;
  }

  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
    return;
  }

  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    for (const v of Object.values(obj)) collectStrings(v, out);
  }
}

function extractReplyText(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const obj = payload as Record<string, unknown>;

  const directCandidates = [
    obj.reply,
    obj.text,
    obj.message,
    obj.output,
    obj.content,
    obj.response,
  ];

  for (const item of directCandidates) {
    if (typeof item === "string" && item.trim()) {
      return item.trim();
    }
  }

  const collected: string[] = [];
  collectStrings(payload, collected);
  return collected.find((s) => s.trim().length > 0)?.trim() ?? "";
}

export async function startWebhookServer(port = 3141): Promise<WebhookServer> {
  const app = express();
  const replyBus = new ReplyBus();

  app.use(express.json({ limit: "2mb" }));

  app.get("/health", (_req: Request, res: Response) => {
    res.status(200).json({ status: "ok" });
  });

  app.post("/", (req: Request, res: Response) => {
    const payload = req.body as unknown;
    const text = extractReplyText(payload);

    if (text) {
      process.stdout.write(`\n[poke webhook] ${text}\n`);
      replyBus.push({ text, raw: payload });
    } else {
      process.stdout.write("\n[poke webhook] Received payload, but no text field found.\n");
      replyBus.push({ text: "", raw: payload });
    }

    res.status(200).json({ ok: true });
  });

  const httpServer: Server = createServer(app);

  await new Promise<void>((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(port, "0.0.0.0", () => resolve());
  });

  return {
    port,
    waitForNextReply: (timeoutMs?: number) => replyBus.waitForNextReply(timeoutMs),
    close: () =>
      new Promise<void>((resolve, reject) => {
        httpServer.close((err?: Error) => (err ? reject(err) : resolve()));
      }),
  };
}
