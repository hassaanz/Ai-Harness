# Docker Setup Guide

Complete guide for running AI Harness with Docker and Docker Compose.

## Table of Contents

- [Quick Start](#quick-start)
- [Prerequisites](#prerequisites)
- [Development Mode](#development-mode)
- [Production Mode](#production-mode)
- [Docker Compose Files](#docker-compose-files)
- [Environment Variables](#environment-variables)
- [Troubleshooting](#troubleshooting)
- [Architecture](#architecture)

## Quick Start

```bash
# 1. Clone and setup
cd ai-harness
cp .env.docker .env

# 2. Add your API keys to .env
# OPENAI_API_KEY=sk-...
# ANTHROPIC_API_KEY=...
# SESSION_PASSWORD=your-32-char-secret

# 3. Start with helper script
chmod +x docker.sh
./docker.sh dev

# 4. Open http://localhost:3001
```

## Prerequisites

- Docker Engine 24.0+
- Docker Compose 2.0+
- 2GB RAM minimum (4GB recommended)
- 1GB disk space

## Development Mode

Development mode includes:
- **Hot reload** - Changes to source code restart the server automatically
- **Debug logging** - Verbose logs from SpacetimeDB
- **Foreground mode** - See logs in real-time
- **Volume mounts** - Edit code on host, runs in container

### Start Development

```bash
# Using helper script
./docker.sh dev

# Or manually
docker-compose -f docker-compose.dev.yml up
```

### Stop Development

```bash
# Ctrl+C in the terminal, then:
docker-compose -f docker-compose.dev.yml down

# Or with helper
./docker.sh down
```

### Development Features

- **Auto-publish**: SpacetimeDB module is published automatically on startup
- **Hot reload**: Changes to `src/` trigger restart
- **Port mapping**:
  - App: `localhost:3001` → container:3000
  - SpacetimeDB: `localhost:3000` → container:3000

## Production Mode

Production mode includes:
- **Optimized builds** - Multi-stage Docker build
- **Detached mode** - Runs in background
- **Health checks** - Ensures services are ready
- **Minimal logs** - Only warnings and errors

### Start Production

```bash
# Using helper script
./docker.sh up

# Or manually
docker-compose up -d
```

### Verify Production

```bash
# Check status
./docker.sh status

# View logs
./docker.sh logs

# Or specific service
./docker.sh logs-app
./docker.sh logs-stdb
```

### Stop Production

```bash
./docker.sh down
# Or: docker-compose down
```

## Docker Compose Files

### `docker-compose.yml` (Production)

```yaml
services:
  spacetimedb:
    image: clockworklabs/spacetimedb:latest
    ports: ["3000:3000"]
    volumes:
      - spacetimedb-data:/var/lib/spacetimedb
    
  app:
    build: .
    ports: ["3001:3000"]
    depends_on:
      spacetimedb:
        condition: service_healthy
```

**Features:**
- Pre-built optimized image
- Health checks ensure SpacetimeDB is ready before app starts
- Named volumes for data persistence
- Internal Docker networking

### `docker-compose.dev.yml` (Development)

```yaml
services:
  spacetimedb-dev:
    image: clockworklabs/spacetimedb:latest
    ports: ["3000:3000"]
    
  app-dev:
    image: node:22-alpine
    volumes:
      - .:/app           # Mount source code
      - /app/node_modules # Exclude node_modules
    command: >
      sh -c "npm install && 
             cd spacetimedb && spacetime publish ... && 
             cd .. && npm run dev"
```

**Features:**
- Source code mounted for hot reload
- Auto-publish SpacetimeDB module
- Development dependencies included
- TTY attached for interactive debugging

## Environment Variables

### Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `SESSION_PASSWORD` | Session encryption secret | `my-32-char-secure-password-here` |

### Optional Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `OPENAI_API_KEY` | OpenAI API access | `sk-...` |
| `ANTHROPIC_API_KEY` | Anthropic API access | `sk-ant-...` |
| `SPACETIMEDB_HOST` | SpacetimeDB URL (auto-set in Docker) | `ws://spacetimedb:3000` |
| `SPACETIMEDB_DB_NAME` | Module name | `ai-harness` |

### .env File Example

```bash
# .env
SESSION_PASSWORD=change-this-to-a-secure-32-character-password
OPENAI_API_KEY=sk-your-openai-key-here
ANTHROPIC_API_KEY=sk-ant-your-anthropic-key-here
```

## Docker Helper Script

The `docker.sh` script simplifies common operations:

| Command | Description |
|---------|-------------|
| `dev` | Start development with hot reload |
| `up` | Start production (detached) |
| `down` | Stop all services |
| `build` | Build production images |
| `logs` | View all logs |
| `logs-app` | View app logs only |
| `logs-stdb` | View SpacetimeDB logs |
| `shell` | Open shell in app container |
| `status` | Show service status |
| `clean` | Remove containers, volumes, images (⚠️ destructive) |

## Troubleshooting

### SpacetimeDB Won't Start

**Symptom:** `spacetimedb` container exits immediately

**Solution:**
```bash
# Check logs
docker-compose logs spacetimedb

# Remove old data (warning: data loss)
docker-compose down -v
docker-compose up

# Or try standalone mode
./docker.sh dev
```

### App Can't Connect to SpacetimeDB

**Symptom:** App logs show connection errors

**Solution:**
```bash
# Wait for SpacetimeDB to be healthy
./docker.sh status

# Restart with fresh start
./docker.sh down
./docker.sh dev

# Check SpacetimeDB health
docker-compose exec spacetimedb spacetime status
```

### Module Not Published

**Symptom:** App starts but data doesn't persist

**Solution:**
```bash
# Manually publish module
docker-compose exec spacetimedb spacetime publish ai-harness

# Or restart development mode (auto-publishes)
./docker.sh dev
```

### Port Already in Use

**Symptom:** `bind: address already in use`

**Solution:**
```bash
# Find what's using port 3000
lsof -i :3000
# or
netstat -tlnp | grep 3000

# Kill the process or change ports in docker-compose.yml
# Change: ports: ["3000:3000"] → ["3002:3000"]
```

### Slow Performance

**Symptom:** App is slow to respond

**Solutions:**
```bash
# Check resource usage
docker stats

# Increase Docker memory limit (Docker Desktop)
# Settings → Resources → Memory: 4GB

# Restart services
./docker.sh down
./docker.sh up
```

### Image Build Fails

**Symptom:** `docker-compose build` fails

**Solution:**
```bash
# Clear build cache
docker-compose build --no-cache

# Prune Docker system
docker system prune -a

# Rebuild from scratch
./docker.sh clean
./docker.sh build
```

## Architecture

### Service Communication

```
┌──────────────────────────────────────────────────────────────┐
│                      Host Machine                             │
│  ┌─────────────────────┐        ┌─────────────────────────┐  │
│  │  localhost:3001     │        │  localhost:3000         │  │
│  │  (Browser/App)      │        │  (SpacetimeDB CLI)      │  │
│  └─────────┬───────────┘        └───────────┬─────────────┘  │
│            │                                 │               │
│            │                                 │               │
│            ▼                                 ▼               │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │              Docker Network (bridge)                     │ │
│  │                                                         │ │
│  │   ┌──────────────────┐    ┌────────────────────────┐   │ │
│  │   │  ai-harness-app  │    │  ai-harness-spacetimedb│   │ │
│  │   │  Image: node:22  │    │  Image: spacetimedb    │   │ │
│  │   │  Port: 3000      │───▶│  Port: 3000            │   │ │
│  │   │  WS ─────────────│    │  WebSocket Server      │   │ │
│  │   └──────────────────┘    └────────────────────────┘   │ │
│  │                                                         │ │
│  └─────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

### Data Flow in Docker

1. **User Request:** Browser → `localhost:3001`
2. **App Container:** Receives request, processes with TanStack Start
3. **SpacetimeDB Connection:** App connects via internal Docker network `ws://spacetimedb:3000`
4. **Data Sync:** WebSocket maintained between App ↔ SpacetimeDB
5. **Response:** App responds to browser

### Multiplayer in Docker

```
User A (Browser) ──► localhost:3001 ──► App Container
                                              │
                                              ▼
User B (Browser) ◄── localhost:3001 ◄── WebSocket Sync
                                              ▲
                                              │
                                        SpacetimeDB Container
                                        (ws://spacetimedb:3000)
```

### Volume Mounts

**Development:**
- `./:/app` - Source code (enables hot reload)
- `/app/node_modules` - Anonymous volume (excludes host node_modules)
- `spacetimedb-dev-data` - Database persistence

**Production:**
- `spacetimedb-data` - Named volume for database
- (No source mount - uses built image)

## Advanced Usage

### Custom SpacetimeDB Image

```dockerfile
# Dockerfile.spacetimedb
FROM clockworklabs/spacetimedb:latest
COPY spacetimedb/src /module
RUN spacetime build
```

### Multiple Instances

```bash
# Scale the app
docker-compose up -d --scale app=3

# Load balancer (nginx or traefik) needed
```

### External SpacetimeDB

```yaml
# docker-compose.yml
services:
  app:
    environment:
      - SPACETIMEDB_HOST=wss://maincloud.spacetimedb.com
```

### Debugging

```bash
# Open shell in running container
./docker.sh shell

# Or manually
docker-compose exec app /bin/sh

# Inside container
ls /app
npm run typecheck
cat /app/.output/server/index.mjs | head -50
```

## Security Considerations

- **SESSION_PASSWORD**: Must be 32+ characters in production
- **API Keys**: Store in `.env`, never commit to git
- **Ports**: Only expose necessary ports (3000, 3001)
- **Network**: Services communicate via internal Docker network
- **Volumes**: Named volumes prevent data loss on container restart

## Performance Tips

1. **Increase Docker Memory**: 4GB recommended
2. **Use Production Mode**: For testing performance
3. **Bind Mounts**: Avoid on macOS for better performance
4. **Image Caching**: Multi-stage builds cache dependencies
5. **Health Checks**: Prevent premature app startup

## See Also

- [SpacetimeDB Docker Docs](https://spacetimedb.com/docs/deployment)
- [Docker Compose Reference](https://docs.docker.com/compose/)
- [Multiplayer Architecture](SPACETIMEDB_MULTIPLAYER.md)
