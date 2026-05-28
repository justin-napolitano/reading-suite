# Reading Suite

Reading Suite is a long-form intake tool for books, PDFs, essays, reports, and other durable reading material.

It is separate from News Reader on purpose. News Reader handles fast-moving feeds. Reading Suite handles segmented reading,
progress, notes, highlights, and later claim/topic extraction. Both tools should write to the same Life Graph / Intel Graph
through idempotent APIs.

## Current Scope

- Local API-first reader prototype.
- Metadata-first library records.
- Stable segmentation contracts.
- Dry-run graph patches for imports, progress, and annotations.
- Proposed Life Graph migration for durable reading progress.
- Gutenberg-ready source policy.
- PDF metadata policy, with extraction/apply intentionally deferred.

## Run

```bash
npm run dev
```

Open `http://127.0.0.1:4215`.

The root page is the library/front page. Each work opens in a separate reader page:

```text
/reader.html?work_id=gutenberg-84
```

## API

- `GET /api/health`
- `GET /api/contracts`
- `GET /api/library`
- `GET /api/works/{work_id}/segments`
- `POST /api/import/dry-run`
- `POST /api/progress/dry-run`
- `POST /api/annotations/dry-run`

All mutation-like endpoints are dry-run only in this first slice. They return idempotent graph patches for review.

## Life Graph

Proposed migration:

- `integrations/life-graph/migrations/016_intel_reading_suite_progress.sql`

This repo does not apply the migration directly. Vendor it into `jnap-life-graph`, review it, then run the Life Graph
migrator from that repo.

## Checks

```bash
npm run smoke
```
