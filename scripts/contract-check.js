const fs = require("fs");
const path = require("path");
const { importDryRun, loadLibrary, progressDryRun, segmentRecords } = require("../src/reading-graph");

const ROOT = path.join(__dirname, "..");
const CONTRACT_DIR = path.join(ROOT, "contracts");

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function main() {
  const contracts = fs.readdirSync(CONTRACT_DIR).filter((file) => file.endsWith(".schema.json"));

  assert(contracts.length >= 6, "expected reading contract schemas");
  contracts.forEach((file) => {
    const schema = readJson(path.join(CONTRACT_DIR, file));

    assert(schema.$id, `${file} missing $id`);
    assert(schema.title, `${file} missing title`);
    assert(schema.type === "object", `${file} must describe an object`);
  });

  const library = loadLibrary();

  assert(library.sources.length >= 2, "expected at least two sources");
  assert(library.works.length >= 2, "expected at least two works");
  library.works.forEach((work) => {
    const segments = segmentRecords(work);

    assert(work.rights, `${work.id} missing rights metadata`);
    assert(segments.length >= 1, `${work.id} did not segment`);
    assert(segments[0].source_hash, `${work.id} segment missing source hash`);
  });

  const dryRun = importDryRun();

  assert(dryRun.ok, "import dry run failed");
  assert(dryRun.data.graph_patch.mode === "dry_run", "import graph patch must be dry-run");
  assert(dryRun.data.graph_patch.idempotency_key, "import graph patch missing idempotency key");

  const progress = progressDryRun({ work_id: library.works[0].id, position: 1 });

  assert(progress.ok, "progress dry run failed");
  assert(progress.data.progress.idempotency_key, "progress missing idempotency key");

  console.log(JSON.stringify({ ok: true, checked: ["contracts", "library", "segments", "dry_run"], contract_count: contracts.length }, null, 2));
}

main();
