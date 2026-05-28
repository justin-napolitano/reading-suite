# Research Notes: Long-Form Reading

Reading Suite should not copy News Reader's feed semantics. Books and PDFs are long-form works that need durable segment
identity, progress, notes, and rights policy.

## Findings

- Gutenberg automation should follow Project Gutenberg's robot, feed, and catalog guidance, not uncontrolled scraping
  (`bib-project-gutenberg-robot-access`, `bib-project-gutenberg-feeds`).
- Gutenberg rights are not simply "free everywhere"; the system needs license and jurisdiction metadata
  (`bib-project-gutenberg-license`, `bib-project-gutenberg-terms`).
- Notes and highlights should follow the Web Annotation model so the graph can carry target selectors and motivations
  (`bib-w3c-web-annotation`).
- PDFs should start metadata-first. Rendering/extraction can use PDF.js later, but extraction quality and rights make it a
  separate implementation node (`bib-pdfjs`).

## Design Decision

The first repo slice provides:

- an API-first long-form reader shell
- source/work/segment contracts
- dry-run graph patches only
- a Life Graph migration proposal for reading progress

It intentionally does not:

- crawl Gutenberg broadly
- store copyrighted PDF full text
- apply graph mutations
- generate LLM summaries
