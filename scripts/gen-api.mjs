import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";

const root = process.cwd();
const specPath = resolve(root, "../recipevoice-api/openapi.json");
const outPath = resolve(root, "packages/client/src/schema.d.ts");

if (!existsSync(specPath)) {
  throw new Error(`OpenAPI spec not found at ${specPath}`);
}

const bin = resolve(root, "node_modules/.bin/openapi-typescript");
const fallbackBin = resolve(root, "packages/client/node_modules/.bin/openapi-typescript");
const cli = existsSync(bin) ? bin : fallbackBin;

execFileSync(cli, [specPath, "-o", outPath], { stdio: "inherit" });
console.log(`Generated OpenAPI types at ${outPath}`);
