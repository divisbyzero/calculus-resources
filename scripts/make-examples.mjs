// make-examples.mjs
// Renders the example maps shown on the landing page (index.html).
//
// For each saved map in scripts/examples/<type>.json, this opens the generator
// (map.html?type=<type>) in headless Chrome, loads that saved map, and saves a
// screenshot of the map to images/examples/<type>.webp.
//
//   npm run examples                 # all examples
//   npm run examples -- topographic  # just one
//
// Needs Node 22+ and Google Chrome (set CHROME_PATH if it isn't in the usual place).
// Everything listens on 127.0.0.1 only and is shut down when the script ends.

import { createServer } from "vite";
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, basename } from "node:path";

const root = resolve(import.meta.dirname, "..");
const examplesDir = join(root, "scripts", "examples");
const outDir = join(root, "images", "examples");

const CHROME_CANDIDATES = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
].filter(Boolean);

const wait = ms => new Promise(r => setTimeout(r, ms));

async function main() {
    const only = process.argv.slice(2);
    const types = (await readdir(examplesDir))
        .filter(f => f.endsWith(".json"))
        .map(f => basename(f, ".json"))
        .filter(t => only.length === 0 || only.includes(t));
    if (types.length === 0) throw new Error(`No examples to render in ${examplesDir}`);

    const chromePath = CHROME_CANDIDATES.find(p => existsSync(p));
    if (!chromePath) throw new Error("Google Chrome not found; set CHROME_PATH to its executable");

    await mkdir(outDir, { recursive: true });
    const server = await createServer({ root, logLevel: "error", server: { host: "127.0.0.1", port: 0 } });
    await server.listen();
    const appUrl = server.resolvedUrls.local[0]; // e.g. http://127.0.0.1:5174/contour-map-generator/

    const profile = await mkdtemp(join(tmpdir(), "contour-examples-"));
    const chrome = spawn(chromePath, [
        "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
        "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0",
        `--user-data-dir=${profile}`, "--window-size=1400,900", "about:blank",
    ], { stdio: ["ignore", "ignore", "pipe"] });

    try {
        const browserWs = await new Promise((res, rej) => {
            let buf = "";
            chrome.stderr.on("data", d => {
                buf += d;
                const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
                if (m) res(m[1]);
            });
            chrome.on("exit", code => rej(new Error(`Chrome exited (${code}) before starting`)));
        });
        const cdp = await connect(browserWs);
        for (const type of types) {
            await renderExample(cdp, appUrl, type);
            console.log(`images/examples/${type}.webp`);
        }
        cdp.close();
    } finally {
        chrome.kill();
        await server.close();
        await wait(200);
        await rm(profile, { recursive: true, force: true });
    }
}

async function renderExample(cdp, appUrl, type) {
    const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
    const page = (method, params) => cdp.send(method, params, sessionId);
    const evaluate = async expression => (await page("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;

    await page("Page.enable");
    await page("Runtime.enable");
    await page("DOM.enable");
    await page("Emulation.setDeviceMetricsOverride", { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
    await page("Page.navigate", { url: `${appUrl}map.html?type=${type}` });
    await waitFor(evaluate, `!!document.querySelector("#svgRoot #g-contours")`);

    // Load the saved map through the File menu's file input, as a person would
    const { root: doc } = await page("DOM.getDocument");
    const { nodeId } = await page("DOM.querySelector", { nodeId: doc.nodeId, selector: "#importSettingsFile" });
    await page("DOM.setFileInputFiles", { nodeId, files: [join(examplesDir, `${type}.json`)] });
    const { plotType } = JSON.parse(await readFile(join(examplesDir, `${type}.json`), "utf8")).params;
    await waitFor(evaluate, `document.getElementById("plotType").value === ${JSON.stringify(plotType)}`);
    await wait(1500); // let the full-resolution render finish

    // Hide the points' handles and the click hint, then capture just the map frame
    const rect = await evaluate(`(() => {
        const style = document.createElement("style");
        style.textContent = "#g-influencers, #mapHint { display: none !important; }";
        document.head.append(style);
        const frame = document.querySelector("rect#frame, #g-frame rect");
        const r = frame.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
    })()`);
    await wait(100);
    const { data } = await page("Page.captureScreenshot", {
        format: "webp", quality: 85, captureBeyondViewport: true, clip: { ...rect, scale: 1 },
    });
    await writeFile(join(outDir, `${type}.webp`), Buffer.from(data, "base64"));
    await cdp.send("Target.closeTarget", { targetId });
}

async function waitFor(evaluate, expression, timeoutMs = 20000) {
    const start = Date.now();
    while (!(await evaluate(expression))) {
        if (Date.now() - start > timeoutMs) throw new Error(`Timed out waiting for: ${expression}`);
        await wait(100);
    }
}

// Minimal Chrome DevTools Protocol client over the browser's WebSocket
async function connect(url) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let nextId = 1;
    const pending = new Map();
    ws.onmessage = ev => {
        const msg = JSON.parse(ev.data);
        if (!msg.id || !pending.has(msg.id)) return;
        const { res, rej, method } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(`${method}: ${msg.error.message}`));
        else res(msg.result);
    };
    return {
        send(method, params = {}, sessionId) {
            const id = nextId++;
            ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
            return new Promise((res, rej) => pending.set(id, { res, rej, method }));
        },
        close: () => ws.close(),
    };
}

main().catch(err => { console.error(err); process.exit(1); });
