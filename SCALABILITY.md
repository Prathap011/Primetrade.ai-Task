# Scalability & Architecture Notes

## Current Architecture

```
Client (React SPA)
        │  HTTPS
        ▼
  [Nginx Reverse Proxy]
        │
  ┌─────┴──────┐
  ▼            ▼
[FastAPI]   [Static Assets]
  │  async
  ├──▶ [PostgreSQL]   (primary store)
  └──▶ [Redis]        (cache / sessions)
```

---

## Bottlenecks & Scaling Strategies

### 1. Horizontal Scaling (API tier)

FastAPI is **stateless** by design — JWT tokens are validated without DB lookups (only blacklist check on logout). This means multiple API replicas can run behind a load balancer with zero shared mutable state.

**Steps to scale out:**
```
                     ┌─ FastAPI instance 1 ─┐
Client ─▶ Load       ├─ FastAPI instance 2 ─┤─▶ PostgreSQL (single primary)
          Balancer ──├─ FastAPI instance 3 ─┤─▶ Redis (shared cache)
                     └─ FastAPI instance N ─┘
```

Tools: **Kubernetes (HPA)**, AWS ECS/Fargate, Docker Swarm.

---

### 2. Database Scaling

#### Read Replicas
Route `SELECT` queries to read replicas, write queries to the primary:
```python
# SQLAlchemy supports multiple engines
read_engine = create_async_engine(READ_REPLICA_URL)
write_engine = create_async_engine(PRIMARY_URL)
```

#### Connection Pooling
Current config: `pool_size=10, max_overflow=20` per instance.  
At scale: use **PgBouncer** in front of PostgreSQL to multiplex thousands of connections into a small pool.

#### Partitioning
`tasks` table can be partitioned by `owner_id` or `created_at` once it grows beyond ~50M rows.

---

### 3. Caching Strategy

| Data | Cache Key | TTL | Strategy |
|------|-----------|-----|----------|
| Task list | `tasks:user:{id}:page:{n}` | 5 min | Cache-aside |
| Task stats | `stats:user:{id}` | 2 min | Cache-aside |
| User profile | `user:{id}` | 10 min | Write-through |

**Cache invalidation**: on task create/update/delete, invalidate `tasks:user:{id}:*` pattern keys.

Current implementation gracefully degrades to no-cache when Redis is unavailable.

---

### 4. Async I/O

FastAPI + asyncpg means a single process can handle thousands of concurrent requests with a small thread pool. No thread-per-request overhead.

Benchmark comparison (approximate):
| Stack | Req/sec (single core) |
|-------|-----------------------|
| Sync Django + psycopg2 | ~800 |
| FastAPI + asyncpg | ~4,000–8,000 |

---

### 5. Microservices Migration Path

When the monolith needs to be split:

```
Current:           Future:
┌──────────┐       ┌──────────────┐  ┌──────────────┐
│  FastAPI │  ──▶  │  Auth Service│  │  Task Service│
│ (monolith)│      │  (JWT, users)│  │  (CRUD, cache│
└──────────┘       └──────────────┘  └──────────────┘
                         │                   │
                    Event Bus (Kafka/RabbitMQ)
```

**Decomposition order:**
1. Auth service (high coupling risk: JWT secret must be shared)
2. Task service (cleanly bounded by `owner_id`)
3. Notification service (email/webhook on task due dates)

---

### 6. Message Queue (Future)

Long-running tasks (e.g., bulk import, email notifications) should be offloaded to a worker queue:

```
FastAPI ──▶ Redis Queue (ARQ / Celery) ──▶ Worker processes
```

**Use cases:**
- Send due-date reminder emails
- Export tasks to CSV/PDF
- Audit log aggregation

---

### 7. Observability

For production readiness, add:

| Layer | Tool |
|-------|------|
| Structured logging | `structlog` or JSON format |
| Metrics | Prometheus + Grafana |
| Distributed tracing | OpenTelemetry + Jaeger |
| Error tracking | Sentry |
| Uptime monitoring | Better Uptime / UptimeRobot |

---

### 8. Deployment Targets

| Environment | Setup |
|-------------|-------|
| **Local dev** | `docker compose up` |
| **Staging** | Docker Compose on a single VM |
| **Production** | Kubernetes (k8s) with HPA + managed RDS + ElastiCache |
| **Serverless** | AWS Lambda via Mangum adapter (stateless FastAPI ✓) |

---

### 9. Security at Scale

- Rotate `SECRET_KEY` periodically — existing tokens expire naturally within 30 min
- Store secrets in **HashiCorp Vault** or **AWS Secrets Manager**, not in `.env` files
- Enable **PostgreSQL row-level security (RLS)** as an extra layer of data isolation
- Use **WAF** (e.g., AWS WAF) in front of the load balancer
- Implement **IP allowlisting** for admin endpoints in production

---

### 10. Cost Optimization

- Use **Redis Cluster** only when cache hit rate > 70% (measure first)
- Auto-scale API instances down to 1 replica during off-peak hours
- Archive soft-deleted tasks to cold storage (S3 + Athena) after 90 days
- Use PostgreSQL `VACUUM` + `ANALYZE` schedule to keep query plans optimal
