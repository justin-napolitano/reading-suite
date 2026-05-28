const fs = require("fs");
const http = require("http");
const path = require("path");
const {
  annotationDryRun,
  importDryRun,
  loadLibrary,
  progressDryRun,
  segmentRecords
} = require("./src/reading-graph");

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");
const CONTRACT_DIR = path.join(ROOT, "contracts");
const PORT = Number.parseInt(process.env.PORT || "4215", 10);
const HOST = process.env.HOST || "127.0.0.1";

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  res.end(JSON.stringify(payload, null, 2));
}

function sendText(res, status, body, contentType = "text/plain; charset=utf-8") {
  res.writeHead(status, {
    "content-type": contentType,
    "cache-control": "no-store"
  });
  res.end(body);
}

function contentTypeFor(filePath) {
  if (filePath.endsWith(".html")) return "text/html; charset=utf-8";
  if (filePath.endsWith(".css")) return "text/css; charset=utf-8";
  if (filePath.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (filePath.endsWith(".json")) return "application/json; charset=utf-8";
  return "application/octet-stream";
}

function serveStatic(res, pathname) {
  const requested = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const filePath = path.normalize(path.join(PUBLIC_DIR, requested));

  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendText(res, 403, "Forbidden");
    return;
  }

  fs.readFile(filePath, (err, body) => {
    if (err) {
      sendText(res, 404, "Not found");
      return;
    }

    sendText(res, 200, body, contentTypeFor(filePath));
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.on("data", (chunk) => {
      body += chunk.toString();
      if (body.length > 1024 * 1024) {
        reject(new Error("Request body too large"));
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

async function readJsonBody(req) {
  const body = await readBody(req);

  if (!body.trim()) {
    return {};
  }

  try {
    return JSON.parse(body);
  } catch (_err) {
    return {};
  }
}

function contractsPayload() {
  const contracts = fs.readdirSync(CONTRACT_DIR)
    .filter((file) => file.endsWith(".schema.json"))
    .sort()
    .map((file) => {
      const schema = JSON.parse(fs.readFileSync(path.join(CONTRACT_DIR, file), "utf8"));

      return { file: `contracts/${file}`, id: schema.$id, title: schema.title };
    });

  return { ok: true, command: "reading.contracts.list", data: { contracts, count: contracts.length }, blockers: [] };
}

function libraryPayload() {
  const library = loadLibrary();

  return {
    ok: true,
    command: "reading.library.list",
    data: {
      sources: library.sources,
      works: library.works.map((work) => ({ ...work, segment_count: segmentRecords(work).length })),
      count: library.works.length
    },
    blockers: []
  };
}

function segmentsPayload(workId) {
  const library = loadLibrary();
  const work = library.works.find((item) => item.id === workId);

  if (!work) {
    return { ok: false, command: "reading.segments.list", data: null, blockers: [{ code: "reading_work_not_found" }] };
  }

  return {
    ok: true,
    command: "reading.segments.list",
    data: { work, segments: segmentRecords(work), count: segmentRecords(work).length },
    blockers: []
  };
}

async function handle(req, res) {
  const requestUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = requestUrl.pathname;

  try {
    if (pathname === "/api/health") {
      sendJson(res, 200, { ok: true, service: "reading-suite" });
      return;
    }
    if (pathname === "/api/contracts") {
      sendJson(res, 200, contractsPayload());
      return;
    }
    if (pathname === "/api/library") {
      sendJson(res, 200, libraryPayload());
      return;
    }
    if (pathname.startsWith("/api/works/") && pathname.endsWith("/segments")) {
      const workId = decodeURIComponent(pathname.replace("/api/works/", "").replace("/segments", "").replace(/^\/+|\/+$/g, ""));
      const payload = segmentsPayload(workId);
      sendJson(res, payload.ok ? 200 : 404, payload);
      return;
    }
    if (pathname === "/api/import/dry-run") {
      if (req.method !== "POST") {
        sendJson(res, 405, { ok: false, error: "Method not allowed" });
        return;
      }
      sendJson(res, 200, importDryRun());
      return;
    }
    if (pathname === "/api/progress/dry-run") {
      if (req.method !== "POST") {
        sendJson(res, 405, { ok: false, error: "Method not allowed" });
        return;
      }
      const payload = progressDryRun(await readJsonBody(req));
      sendJson(res, payload.ok ? 200 : 400, payload);
      return;
    }
    if (pathname === "/api/annotations/dry-run") {
      if (req.method !== "POST") {
        sendJson(res, 405, { ok: false, error: "Method not allowed" });
        return;
      }
      const payload = annotationDryRun(await readJsonBody(req));
      sendJson(res, payload.ok ? 200 : 400, payload);
      return;
    }

    serveStatic(res, pathname);
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
  }
}

const server = http.createServer(handle);

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    console.log(`Reading Suite running at http://${HOST}:${PORT}`);
  });
}

module.exports = { handle, server };
