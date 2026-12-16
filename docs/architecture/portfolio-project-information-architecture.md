# Portfolio project information architecture

- Status: In review (documentation only)
- Decision: JCR-119
- Implemented baseline: [PR #38](https://github.com/jasontsemf/jasontsemf.github.io/pull/38), merged to `dev` at `a448700`
- Implementation follow-up: JCR-114
- Last updated: 2026-12-16

## Discovery behavior

The site has two views of one Astro `projects` collection, not two exclusive sets of projects. Selected projects also appear in All projects. Whether a project appears in discovery is separate from whether its existing detail URL works.

| Entry point | Current behavior |
| --- | --- |
| Global **Projects** navigation | Opens `/projects.html`. All projects is not a separate global navigation item. |
| **Selected projects** (`/projects.html`) | Curated, editorial order with a hard cap of three entries. Hapiko/Stickerbox leads, followed by Neuma and Cat.AI. The header links to All projects. |
| **All projects** (`/all-projects.html`) | A single list of 11 projects. Defaults to newest first, offers oldest first, and filters by discipline: Embedded & electronics, Physical design, and Interactive. There are no public groups by age or work context. The header links back to Selected projects. |

Both views keep visible project titles, years, and keywords. Sort and filter choices are reflected in the All projects URL; the complete default list is readable without JavaScript. Responsive layouts keep the same labels and destinations.

**2026-12-16 (JCR-188):** Jason Tse chose to hide one-line descriptions on mobile Selected cards and keep all tags visible, without scrolling. Stickerbox and Neuma use shorter labels so all three cards fit two tag rows at a 390 px viewport. Desktop Selected cards and the archive retain their one-line descriptions.

### Current placement

**2026-12-16 (JCR-186):** Jason Tse selected the concise Hapiko/Stickerbox entry shipped in JCR-184 to lead. BinWatch moved to All projects only; its detail route is unchanged. The three-entry cap and archive inventory are unchanged.

**2026-12-16 (JCR-187):** Jason Tse selected the concise Neuma entry shipped in JCR-185 for the second slot, with a Startup badge. Cat.AI moved to third, and OptiMice moved to All projects only. The three-entry cap, 11-project archive, and detail routes are unchanged.

| Project | Selected projects | All projects | Canonical detail route |
| --- | --- | --- | --- |
| Hapiko/Stickerbox | First | Listed | `/stickerbox.html` |
| Neuma | Second | Listed | `/neuma.html` |
| Cat.AI | Third | Listed | `/cat-ai.html` |
| OptiMice | Not selected | Listed | `/optimice.html` |
| BinWatch | Not selected | Listed | `/binwatch.html` |
| The Mint | Not selected | Listed | `/mint.html` |
| Salt Stone | Not selected | Listed | `/saltstone.html` |
| MedLocker | Not selected | Listed | `/medlocker.html` |
| BankHeist | Not selected | Listed | `/bankheist.html` |
| Printed Business Card | Not selected | Listed | `/pbc.html` |
| Tagit | Not selected | Listed | `/tagit.html` |
| False Awakening | Not selected | Hidden | `/falseawakening.html` |
| Run! Vendor | Not selected | Hidden | `/runvendor.html` |

### Current data and routes

- `src/content/projects/` is the source of truth. `src/lib/project-discovery.ts` derives both lists; do not duplicate project copy or placement in a page template. Selection is data, not a route-specific rule.
- Discovery requires an `archivePeriod` and excludes records with `hiddenFromDiscovery`. Selected projects additionally require `featured: true` and use `listingOrder`. All projects sorts by `archivePeriod` (year and month), with stable ordering for ties, and uses `disciplines` for filtering. Older and newer sorts retain tie order.
- Discovery cards use the local `project.route`. Concise entries such as Stickerbox link to their authoritative external destination from that local detail page and do not participate in case-study pagination. The archive supports text-first concise entries; Stickerbox uses its existing listing image in both views.
- Keep both discovery URLs, every detail URL in the table, and the existing `/portfolio.html` and `/work.html` compatibility behavior. Selecting, deselecting, or hiding a record is not a route migration. If a dedicated migration ever moves a URL, retain and test its redirect and canonical metadata.

## Historical proposal for JCR-114

The proposal below predates the shipped concise detail pages and the JCR-186 placement decision. The current behavior and lineup are recorded above.

Add concise entries without changing the approved discovery labels, routes, three-item cap, or chronological and discipline-based browsing. This is a model and rendering follow-up, not a second mockup or a change to the current inventory.

### Project records and destinations

- Keep one authored record per project in the existing collection. A project can appear in more than one view without duplicating its narrative, metadata, or canonical destination.
- Model selection and discovery visibility separately from destination and editorial context. An internal case study may appear in both views, in All projects only, or in neither while its URL is retained. A concise external-only entry belongs in All projects, not Selected projects.
- For a first-party project, use its stable local route. For an external-only project, use a verified authoritative HTTPS URL with a named publisher and link directly to it. Do not require a local detail route or create a thin redirect page for an external-only entry. Make the publisher and external destination clear in visible text and the accessible link name.
- Require a title, concise original context, a substantiated contribution summary, a verified year or range, and appropriate discipline metadata for new concise entries. A thumbnail is optional and must have meaningful alt text when present; use a text-first layout if no image is cleared. A public source is not permission to copy its prose or images.
- Professional/client, historical, and personal/side work remain useful editorial distinctions. If captured as metadata, keep them separate from the discipline filters. Do not make them exclusive presentation tiers or public archive sections without a separate design decision.
- Use a single normalized destination and presentation model in rendering. Exact field names, migration mapping, and handling of entries with year-only precision are part of the JCR-114 implementation; do not invent months just to satisfy the current sort field. Preserve deterministic ordering and existing detail navigation.

### Editorial placement for future additions

- **Selected projects:** Choose substantive, first-party case studies with cleared evidence and a clear contribution. Selection is editorial, not automatically by date. Retain Cat.AI as the current technical anchor. Revisit the lineup within the three-item cap if a new case study is approved.
- **Hapiko/Stickerbox (JCR-97):** Candidate for a future lead case study after claims and media are cleared. No placeholder, automatic promotion, or dependency for the current page.
- **Neuma (JCR-106):** Former role. Use only the substantiated, cleared public treatment approved there; omit it if that review does not support publication.
- **Tomorrow Lab and other client projects:** Candidates for concise All projects entries after project-level clearance. Prefer an authoritative external writeup where it serves the reader; otherwise use a first-party entry only if it adds useful, substantiated context.
- **Historical and personal work:** Eligible for All projects when useful and cleared. Preserve existing detail URLs regardless of discovery visibility.
- **Homepage (JCR-98 or later):** Any future project preview should draw from the same collection and point readers to `/projects.html` as the Projects gateway. Homepage copy and placement are outside this decision.

### Implementation and review criteria

1. Verify an external-only record can render and link without generating a local detail page, including the no-thumbnail case. Reject invalid destination combinations and ensure an external-only record cannot be selected.
2. Confirm the existing detail and compatibility routes, selected lineup, hidden records, and chronological list remain unchanged unless a separate editorial decision approves a change.
3. Check both sorts and all discipline filters with representative full and concise entries; keep the list readable without JavaScript. Check keyboard focus, link names, visible publisher cues, responsive layouts, and no horizontal overflow.
4. Update the authoring guide and cover the resulting schema and route behavior with automated checks in JCR-114. Run `npm run verify:ci` before integration.

JCR-113 and [PR #23](https://github.com/jasontsemf/jasontsemf.github.io/pull/23) are historical design references. Their original labels, grouping, and route options are not implementation requirements.
