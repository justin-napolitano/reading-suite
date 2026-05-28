const params = new URLSearchParams(window.location.search);
const workId = params.get("work_id") || "";
const requestedPosition = Number.parseInt(params.get("position") || "0", 10);
const PROGRESS_KEY = `reading-suite:progress:${workId}`;

const state = {
  work: null,
  segments: [],
  activePosition: Number.isFinite(requestedPosition) && requestedPosition >= 0 ? requestedPosition : 0
};

const els = {
  chapters: document.querySelector("#chapters-link"),
  source: document.querySelector("#section-source"),
  title: document.querySelector("#section-title"),
  status: document.querySelector("#section-status"),
  body: document.querySelector("#section-body"),
  previous: document.querySelector("#previous-section"),
  next: document.querySelector("#next-section"),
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

function writeLocalProgress(position) {
  try {
    window.localStorage.setItem(
      PROGRESS_KEY,
      JSON.stringify({
        work_id: workId,
        position,
        saved_at: new Date().toISOString()
      })
    );
  } catch (_err) {
    // Local progress is an enhancement until graph apply is wired.
  }
}

function sectionHref(position) {
  return `/section.html?work_id=${encodeURIComponent(workId)}&position=${encodeURIComponent(String(position))}`;
}

function chaptersHref() {
  return `/reader.html?work_id=${encodeURIComponent(workId)}&view=chapters`;
}

function activeSegment() {
  return state.segments.find((segment) => segment.position === state.activePosition) || state.segments[0] || null;
}

function segmentTitle(segment) {
  if (!segment) {
    return "Section";
  }
  if (segment.title) {
    return segment.title;
  }

  return `Section ${segment.position + 1}`;
}

function renderSection() {
  const segment = activeSegment();

  if (!segment) {
    setStatus("No section found.", true);
    return;
  }

  els.chapters.href = chaptersHref();
  els.title.textContent = segmentTitle(segment);
  els.body.innerHTML = "";
  const marker = document.createElement("span");
  const paragraph = document.createElement("p");

  marker.textContent = String(segment.position + 1).padStart(2, "0");
  paragraph.textContent = segment.excerpt;
  els.body.append(marker, paragraph);
  els.previous.disabled = segment.position <= 0;
  els.next.disabled = segment.position >= state.segments.length - 1;
  setStatus(`${segment.position + 1} of ${state.segments.length}.`);
}

async function saveProgress({ silent = false } = {}) {
  if (!state.work) {
    return;
  }

  try {
    const segment = activeSegment();
    const payload = await api("/api/progress/dry-run", {
      method: "POST",
      body: JSON.stringify({
        work_id: state.work.id,
        segment_id: segment?.id || "",
        position: state.activePosition,
        percent_complete: state.segments.length ? (state.activePosition + 1) / state.segments.length : 0
      })
    });

    writeLocalProgress(state.activePosition);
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

  const segment = activeSegment();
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

function move(delta) {
  const nextPosition = Math.max(0, Math.min(state.activePosition + delta, state.segments.length - 1));

  if (nextPosition === state.activePosition) {
    return;
  }

  window.location.href = sectionHref(nextPosition);
}

async function loadSection() {
  if (!workId) {
    setStatus("Missing work id.", true);
    return;
  }

  try {
    const payload = await api(`/api/works/${encodeURIComponent(workId)}/segments`);

    state.work = payload.data.work;
    state.segments = payload.data.segments || [];
    state.activePosition = Math.min(state.activePosition, Math.max(0, state.segments.length - 1));
    els.source.textContent = [state.work.title, state.work.source_id, state.work.rights?.full_text_storage].filter(Boolean).join(" / ");
    renderSection();
    saveProgress({ silent: true });
  } catch (err) {
    setStatus(err instanceof Error ? err.message : String(err), true);
  }
}

els.previous.addEventListener("click", () => move(-1));
els.next.addEventListener("click", () => move(1));
els.saveProgress.addEventListener("click", () => saveProgress());
els.note.addEventListener("click", createNote);
window.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") {
    move(-1);
  } else if (event.key === "ArrowRight") {
    move(1);
  }
});
loadSection();
