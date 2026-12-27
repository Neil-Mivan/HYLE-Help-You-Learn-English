import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const key = normalizeKey(await readMasked("Paste your Alibaba Cloud Model Studio API Key: "));
if (!isLikelyApiKey(key)) {
  console.error("The key format does not look valid. Nothing was saved.");
  console.error("Copy the complete plaintext key beginning with sk- (including newer sk-ws or plan sk-sp keys), not a masked value containing ****.");
  process.exitCode = 1;
} else {
  const target = join(process.cwd(), ".env.local");
  const existing = existsSync(target) ? readFileSync(target, "utf8") : "";
  const newline = existing.includes("\r\n") ? "\r\n" : "\n";
  const lines = existing.split(/\r?\n/).filter(line => !/^\s*DASHSCOPE_API_KEY\s*=/.test(line));
  if (lines.at(-1) === "") lines.pop();
  lines.push(`DASHSCOPE_API_KEY=${key}`, "");
  writeFileSync(target, lines.join(newline), { encoding: "utf8", mode: 0o600 });
  console.log("API configuration saved locally to .env.local.");
  console.log("Restart HYLE to load the new key.");
}

function readMasked(prompt) {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY || !process.stdin.setRawMode) {
      console.error("Run node configure-api.mjs in a normal terminal window.");
      process.exit(1);
    }
    let value = "";
    process.stdout.write(prompt);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding("utf8");
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      process.stdout.write("\n");
      process.stdin.off("data", onData);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      resolve(value);
    };
    const onData = (chunk) => {
      const characters = chunk.replace(/\u001b\[(?:200|201)~/g, "");
      for (const character of characters) {
        if (character === "\u0003") {
          process.stdout.write("\nCanceled.\n");
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.exit(130);
        }
        if (character === "\r" || character === "\n") {
          finish();
          return;
        }
        if (character === "\u007f" || character === "\b") {
          if (value.length) {
            value = value.slice(0, -1);
            process.stdout.write("\b \b");
          }
          continue;
        }
        if (character >= " " && character !== "\u007f") {
          value += character;
          process.stdout.write("*");
        }
      }
    };
    process.stdin.on("data", onData);
  });
}

function normalizeKey(value) {
  return value
    .replace(/\u001b\[(?:200|201)~/g, "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .trim();
}

function isLikelyApiKey(value) {
  return value.length >= 12
    && value.length <= 512
    && /^sk-[\x21-\x7E]+$/.test(value)
    && !value.includes("*");
}
