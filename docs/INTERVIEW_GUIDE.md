# Explaining DetourIQ

“I model a trip as a directed graph. I shortlist nearby places with a geometric filter, then use travel times between pairs of places to evaluate ordered stops. The winning path gets a final routing request. I built a deterministic road simulation to exercise the same optimizer without relying on public services.”

## Why use a matrix?

Adding individually measured detours can count the same road twice or miss backtracking. Matrix edges preserve direction and allow many permutations to reuse one request. Final routing can still differ because of waypoint snapping or turn restrictions.

## Why a small exact search?

At most eight candidates and five stops make exhaustive enumeration tractable. Shortlisting sacrifices global optimality. For larger sets consider insertion heuristics and local improvement. A score is a preference heuristic, not a probability.

## How do Java and Spring fit?

Records express request and response shapes. Two implementations of a provider interface separate network I/O from search. Spring injects dependencies, validates request records and maps JSON. JdbcTemplate binds parameters. Flyway versions the schema. An update checks both owner and revision so stale writes fail. Monetary database values use BigDecimal.

## What would you improve?

Prioritize provider reliability, full authorization testing, reliable accounting after multiple replans and independently validated opening windows. Replace memory-bound sessions and throttles before scaling horizontally.

## Resume bullets

- Built a Java 21 and Spring Boot itinerary optimizer that evaluates ordered stop combinations against time, distance, expense and arrival limits.
- Connected a React and TypeScript route planner to Leaflet, session authentication and persistent journey history with revision checks.
- Automated a simulated Tirupati–Bengaluru journey lifecycle in Playwright at desktop and mobile viewport widths.
