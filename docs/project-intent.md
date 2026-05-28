# Project Intent

Reading Suite is the long-form counterpart to News Reader.

News Reader is for fast intake and triage. Reading Suite is for durable reading: books, PDFs, essays, reports, chapters,
passages, highlights, and notes. The two tools should remain separate products while sharing Life Graph / Intel Graph as
the source of truth.

## Principles

- API first.
- Metadata and rights before text storage.
- Stable segment identity.
- Idempotent graph patches.
- Human-readable reading UI.
- No LLM summary before the user has a source-aware reading path.

## Future Nodes

- Gutenberg feed/catalog importer.
- Gutenberg text fetcher with polite robot policy.
- PDF upload and text extraction.
- Durable Life Graph apply endpoints for segments, progress, and annotations.
- Focus reading mode.
- Review/deck reading mode for saved long-form queue.
- Claim/topic/entity extraction after notes and highlights are working.
