const params = new URLSearchParams(window.location.search);
const workId = params.get("work_id") || "";
const forceChapterView = params.get("view") === "chapters";
const PROGRESS_KEY = `reading-suite:progress:${workId}`;

const state = {
  work: null,
  segments: []
};

const els = {
  source: document.querySelector("#reader-source"),
  title: document.querySelector("#reader-title"),
  status: document.querySelector("#reader-status"),
  chapters: document.querySelector("#chapters"),
  continueLink: document.querySelector("#continue-link")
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

function sectionHref(position) {
  return `/section.html?work_id=${encodeURIComponent(workId)}&position=${encodeURIComponent(String(position))}`;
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
    const link = document.createElement("a");
    const marker = document.createElement("span");
    const title = document.createElement("strong");

    link.href = sectionHref(segment.position);
    marker.textContent = String(segment.position + 1).padStart(2, "0");
    title.textContent = headingForSegment(segment);
    link.append(marker, title);
    els.chapters.appendChild(link);
  });
}

async function loadReader() {
  if (!workId) {
    setStatus("Missing work id.", true);
    return;
  }

  try {
    const payload = await api(`/api/works/${encodeURIComponent(workId)}/segments`);
    const progress = readLocalProgress();

    state.work = payload.data.work;
    state.segments = payload.data.segments || [];
    els.source.textContent = [state.work.source_id, state.work.work_type, state.work.rights?.full_text_storage].filter(Boolean).join(" / ");
    els.title.textContent = state.work.title;

    let resumePosition = null;
    if (progress) {
      resumePosition = Math.min(progress.position, Math.max(0, state.segments.length - 1));

      els.continueLink.href = sectionHref(resumePosition);
      els.continueLink.hidden = false;

      if (!forceChapterView) {
        window.location.replace(sectionHref(resumePosition));
        return;
      }
    }

    setStatus(resumePosition !== null ? `Saved at section ${resumePosition + 1}. Choose any section.` : `${state.segments.length} stable sections. Choose one to begin.`);
    renderChapters();
  } catch (err) {
    setStatus(err instanceof Error ? err.message : String(err), true);
  }
}

loadReader();
