// Adds up the Claude tokens used on this project, from Claude Code's local
// session transcripts (~/.claude/projects/<this folder>/**/*.jsonl), including
// background agents. Reads only the usage numbers, never message text.
//
//   node scripts/token-usage.mjs          print the totals
//   node scripts/token-usage.mjs --write  also update the numbers in README.md
//
// Counts only sessions run from this folder on this computer. Each response is
// counted once (a response can appear on several transcript lines).

import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const dir = join(homedir(), ".claude", "projects", root.replace(/[^A-Za-z0-9]/g, "-"));
if (!existsSync(dir)) {
  console.error(`No Claude Code transcripts found in ${dir}`);
  process.exit(1);
}

function* jsonlFiles(d) {
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    if (statSync(p).isDirectory()) yield* jsonlFiles(p);
    else if (name.endsWith(".jsonl")) yield p;
  }
}

const fields = ["input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens"];
const total = Object.fromEntries(fields.map((f) => [f, 0]));
const models = {};
const seen = new Set();
let first = null;
let last = null;
let agents = 0;

for (const file of jsonlFiles(dir)) {
  if (file.includes("/subagents/")) agents++;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line.includes('"usage"')) continue;
    let rec;
    try { rec = JSON.parse(line); } catch { continue; }
    const msg = rec.message;
    const usage = msg && msg.usage;
    if (!usage || !msg.model || msg.model.startsWith("<")) continue;
    const key = `${msg.id}|${rec.requestId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const f of fields) total[f] += usage[f] || 0;
    models[msg.model] = (models[msg.model] || 0) + 1;
    if (rec.timestamp) {
      if (!first || rec.timestamp < first) first = rec.timestamp;
      if (!last || rec.timestamp > last) last = rec.timestamp;
    }
  }
}

const processed = fields.reduce((s, f) => s + total[f], 0);
const fmt = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} million` : n.toLocaleString("en-US"));
const day = (t) => (t ? t.slice(0, 10) : "?");
const modelList = Object.entries(models).sort((a, b) => b[1] - a[1])
  .map(([m, n]) => `${m} (${n.toLocaleString("en-US")})`).join(", ");

const table = [
  `As of ${day(last)} (sessions from ${day(first)}): ${seen.size.toLocaleString("en-US")} responses from Claude, including ${agents} background research agents.`,
  "",
  "| | Tokens |",
  "|---|---|",
  `| Written by Claude (output) | ${fmt(total.output_tokens)} |`,
  `| Conversation context written to the cache | ${fmt(total.cache_creation_input_tokens)} |`,
  `| Conversation context reread from the cache | ${fmt(total.cache_read_input_tokens)} |`,
  `| New input, not cached | ${fmt(total.input_tokens)} |`,
  `| **Total processed** | **${fmt(processed)}** |`,
  "",
  `Models (responses): ${modelList}.`,
].join("\n");

console.log(table);

if (process.argv.includes("--write")) {
  const readme = join(root, "README.md");
  const start = "<!-- token-usage:start -->";
  const end = "<!-- token-usage:end -->";
  const text = readFileSync(readme, "utf8");
  const i = text.indexOf(start);
  const j = text.indexOf(end);
  if (i < 0 || j < i) {
    console.error(`README.md has no ${start} … ${end} block`);
    process.exit(1);
  }
  writeFileSync(readme, text.slice(0, i + start.length) + "\n" + table + "\n" + text.slice(j));
  console.log("\nUpdated README.md");
}
