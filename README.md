# Why Is That Border There?

A map of every US state border, split into segments you can click, with the story of why each line is where it is: the treaties, acts, charters, court cases and surveys behind it.

## Running it

```sh
npm install
npm run dev      # build the map data and start the local site
npm run check    # check the research files
npm run build    # production build
```

## What's in it

- `data/borders/*.json`: one record per border segment, with a summary, bullet points, linked agreements and sources.
- `data/agreements.json`: the treaties, acts, charters, court cases and surveys.
- `data/quotes.json`: passages from books, shown on a segment only when they match the documents.
- `RESEARCH.md`: open questions, and places where a book and the documents disagree.
- `CONTEXT.md`: decisions made while building.

## How this was made

The map and research were built with Claude (Anthropic's AI model) in Claude Code. The data is checked by hand against primary documents, chapter by chapter alongside Mark Stein's *How the States Got Their Shapes*.

### Tokens used

<!-- token-usage:start -->
As of 2026-12-22 (sessions from 2026-12-16): 1,318 responses from Claude, including 10 background research agents.

| | Tokens |
|---|---|
| Written by Claude (output) | 1.3 million |
| Conversation context written to the cache | 6.7 million |
| Conversation context reread from the cache | 201.5 million |
| New input, not cached | 3,040 |
| **Total processed** | **209.6 million** |

Models (responses): claude-opus-5-5 (1,314), claude-haiku-5-5 (4).
<!-- token-usage:end -->

Every response rereads the whole conversation, most of it from a cache, so "reread from the cache" is by far the largest number. The figures come from Claude Code's local session transcripts and are updated with `npm run tokens`.
