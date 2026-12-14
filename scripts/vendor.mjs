// vendor.mjs
// Copies the site's third-party code and data out of node_modules into the repository,
// as files a browser can load directly (no build step):
//   vendor/d3.js, vendor/topojson-client.js - each library bundled into one ES module
//   data/states-10m.json, data/countries-50m.json - US state and world country outlines
// The pages find the libraries through the import map in map.html, so the app's
// `import * as d3 from "d3"` works in the browser just as it does in the tests.
//
// Run it only to update these files, after changing the versions in package.json:
//   npm install && npm run vendor

import { build } from "esbuild";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const pkgDir = pkg => join(root, "node_modules", pkg);
const version = pkg => JSON.parse(readFileSync(join(pkgDir(pkg), "package.json"), "utf8")).version;

const LIBRARIES = [
    { pkg: "d3", out: "vendor/d3.js" },
    { pkg: "topojson-client", out: "vendor/topojson-client.js" },
];
const DATA = [
    { pkg: "us-atlas", file: "states-10m.json", out: "data/states-10m.json" },
    { pkg: "world-atlas", file: "countries-50m.json", out: "data/countries-50m.json" },
];

await mkdir(join(root, "vendor"), { recursive: true });
await mkdir(join(root, "data"), { recursive: true });

for (const { pkg, out } of LIBRARIES) {
    const v = version(pkg);
    await build({
        stdin: { contents: `export * from "${pkg}";`, resolveDir: root },
        bundle: true, format: "esm", minify: true, legalComments: "none",
        banner: { js: `// ${pkg} ${v}, bundled from npm by scripts/vendor.mjs (license: vendor/README.md)` },
        outfile: join(root, out), logLevel: "warning",
    });
    console.log(`${out}  (${pkg} ${v})`);
}

for (const { pkg, file, out } of DATA) {
    await copyFile(join(pkgDir(pkg), file), join(root, out));
    console.log(`${out}  (${pkg} ${version(pkg)})`);
}

// Record what was vendored, with each package's license notice
const lines = ["# Third-party files", "", "Copied from npm by `npm run vendor` (scripts/vendor.mjs). Do not edit by hand.", ""];
for (const { pkg, out } of [...LIBRARIES, ...DATA]) lines.push(`- \`${out}\`: ${pkg} ${version(pkg)}`);
lines.push("");
for (const pkg of [...new Set([...LIBRARIES, ...DATA].map(x => x.pkg))]) {
    const license = await readFile(join(pkgDir(pkg), "LICENSE"), "utf8").catch(() => null);
    if (license) lines.push(`## ${pkg}`, "", "```", license.trim(), "```", "");
}
await writeFile(join(root, "vendor", "README.md"), lines.join("\n"));
console.log("vendor/README.md");
