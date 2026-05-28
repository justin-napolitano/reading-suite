const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const LIBRARY_PATH = path.join(ROOT, "data", "library.json");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function stableJson(value) {
  if (Array.isArray(value)) {
    return `[${value.map(stableJson).join(",")}]`;
  }
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function stableHash(value) {
  return crypto.createHash("sha256").update(typeof value === "string" ? value : stableJson(value)).digest("hex");
}

function graphId(kind, parts) {
  return `${kind}.${stableHash(parts.filter(Boolean).join(":")).slice(0, 24)}`;
}

function loadLibrary() {
  return readJson(LIBRARY_PATH);
}

function sourceRecord(source) {
  const record = {
    ...source,
    kind: "source",
    provenance: {
      sources: [{ type: "repo_local", source: "data/library.json" }]
    }
  };

  record.source_hash = stableHash(record);
  return record;
}

function workRecord(work) {
  const record = {
    ...work,
    kind: "work",
    provenance: {
      sources: [{ type: "repo_local", source: "data/library.json" }]
    }
  };

  record.source_hash = stableHash(record);
  return record;
}

function fixtureText(work) {
  if (!work.fixture_text_path) {
    return "";
  }

  const filePath = path.join(ROOT, work.fixture_text_path);

  return fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
}

function splitSegments(text) {
  return String(text || "")
    .split(/\n{2,}/)
    .map((segment) => segment.trim())
    .filter(Boolean);
}

function segmentRecords(work) {
  const paragraphs = splitSegments(fixtureText(work));

  return paragraphs.map((excerpt, index) => {
    const segment = {
      id: graphId("segment", [work.id, String(index), stableHash(excerpt).slice(0, 16)]),
      kind: "work_segment",
      work_id: work.id,
      segment_type: index === 0 && excerpt.length < 120 ? "section" : "paragraph",
      position: index,
      title: index === 0 && excerpt.length < 120 ? excerpt : "",
      excerpt,
      selector: {
        type: "TextPositionSelector",
        position: index
      },
      rights: work.rights || {},
      payload: {
        source_text_policy: work.rights?.full_text_storage || "metadata_only_by_default"
      }
    };

    segment.source_hash = stableHash(segment);
    return segment;
  });
}

function allSegments() {
  const library = loadLibrary();

  return library.works.flatMap(segmentRecords);
}

function importDryRun() {
  const library = loadLibrary();
  const sources = library.sources.map(sourceRecord);
  const works = library.works.map(workRecord);
  const segments = library.works.flatMap(segmentRecords);
  const operations = [
    ...sources.map((source) => ({ op: "upsert", object_kind: "source", object_id: source.id, payload: source })),
    ...works.map((work) => ({ op: "upsert", object_kind: "work", object_id: work.id, payload: work })),
    ...segments.map((segment) => ({
      op: "upsert",
      object_kind: "work_segment",
      object_id: segment.id,
      payload: segment
    }))
  ];
  const idempotencyKey = `reading-suite.import:${stableHash(operations.map((item) => item.object_id))}`;

  return {
    ok: true,
    command: "reading.import.dry_run",
    data: {
      graph_patch: {
        kind: "graph_patch",
        id: graphId("graph_patch", [idempotencyKey]),
        mode: "dry_run",
        idempotency_key: idempotencyKey,
        operations
      },
      counts: {
        sources: sources.length,
        works: works.length,
        segments: segments.length
      }
    },
    blockers: []
  };
}

function progressDryRun(input = {}) {
  const workId = String(input.work_id || input.workId || "").trim();
  const segmentId = String(input.segment_id || input.segmentId || "").trim();
  const actorId = String(input.actor_id || input.actorId || "user:default").trim();
  const position = Number.parseInt(input.position ?? "0", 10);
  const progressState = String(input.progress_state || input.progressState || "reading").trim();
  const blockers = [];

  if (!workId) {
    blockers.push({ code: "reading_work_id_required" });
  }
  if (!Number.isInteger(position) || position < 0) {
    blockers.push({ code: "reading_position_invalid" });
  }

  const progress = {
    id: graphId("reading_progress", [workId, actorId]),
    work_id: workId,
    actor_id: actorId,
    segment_id: segmentId,
    position,
    progress_state: progressState,
    percent_complete: typeof input.percent_complete === "number" ? input.percent_complete : null,
    locator: input.locator && typeof input.locator === "object" ? input.locator : {},
    idempotency_key: `reading-progress:${workId}:${actorId}:${position}:${progressState}`
  };
  progress.source_hash = stableHash(progress);

  return {
    ok: blockers.length === 0,
    command: "reading.progress.dry_run",
    data: {
      progress,
      graph_patch: {
        kind: "graph_patch",
        id: graphId("graph_patch", [progress.id, progress.idempotency_key]),
        mode: "dry_run",
        idempotency_key: progress.idempotency_key,
        operations: [{ op: "upsert", object_kind: "reading_progress", object_id: progress.id, payload: progress }]
      }
    },
    blockers
  };
}

function annotationDryRun(input = {}) {
  const workId = String(input.work_id || input.workId || "").trim();
  const segmentId = String(input.segment_id || input.segmentId || "").trim();
  const motivation = String(input.motivation || "commenting").trim();
  const text = String(input.text || "").trim();
  const blockers = [];

  if (!workId) {
    blockers.push({ code: "reading_work_id_required" });
  }
  if (!text) {
    blockers.push({ code: "reading_annotation_text_required" });
  }

  const annotation = {
    id: graphId("annotation", [workId, segmentId, motivation, text]),
    type: "Annotation",
    motivation,
    body: {
      type: "TextualBody",
      value: text,
      format: "text/plain"
    },
    target: {
      source: workId,
      selector: segmentId ? { type: "FragmentSelector", value: segmentId } : {}
    },
    idempotency_key: `reading-annotation:${stableHash([workId, segmentId, motivation, text]).slice(0, 32)}`
  };
  annotation.source_hash = stableHash(annotation);

  return {
    ok: blockers.length === 0,
    command: "reading.annotation.dry_run",
    data: {
      annotation,
      graph_patch: {
        kind: "graph_patch",
        id: graphId("graph_patch", [annotation.id, annotation.idempotency_key]),
        mode: "dry_run",
        idempotency_key: annotation.idempotency_key,
        operations: [{ op: "upsert", object_kind: "annotation", object_id: annotation.id, payload: annotation }]
      }
    },
    blockers
  };
}

module.exports = {
  allSegments,
  annotationDryRun,
  graphId,
  importDryRun,
  loadLibrary,
  progressDryRun,
  segmentRecords,
  stableHash
};
