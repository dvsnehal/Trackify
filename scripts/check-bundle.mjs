// Build check (§4.2): nothing AI- or service-role-related may ship to the browser.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const FORBIDDEN = ["AI_API_KEY", "SUPABASE_SERVICE_ROLE_KEY", "@google/genai", "generativelanguage.googleapis.com"];
const secrets = [process.env.AI_API_KEY, process.env.SUPABASE_SERVICE_ROLE_KEY].filter((s) => s && s.length > 8);

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.(js|css|html|json|map)$/.test(name)) yield path;
  }
}

let bad = 0;
for (const file of files(".next/static")) {
  const text = readFileSync(file, "utf8");
  for (const needle of [...FORBIDDEN, ...secrets]) {
    if (text.includes(needle)) {
      bad++;
      console.error(`FOUND a server-only string in the client bundle: ${file} (${FORBIDDEN.includes(needle) ? needle : "a secret value"})`);
    }
  }
}
console.log(bad ? `check-bundle: ${bad} problem(s)` : "check-bundle: client bundle is clean");
process.exit(bad ? 1 : 0);
