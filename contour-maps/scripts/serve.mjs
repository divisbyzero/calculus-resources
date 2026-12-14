// serve.mjs
// A minimal static file server for trying the site locally: `npm start`, then open the
// address it prints. It listens on 127.0.0.1 only, so nothing else on the network can
// reach it. (Any static server works, e.g. VS Code's Live Server; opening the HTML file
// directly does not, since browsers don't run JavaScript modules from file:// pages.)
//
//   npm start             # port 8000
//   npm start -- 8080     # another port

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const TYPES = {
    ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
    ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".ico": "image/x-icon",
    ".md": "text/plain; charset=utf-8", ".txt": "text/plain; charset=utf-8",
};

// Serves the files under `root`. Resolves with the server and its address once listening;
// port 0 picks any free port.
export function serve(root, { port = 8000 } = {}) {
    root = resolve(root);
    const server = createServer(async (req, res) => {
        try {
            const path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
            let file = resolve(join(root, path));
            if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end("Forbidden"); return; }
            if ((await stat(file)).isDirectory()) file = join(file, "index.html");
            const body = await readFile(file);
            // No caching, so a reload always shows the latest edits
            res.writeHead(200, { "Content-Type": TYPES[extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" });
            res.end(req.method === "HEAD" ? undefined : body);
        } catch {
            res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
        }
    });
    return new Promise((res, rej) => {
        server.once("error", rej);
        server.listen(port, "127.0.0.1", () => res({ server, url: `http://127.0.0.1:${server.address().port}/` }));
    });
}

// Run directly: serve the repository
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    const port = process.argv[2] ? +process.argv[2] : 8000;
    const { url } = await serve(resolve(import.meta.dirname, ".."), { port });
    console.log(`Serving the site at ${url}  (Ctrl+C to stop)`);
}
