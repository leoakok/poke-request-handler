import { createInterface } from "node:readline/promises";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { stdin as input, stdout as output } from "node:process";

const CONFIG_PATH = join(homedir(), ".poketui.json");

type LocalConfig = {
  apiKey?: string;
};

function readConfigFile(): LocalConfig {
  try {
    if (!existsSync(CONFIG_PATH)) {
      return {};
    }
    const raw = readFileSync(CONFIG_PATH, "utf-8");
    return JSON.parse(raw) as LocalConfig;
  } catch {
    return {};
  }
}

function writeConfigFile(config: LocalConfig): void {
  writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2) + "\n", "utf-8");
}

async function promptForApiKey(): Promise<string> {
  const rl = createInterface({ input, output });
  try {
    output.write("\nNo API key found.\n");
    output.write("Get one at: https://poke.com/kitchen/api-keys\n\n");
    const entered = await rl.question("Enter your Poke API key: ");
    const apiKey = entered.trim();
    if (!apiKey) {
      throw new Error("No API key provided.");
    }
    writeConfigFile({ apiKey });
    output.write(`Saved API key to ${CONFIG_PATH}\n\n`);
    return apiKey;
  } finally {
    rl.close();
  }
}

export async function ensureApiKey(): Promise<string> {
  const fromEnv = process.env.POKE_API_KEY?.trim();
  if (fromEnv) {
    return fromEnv;
  }

  const cfg = readConfigFile();
  const fromFile = cfg.apiKey?.trim();
  if (fromFile) {
    return fromFile;
  }

  return promptForApiKey();
}

export async function resolveAuthToken(apiKey: string): Promise<string> {
  const pokeModule = await import("poke");
  const token = pokeModule.getToken?.();
  return token || apiKey;
}
