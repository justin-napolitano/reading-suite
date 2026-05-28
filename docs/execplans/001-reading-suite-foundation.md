# 001 Reading Suite Foundation

## Intent

Create an API-first long-form reading tool that can later ingest Gutenberg books, local PDFs, essays, and reports into Life
Graph with stable segmentation, progress, notes, and rights metadata.

## Scope

- New `reading-suite` repo.
- Local Node server with no runtime dependencies.
- Seed library with one Gutenberg work and one local PDF placeholder.
- Separate library front page, work contents route, and focused section reader route.
- Stable segmentation into paragraph-like `work_segment` objects.
- Dry-run import graph patches.
- Dry-run reading progress patches.
- Dry-run annotation patches using a W3C Web Annotation-compatible shape.
- Proposed Life Graph migration for `intel_graph.reading_progress`.
- Smoke test and contract check.

## Research Backing

- Gutenberg robot access and feeds: `bib-project-gutenberg-robot-access`, `bib-project-gutenberg-feeds`.
- Gutenberg license/rights caution: `bib-project-gutenberg-license`, `bib-project-gutenberg-terms`.
- Annotation shape: `bib-w3c-web-annotation`.
- PDF extraction deferred: `bib-pdfjs`.

## API Contract

- `GET /api/health`
- `GET /api/contracts`
- `GET /api/library`
- `GET /api/works/{work_id}/segments`
- `POST /api/import/dry-run`
- `POST /api/progress/dry-run`
- `POST /api/annotations/dry-run`

## Stop Conditions

- Any endpoint attempts to write directly to Life Graph.
- Any fixture stores copyrighted full text without explicit rights.
- Segment IDs change for the same input text.
- Progress or annotation patches lack idempotency keys.

## Validation

```bash
npm run smoke
```
