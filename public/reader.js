const params = new URLSearchParams(window.location.search);
const workId = params.get("work_id") || "";

const state = {
  work: null,
  segments: [],
  activePosition: 0
};

const els = {
  source: document.querySelector("#reader-source"),
  title: document.querySelector("#reader-title"),
  status: document.querySelector("#reader-status"),
  segments: document.querySelector("#segments"),
  saveProgress: document.querySelector("#save-progress"),
  note: document.querySelector("#note-button")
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

function renderSegments() {
  els.segments.innerHTML = "";
  state.segments.forEach((segment) => {
    const section = document.createElement("section");
    const marker = document.createElement("button");
    const p = document.createElement("p");

    section.className = `segment${state.activePosition === segment.position ? " is-active" : ""}`;
    marker.type = "button";
    marker.textContent = String(segment.position + 1).padStart(2, "0");
    marker.addEventListener("click", () => {
      state.activePosition = segment.position;
      renderSegments();
      saveProgress({ silent: true });
    });
    p.textContent = segment.excerpt;
    section.append(marker, p);
    els.segments.appendChild(section);
  });
}

async function loadReader() {
  if (!workId) {
    setStatus("Missing work id.", true);
    return;
  }

  try {
    const payload = await api(`/api/works/${encodeURIComponent(workId)}/segments`);

    state.work = payload.data.work;
    state.segments = payload.data.segments || [];
    els.source.textContent = [state.work.source_id, state.work.work_type, state.work.rights?.full_text_storage].filter(Boolean).join(" / ");
    els.title.textContent = state.work.title;
    setStatus(`${state.segments.length} stable segments.`);
    renderSegments();
  } catch (err) {
    setStatus(err instanceof Error ? err.message : String(err), true);
  }
}

async function saveProgress({ silent = false } = {}) {
  if (!state.work) {
    return;
  }

  try {
    const segment = state.segments.find((item) => item.position === state.activePosition);
    const payload = await api("/api/progress/dry-run", {
      method: "POST",
      body: JSON.stringify({
        work_id: state.work.id,
        segment_id: segment?.id || "",
        position: state.activePosition,
        percent_complete: state.segments.length ? (state.activePosition + 1) / state.segments.length : 0
      })
    });

    if (!silent) {
      setStatus(`Progress patch ready: ${payload.data.progress.position + 1}.`);
    }
  } catch (err) {
    if (!silent) {
      setStatus(err instanceof Error ? err.message : String(err), true);
    }
  }
}

async function createNote() {
  if (!state.work) {
    return;
  }

  const segment = state.segments.find((item) => item.position === state.activePosition);
  const text = window.prompt("Note");

  if (!text) {
    return;
  }

  try {
    await api("/api/annotations/dry-run", {
      method: "POST",
      body: JSON.stringify({
        work_id: state.work.id,
        segment_id: segment?.id || "",
        text
      })
    });
    setStatus("Annotation patch ready.");
  } catch (err) {
    setStatus(err instanceof Error ? err.message : String(err), true);
  }
}

els.saveProgress.addEventListener("click", () => saveProgress());
els.note.addEventListener("click", createNote);
loadReader();
