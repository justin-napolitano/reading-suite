const state = {
  works: [],
  selectedWork: null
};

const els = {
  dryRun: document.querySelector("#dry-run-button"),
  status: document.querySelector("#status"),
  count: document.querySelector("#count"),
  list: document.querySelector("#work-list"),
  readerSource: document.querySelector("#reader-source"),
  readerTitle: document.querySelector("#reader-title"),
  segments: document.querySelector("#segments")
};

function setStatus(message, isError = false) {
  els.status.textContent = message;
  els.status.classList.toggle("error", isError);
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(options.headers || {})
    }
  });
  const payload = await response.json();

  if (!response.ok || payload.ok === false) {
    const blocker = Array.isArray(payload.blockers) ? payload.blockers[0] : null;
    throw new Error(blocker?.message || blocker?.code || payload.error || "Request failed.");
  }

  return payload;
}

function renderWorks() {
  els.list.innerHTML = "";
  state.works.forEach((work) => {
    const li = document.createElement("li");
    const button = document.createElement("button");
    const title = document.createElement("strong");
    const meta = document.createElement("span");

    button.type = "button";
    button.className = state.selectedWork?.id === work.id ? "is-active" : "";
    title.textContent = work.title;
    meta.textContent = [work.creator, work.work_type, `${work.segment_count} segments`].filter(Boolean).join(" / ");
    button.append(title, meta);
    button.addEventListener("click", () => loadSegments(work.id));
    li.appendChild(button);
    els.list.appendChild(li);
  });
}

async function loadLibrary() {
  try {
    const payload = await api("/api/library");

    state.works = payload.data?.works || [];
    els.count.textContent = `${state.works.length} works`;
    setStatus("Library loaded.");
    renderWorks();
    if (state.works[0]) {
      loadSegments(state.works[0].id);
    }
  } catch (err) {
    setStatus(err instanceof Error ? err.message : String(err), true);
  }
}

async function loadSegments(workId) {
  try {
    const payload = await api(`/api/works/${encodeURIComponent(workId)}/segments`);
    const work = payload.data.work;
    const segments = payload.data.segments || [];

    state.selectedWork = work;
    renderWorks();
    els.readerSource.textContent = [work.source_id, work.work_type, work.rights?.full_text_storage].filter(Boolean).join(" / ");
    els.readerTitle.textContent = work.title;
    els.segments.innerHTML = "";
    segments.forEach((segment) => {
      const section = document.createElement("section");
      const marker = document.createElement("span");
      const p = document.createElement("p");

      section.className = "segment";
      marker.textContent = String(segment.position + 1).padStart(2, "0");
      p.textContent = segment.excerpt;
      section.append(marker, p);
      els.segments.appendChild(section);
    });
    setStatus(`${segments.length} stable segments ready.`);
  } catch (err) {
    setStatus(err instanceof Error ? err.message : String(err), true);
  }
}

async function dryRunImport() {
  els.dryRun.disabled = true;
  setStatus("Building dry-run graph patch...");

  try {
    const payload = await api("/api/import/dry-run", { method: "POST" });
    const counts = payload.data?.counts || {};

    setStatus(`Dry run ready: ${counts.sources || 0} sources, ${counts.works || 0} works, ${counts.segments || 0} segments.`);
  } catch (err) {
    setStatus(err instanceof Error ? err.message : String(err), true);
  } finally {
    els.dryRun.disabled = false;
  }
}

els.dryRun.addEventListener("click", dryRunImport);
loadLibrary();
