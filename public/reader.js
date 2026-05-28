const params = new URLSearchParams(window.location.search);
const workId = params.get("work_id") || "";
const PROGRESS_KEY = `reading-suite:progress:${workId}`;

const state = {
  work: null,
  segments: [],
  activePosition: 0,
  hasProgress: false,
  view: "chapters"
};

const els = {
  source: document.querySelector("#reader-source"),
  title: document.querySelector("#reader-title"),
  status: document.querySelector("#reader-status"),
  chapters: document.querySelector("#chapters"),
  segments: document.querySelector("#segments"),
  chapterView: document.querySelector("#chapter-view"),
  readingView: document.querySelector("#reading-view"),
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

function readLocalProgress() {
  try {
    const progress = JSON.parse(window.localStorage.getItem(PROGRESS_KEY) || "null");

    if (!progress || !Number.isInteger(progress.position)) {
      return null;
    }

    return progress;
  } catch (_err) {
    return null;
  }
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

function headingForSegment(segment) {
  if (segment.title) {
    return segment.title;
  }

  const excerpt = String(segment.excerpt || "").trim();

  return excerpt.length > 82 ? `${excerpt.slice(0, 82).trim()}...` : excerpt;
}

function renderChapters() {
  els.chapters.innerHTML = "";
  state.segments.forEach((segment) => {
    const button = document.createElement("button");
    const marker = document.createElement("span");
    const title = document.createElement("strong");

    button.type = "button";
    button.className = state.activePosition === segment.position ? "is-active" : "";
    marker.textContent = String(segment.position + 1).padStart(2, "0");
    title.textContent = headingForSegment(segment);
    button.append(marker, title);
    button.addEventListener("click", () => {
      state.activePosition = segment.position;
      state.view = "reading";
      renderReader();
      scrollActiveSegmentIntoView();
      saveProgress({ silent: true });
    });
    els.chapters.appendChild(button);
  });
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
      state.view = "reading";
      renderReader();
      saveProgress({ silent: true });
    });
    p.textContent = segment.excerpt;
    section.append(marker, p);
    els.segments.appendChild(section);
  });
}

function scrollActiveSegmentIntoView() {
  window.requestAnimationFrame(() => {
    const active = els.segments.querySelector(".segment.is-active");

    active?.scrollIntoView({ block: "center" });
  });
}

function renderReader() {
  const isChapters = state.view === "chapters";

  els.chapters.hidden = !isChapters;
  els.segments.hidden = isChapters;
  els.chapterView.classList.toggle("is-active", isChapters);
  els.readingView.classList.toggle("is-active", !isChapters);
  renderChapters();
  renderSegments();
  if (!isChapters) {
    scrollActiveSegmentIntoView();
  }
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
    const progress = readLocalProgress();

    if (progress) {
      state.hasProgress = true;
      state.activePosition = Math.min(progress.position, Math.max(0, state.segments.length - 1));
      state.view = "reading";
    }
    els.source.textContent = [state.work.source_id, state.work.work_type, state.work.rights?.full_text_storage].filter(Boolean).join(" / ");
    els.title.textContent = state.work.title;
    setStatus(
      progress
        ? `Resumed at segment ${state.activePosition + 1} of ${state.segments.length}.`
        : `${state.segments.length} stable segments. Choose a chapter to begin.`
    );
    renderReader();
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

els.chapterView.addEventListener("click", () => {
  state.view = "chapters";
  renderReader();
  setStatus("Chapter view.");
});
els.readingView.addEventListener("click", () => {
  state.view = "reading";
  renderReader();
  setStatus(`Reading at segment ${state.activePosition + 1}.`);
});
els.saveProgress.addEventListener("click", () => saveProgress());
els.note.addEventListener("click", createNote);
loadReader();
