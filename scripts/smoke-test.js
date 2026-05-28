const { spawn } = require("child_process");

const PORT = "4225";
const BASE_URL = `http://127.0.0.1:${PORT}`;
const server = spawn(process.execPath, ["server.js"], {
  cwd: process.cwd(),
  env: { ...process.env, PORT },
  stdio: ["ignore", "pipe", "pipe"]
});

let output = "";

server.stdout.on("data", (chunk) => {
  output += chunk.toString();
});

server.stderr.on("data", (chunk) => {
  output += chunk.toString();
});

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function json(path, options = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(options.headers || {})
    }
  });
  const payload = await response.json();

  assert(response.ok, `${path} failed with ${response.status}`);
  return payload;
}

async function text(path) {
  const response = await fetch(`${BASE_URL}${path}`);
  const body = await response.text();

  assert(response.ok, `${path} failed with ${response.status}`);
  return body;
}

async function main() {
  await wait(400);

  const home = await text("/");

  assert(home.includes("Reading Suite"), "home did not render");
  assert(home.includes("/app.js"), "home missing app script");
  assert(!home.includes("id=\"segments\""), "home should not render the reader pane");

  const health = await json("/api/health");

  assert(health.ok, "health failed");

  const contracts = await json("/api/contracts");

  assert(contracts.data.count >= 6, "contracts endpoint returned too few contracts");

  const library = await json("/api/library");

  assert(library.data.works.length >= 2, "library endpoint returned too few works");

  const segments = await json(`/api/works/${encodeURIComponent(library.data.works[0].id)}/segments`);

  assert(segments.data.segments.length >= 1, "segments endpoint returned no segments");

  const reader = await text(`/reader.html?work_id=${encodeURIComponent(library.data.works[0].id)}`);

  assert(reader.includes("Reader / Reading Suite"), "reader page did not render");
  assert(reader.includes("/reader.js"), "reader page missing script");
  assert(reader.includes("id=\"chapters\""), "reader page should render the chapter view");
  assert(reader.includes("id=\"continue-link\""), "reader page should expose resume link");

  const section = await text(`/section.html?work_id=${encodeURIComponent(library.data.works[0].id)}&position=0`);

  assert(section.includes("Section / Reading Suite"), "section page did not render");
  assert(section.includes("/section.js"), "section page missing script");
  assert(section.includes("id=\"section-body\""), "section page should render the focused section body");
  assert(section.includes("id=\"next-section\""), "section page should expose section navigation");

  const importPatch = await json("/api/import/dry-run", { method: "POST" });

  assert(importPatch.data.graph_patch.mode === "dry_run", "import dry run did not return dry-run graph patch");

  const progress = await json("/api/progress/dry-run", {
    method: "POST",
    body: JSON.stringify({ work_id: library.data.works[0].id, position: 1 })
  });

  assert(progress.data.graph_patch.operations[0].object_kind === "reading_progress", "progress patch invalid");

  const annotation = await json("/api/annotations/dry-run", {
    method: "POST",
    body: JSON.stringify({ work_id: library.data.works[0].id, segment_id: segments.data.segments[0].id, text: "Important." })
  });

  assert(annotation.data.annotation.type === "Annotation", "annotation did not use Web Annotation shape");

  console.log(JSON.stringify({ ok: true, checked: ["home", "reader", "section", "health", "contracts", "library", "segments", "dry_run", "progress", "annotation"] }, null, 2));
}

main()
  .catch((err) => {
    console.error(output);
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => {
    server.kill();
  });
