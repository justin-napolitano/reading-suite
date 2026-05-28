const state = {
  works: []
};

const els = {
  dryRun: document.querySelector("#dry-run-button"),
  status: document.querySelector("#status"),
  count: document.querySelector("#count"),
  list: document.querySelector("#work-list")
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
    const link = document.createElement("a");
    const title = document.createElement("strong");
    const meta = document.createElement("span");
    const summary = document.createElement("p");

    link.href = `/reader.html?work_id=${encodeURIComponent(work.id)}`;
    link.className = "work-card";
    title.textContent = work.title;
    meta.textContent = [work.creator, work.work_type, `${work.segment_count} segments`].filter(Boolean).join(" / ");
    summary.textContent = [work.source_id, work.rights?.full_text_storage].filter(Boolean).join(" / ");
    link.append(meta, title, summary);
    li.appendChild(link);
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
