# DetourIQ UI refinement · 27 December 2026

Open [DetourIQ](http://localhost:5173/plan). From the project root, run `docker compose up --build -d` to restart. Web and API were running, PostgreSQL was healthy and the proxied /api/v1/me returned HTTP 200. Flyway applied V4 without replacing the data volume. Counts by creation date retained 25 users and 16 journeys from before V4. This was a count check, not a row-by-row comparison. QA created additional accounts, trips and favourites.

## What changed

- The companion previously aligned a labelled field against an Ask button. Its multiline composer and send icon now share a 48 px baseline. Enter submits, Shift+Enter adds a line. Eight suggested questions, message bubbles, history, clear, progress and recovery messages support the conversation.
- The rule-based companion filters actual candidates against trip limits. A separate live search excludes current candidates and applies the planner again without overwriting the preview. Results describe standalone alternatives. Unlock stops first. Simulation has a fixed list. Museum and family suggestions are category hints. Vegetarian matches require an explicit restaurant tag. Confirm suitability directly.
- Eight responsive metrics replace crowded arrival and cost copy in the planner and passport. Departure inputs use device time. Destination coordinates determine the arrival timezone. Additional driving costs exclude simulated visit allowances. The direct-route panel links to places, the companion and preferences.
- Shared sizing, spacing, button variants, focus states and contrast adjustments apply across the app. The map refits on resize. Expense and delay controls align with their fields. Attraction cards use consistent facts, place details, authenticated hearts and selection states. No destination photographs were supplied by the place adapter.
- Share journey replaces the prominent JSON action. Advanced data export retains the original download. Authenticated travellers must confirm publication. A random UUID in the URL fragment identifies a read-only snapshot. The public endpoint receives it in a POST body. Only endpoint labels, stop names, simulation flag, distance, duration and extra cost are included. Endpoint labels can contain private addresses or coordinates. Passport links remain independent of later edits and deletions. Revoke them explicitly. Previously copied summaries cannot be recalled.
- Download itinerary replaces browser printing. A lazy-loaded jsPDF module generates A4 pages with branding, dates, estimates, route schematic, ordered visits, category descriptions, known access and hours, attribution and caveats. Canvas pages preserve rupee glyphs but do not provide selectable or screen-reader text. [Sample PDF](docs/demo-itinerary.pdf)

## Evidence

[Before](docs/ui-before.png) · [Desktop](docs/ui-after-1440.png) · [Mobile](docs/ui-after-390.png) · [Page review](docs/layout-audit.png)

| Check | Result |
| --- | --- |
| Maven offline verify | 30 passed, 1 optional test skipped |
| TypeScript and Vite production build | Passed locally and in Docker |
| Vitest | 3 passed |
| Chrome and Playwright | 13 page and geography checks plus 7 journey, records, privacy and refinement checks passed on the final build |
| Responsive checks | 360, 390, 768, 1024, 1280, 1440 and 1920 px passed document width checks. Populated planner tested for button overflow and equal composer dimensions at each width. |
| Page coverage | Home, login, registration, community, signed-out passport, planner and missing page in dark mode at all widths. Signed-in flows and public links tested separately. |
| Journey lifecycle | Registration, login, saving, manual addition/removal, locking, ordering, preference edits, replanning, expenses, completion and moderation passed. |
| Sharing and download | No automatic publication, explicit confirmation, clipboard copy, WhatsApp URL, guest reading, cross-account isolation, revocation and PDF signature passed. Reviewed the exported sample page. |
| Discovery | Live Chennai–Pondicherry and London–Oxford each returned eight candidates. Weather and map tiles loaded. Extra Chennai search evaluated eight different candidates within limits. This does not establish eight vegetarian matches. Live services may use cached responses. |

The Tirupati–Bengaluru **simulation** with 120 extra minutes and ₹1,000 returned a balanced 268 km journey in 6 h 52 min. It added 22 minutes driving and 90 minutes visiting three stops. Estimated extra cost was ₹594 including ₹144 driving.

An early test looked for a visible empty conversation after clearing it. The revised test checks the hidden empty log. A repeated full run hit request throttling and also failed a journey-start assertion. Both scenarios passed in the final grouped runs. Keep the rate limits enabled and allow a minute between heavy repeated searches.

## Remaining limits

Localhost links work only where that origin can be reached. Native sharing depends on device support. No external message was sent or deployment performed. Chrome viewport checks do not cover every physical device or assistive technology. Live place details can lack photos, descriptions, admission costs and accessibility information. Timezone lookup is approximate near borders. The assistant is deterministic and history is in memory for the current journey. Additional results require separate planning to include them in a multi-stop route.
