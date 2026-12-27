# Deployment notes

Run locally first. The Docker Compose profile expects a .env file containing DB_PASSWORD. Use `docker compose up --build` and open http://127.0.0.1:5173. Wait until the API completes migrations. Web requests under /api are proxied to the internal Java service.

Follow the [deployment guide](../DEPLOYMENT_GUIDE.md) for the production profile, PostGIS and TLS requirements, Vercel proxy settings, provider limits and acceptance checks.
