# Architecture

```mermaid
flowchart LR
  Browser[React and Leaflet] --> Proxy[Vercel rewrite, Vite or nginx]
  Proxy --> API[Spring MVC API]
  API --> Gate[Session and ownership checks]
  API --> Planner[Java ordered search]
  Planner --> Demo[Synthetic network]
  Planner --> Live[OSRM, Nominatim, Overpass]
  API --> JDBC[JdbcTemplate]
  JDBC --> DB[(PostgreSQL with PostGIS or local H2)]
```

React Query handles server state. Zustand keeps the guest preview while navigating to login. The server holds the latest preview in the session and accepts a title and timestamp when saving. Each active mutation increments the journey revision. This design needs sticky sessions for multiple replicas. A restart expires sessions while saved records remain.
