# API

See [Swagger UI](http://127.0.0.1:8098/swagger-ui/index.html) and [schema](http://127.0.0.1:8098/v3/api-docs). Prefix all paths with /api/v1. Send JSON, session cookies and the X-Detour header with value 1 on writes. Swagger's default interactive requests do not add this header.

| Method | Path | Result |
|---|---|---|
| GET | /me | Account or null |
| POST | /auth/register, /auth/login, /auth/logout | Session lifecycle |
| POST | /locations/search | Submit a JSON query field. Returns name, city, state, country, type, lat and lon |
| POST | /routes/discover | Preview and compare. Optional fromCoords and toCoords are latitude,longitude strings. Optional locked contains required stop IDs |
| GET, POST | /journeys | List or save latest preview |
| GET, DELETE | /journeys/{id} | Read or remove owned trip |
| POST | /journeys/{id}/{action} | start, visit, skip, replan, complete |
| GET, POST | /journeys/{id}/expenses | List or record INR |
| GET | /places | Published places or moderator queue |
| POST | /places/submissions | Submit for review |
| POST | /places/{id}/{status} | APPROVED or REJECTED by moderator |
| POST | /routes/more | Separate constrained search for a live preview |
| GET, POST | /favourites | List saved places or save a preview candidate |
| DELETE | /favourites/{id} | Remove an owned favourite |
| GET, POST | /shares | List owned links or publish a confirmed preview |
| POST | /shares/revoke | Revoke an owned token |
| POST | /shared | Read a public summary with a valid token |

Invalid plans return 422. Stale updates return 409. A failed provider can return 503. Browser clients should handle empty error bodies from the request filter.
