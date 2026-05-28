# Bibliography

## `bib-project-gutenberg-robot-access`

- Source: Project Gutenberg, "Information About Robot Access to our Pages"
- URL: https://www.gutenberg.org/policy/robot_access.html
- Evidence level: official-doc
- Relevance: Automated access should use Gutenberg-approved robot, harvest, feed, catalog, or mirror paths. The first
  Reading Suite slice is metadata-first and avoids broad uncontrolled crawling.

## `bib-project-gutenberg-license`

- Source: Project Gutenberg, "The Project Gutenberg License"
- URL: https://www.gutenberg.org/policy/license
- Evidence level: official-doc
- Relevance: Gutenberg texts combine work text not restricted by U.S. copyright law with Gutenberg trademark/license
  terms. Reading Suite must carry rights metadata before storing or redistributing full text.

## `bib-project-gutenberg-terms`

- Source: Project Gutenberg, "Terms of Use"
- URL: https://www.gutenberg.org/policy/terms_of_use.html
- Evidence level: official-doc
- Relevance: The terms warn non-U.S. users to check local copyright law. Reading Suite therefore records a jurisdiction
  note on Gutenberg works instead of treating public-domain status as globally universal.

## `bib-project-gutenberg-feeds`

- Source: Project Gutenberg, "Feeds of new eBooks"
- URL: https://www.gutenberg.org/ebooks/feeds.html
- Evidence level: official-doc
- Relevance: Gutenberg exposes RSS feeds for newly added books. A later scheduled ingestion node can use feeds before
  adding richer catalog lookup.

## `bib-w3c-web-annotation`

- Source: W3C Recommendation, "Web Annotation Data Model"
- URL: https://www.w3.org/TR/annotation-model/
- Evidence level: standard
- Relevance: Notes and highlights should be modeled as annotations with body, target, selector, and motivation so they
  can interoperate with other graph and reading systems.

## `bib-pdfjs`

- Source: Mozilla PDF.js project
- URL: https://github.com/mozilla/pdf.js
- Evidence level: implementation
- Relevance: PDF.js is the likely browser-compatible path for future PDF rendering and text extraction, but PDF extraction
  is deferred because quality varies and rights metadata must be explicit first.
