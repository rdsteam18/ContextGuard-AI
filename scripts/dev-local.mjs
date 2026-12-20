import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Local development adapter only — NOT a production server replacement.
// Disables external AI unconditionally during local V2 development.
process.env.AI_ENABLED = "false";
process.env.AI_MODE = "fallback";

import { handler } from "../netlify/functions/context-war.mjs";
import { handler as explainHandler } from "../netlify/functions/context-war-explain.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const port = Number(process.env.PORT || 8889);
const MAX_BODY_BYTES = 1024 * 1024; // 1 MB

const MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8"
};

function readBody(req) {
    return new Promise((resolve, reject) => {
        let total = 0;
        const chunks = [];
        let aborted = false;

        req.on("data", chunk => {
            if (aborted) return;
            total += chunk.length;
            if (total > MAX_BODY_BYTES) {
                aborted = true;
                reject(Object.assign(new Error("Payload too large"), { statusCode: 413 }));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });

        req.on("end", () => {
            if (!aborted) {
                resolve(Buffer.concat(chunks).toString("utf8"));
            }
        });

        req.on("error", err => {
            if (!aborted) reject(err);
        });
    });
}

function sendStatic(req, res, pathname) {
    let decoded;
    try {
        decoded = decodeURIComponent(pathname);
    } catch {
        res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Bad Request");
        return;
    }

    const relative = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
    const resolved = path.resolve(distDir, relative);

    // Reject path traversal outside dist/
    if (resolved !== distDir && !resolved.startsWith(distDir + path.sep)) {
        res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Forbidden");
        return;
    }

    let filePath = resolved;
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, "index.html");
    }

    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not Found");
        return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";

    res.writeHead(200, {
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store"
    });

    if (req.method === "HEAD") {
        res.end();
        return;
    }

    fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", `http://${req.headers.host || `localhost:${port}`}`);

    if (
        url.pathname === "/api/context-war" ||
        url.pathname === "/.netlify/functions/context-war" ||
        url.pathname === "/api/context-war/explain" ||
        url.pathname === "/.netlify/functions/context-war-explain"
    ) {
        const activeHandler = url.pathname.endsWith("/explain") || url.pathname.endsWith("context-war-explain")
            ? explainHandler
            : handler;
        try {
            const body = req.method === "POST" ? await readBody(req) : "";
            const event = {
                httpMethod: req.method || "GET",
                headers: req.headers,
                path: url.pathname,
                queryStringParameters: Object.fromEntries(url.searchParams.entries()),
                body,
                isBase64Encoded: false
            };

            const result = await activeHandler(event);
            res.writeHead(result.statusCode || 200, result.headers || {});
            res.end(result.body || "");
        } catch (err) {
            const status = err.statusCode === 413 ? 413 : 500;
            res.writeHead(status, {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff"
            });
            res.end(JSON.stringify({
                error: status === 413 ? "Request is too large." : "Local server error."
            }));
        }
        return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Method Not Allowed");
        return;
    }

    sendStatic(req, res, url.pathname);
});

server.listen(port, "127.0.0.1", () => {
    console.log(`ContextGuard V2 local dev server ready: http://localhost:${port}`);
    console.log(`Serving static assets from: ${distDir}`);
    console.log("API adapter: POST /api/context-war -> netlify/functions/context-war.mjs (AI_ENABLED=false)");
});

function shutdown(signal) {
    console.log(`\nReceived ${signal}. Shutting down local dev server...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
