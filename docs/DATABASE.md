# Storage

```mermaid
erDiagram
 USERS ||--o{ JOURNEYS : owns
 JOURNEYS ||--o{ EXPENSES : includes
 USERS ||--o{ PLACES : submits
 USERS { uuid id PK
 string email UK
 string hash
 string role }
 JOURNEYS { uuid id PK
 uuid owner FK
 string plan
 string history
 int revision
 string state }
 EXPENSES { uuid id PK
 uuid journey FK
 decimal amount }
 PLACES { uuid id PK
 uuid author FK
 string status
 geography location }
```

Flyway V1 creates shared tables. PostgreSQL V2 requires PostGIS extension privileges. The spatial index is prepared for community lookups. Current discovery filters external nodes in Java. Plans and history are JSON text snapshots. H2 stores its file relative to the backend working directory. Back up this file with the process stopped. Keep credentials outside the repository.
