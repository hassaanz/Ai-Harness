# AI Harness

A full-stack AI Agent platform built with TanStack Start, featuring custom AI agent configuration, multi-provider AI support, MCP integration, and **real-time multiplayer chat** powered by SpacetimeDB.

## Tech Stack

- **Frontend**: TanStack Start (React) + TanStack Router
- **AI SDK**: TanStack AI with OpenAI, Anthropic, and Ollama adapters
- **Database**: SpacetimeDB (real-time multiplayer) + TanStack DB collections
- **Forms**: TanStack Form with Zod validation
- **Styling**: Tailwind CSS
- **Auth**: Custom session-based auth with bcrypt
- **Real-time**: WebSocket-based sync via SpacetimeDB

## Features

- **Multi-project organization**
- **AI agent configuration** with multiple providers (OpenAI, Anthropic, Ollama)
- **Real-time multiplayer chat** - Multiple users can chat simultaneously with the AI
- **Typing indicators** - See who's typing in real-time
- **Presence** - See who's online and in the chat
- **Tool/function calling** with custom server tools
- **MCP server configuration**
- **Usage monitoring and analytics**
- **Dark mode UI**

## Multiplayer Chat

The multiplayer chat uses SpacetimeDB for real-time sync:

- **Instant sync**: Messages appear instantly for all participants
- **Typing indicators**: Real-time "X is typing..." status
- **Online presence**: See who's currently in the chat
- **Identity tracking**: Know who sent each message
- **No polling**: WebSocket-based push updates
- **Conflict-free**: ACID transactions prevent race conditions

See [`docs/SPACETIMEDB_MULTIPLAYER.md`](docs/SPACETIMEDB_MULTIPLAYER.md) for detailed architecture.

## Getting Started

### Prerequisites

- Node.js 22+
- SpacetimeDB CLI (for real-time features)

### Setup

1. Copy and configure environment variables:
```bash
cp .env.example .env
# Edit .env with your API keys
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

4. Open http://localhost:3000

### SpacetimeDB Setup (for Multiplayer)

To enable real-time multiplayer features:

1. Install SpacetimeDB CLI:
```bash
curl -sSf https://install.spacetimedb.com | sh
```

2. Start SpacetimeDB locally:
```bash
spacetime start
```

3. Publish the module:
```bash
npm run stdb:publish
```

4. Generate TypeScript bindings:
```bash
npm run stdb:generate
```

## Project Structure

```
src/
├── routes/                    # TanStack Router file-based routes
│   ├── __root.tsx            # Root layout
│   ├── index.tsx             # Dashboard with monitoring stats
│   ├── login.tsx             # Auth login with TanStack Form
│   ├── register.tsx          # Registration
│   ├── monitoring.tsx        # Usage analytics
│   ├── api/
│   │   ├── auth/             # Login, register, logout endpoints
│   │   └── chat.ts           # AI chat endpoint with SSE streaming
│   └── projects/             # Project/Agent routes
├── components/
│   └── AppLayout.tsx         # Sidebar navigation
├── lib/
│   ├── auth/                 # Session, password, middleware
│   ├── db/
│   │   ├── collections.ts    # TanStack DB collections
│   │   ├── hooks.ts          # useMultiplayerChat hook
│   │   └── store.ts          # In-memory fallback store
│   ├── spacetimedb/
│   │   ├── client.ts         # SpacetimeDB connection
│   │   └── index.ts          # Exports
│   ├── server-fns.ts         # 20+ TanStack Start server functions
│   └── utils.ts              # cn() helper
├── types/
│   └── index.ts              # TypeScript definitions
└── app.css                   # Tailwind + custom theme

spacetimedb/
└── src/
    └── index.ts              # 8 tables + reducers

docs/
└── SPACETIMEDB_MULTIPLAYER.md  # Architecture docs
```

## Key Components

### Multiplayer Chat Hook (`src/lib/db/hooks.ts`)

```typescript
const {
  messages,           // Real-time messages
  participants,       // Who's online
  activeParticipants, // Who's typing
  isConnected,        // WebSocket status
  sendMessage,        // Send to all users
  setTyping,          // Typing indicator
} = useMultiplayerChat({
  chatId: 'chat-123',
  userId: 'user-456',
  agentId: 'agent-789',
})
```

### TanStack DB Collections (`src/lib/db/collections.ts`)

- `projectCollection` - Projects (eager sync)
- `agentCollection` - AI agents (on-demand)
- `chatCollection` - Chats (on-demand)
- `messageCollection` - Messages (on-demand, filtered by chat)
- `participantCollection` - Real-time presence (eager)

### SpacetimeDB Reducers (`spacetimedb/src/index.ts`)

```typescript
// Send message to all participants
sendMessageReducer(chatId, content, role, userId)

// Update typing status
setTypingStatus(chatId, isTyping)

// Join/leave chat
joinChatReducer(chatId, userId)
leaveChatReducer(chatId)
```

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `SESSION_PASSWORD` | 32+ char secret for sessions | Yes |
| `OPENAI_API_KEY` | OpenAI API key | For OpenAI |
| `ANTHROPIC_API_KEY` | Anthropic API key | For Anthropic |
| `SPACETIMEDB_HOST` | SpacetimeDB URL (ws://localhost:3000) | For multiplayer |
| `SPACETIMEDB_DB_NAME` | SpacetimeDB database name | For multiplayer |

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server (http://localhost:3000) |
| `npm run build` | Build for production |
| `npm run start` | Start production server |
| `npm run stdb:dev` | Start SpacetimeDB dev server |
| `npm run stdb:publish` | Publish SpacetimeDB module |
| `npm run stdb:generate` | Generate TS bindings |
| `npm run typecheck` | TypeScript check |

## Data Flow

### Multiplayer Message Flow

```
User A types → SpacetimeDB reducer → Server → 
                                          ├──► User A sees it (instant)
                                          ├──► User B sees it (real-time)
                                          └──► AI processes it → Response → 
                                                                   ├──► All users see AI response
```

### Chat Interface

```
┌────────────────────────────────────────────┐
│  Header: Breadcrumbs + Online Status       │
├────────────────────────────────────────────┤
│                                            │
│  Chat Messages (real-time synced)           │
│  ├── User A: "Hello"                        │
│  ├── User B: "Hi there!"                   │
│  ├── AI: "How can I help?"                  │
│  └── User A is typing... ○○○                │
│                                            │
├────────────────────────────────────────────┤
│  Input: [Message...      ] [Send]         │
└────────────────────────────────────────────┘
```

## Tables in SpacetimeDB

| Table | Purpose | Sync Mode |
|-------|---------|-----------|
| `user` | User accounts (private) | Server-only |
| `project` | User projects | Public |
| `agent` | AI agent configs | Public |
| `chat` | Chat sessions | Public |
| `message` | Chat messages | Public |
| `chatParticipant` | Multiplayer presence | Public |
| `agentTool` | Custom tools | Public |
| `mcpConfig` | MCP server configs | Public |
| `monitoringEvent` | Analytics (private) | Server-only |

## Learn More

- [TanStack Start Docs](https://tanstack.com/start/latest)
- [TanStack AI Docs](https://tanstack.com/ai/latest)
- [TanStack DB Docs](https://tanstack.com/db/latest)
- [SpacetimeDB Docs](https://spacetimedb.com/docs)

## Docker Setup

You can run the entire stack (app + SpacetimeDB) using Docker Compose.

### Quick Start with Docker

1. **Configure environment variables:**
```bash
cp .env.docker .env
# Edit .env with your API keys
```

2. **Start with the helper script:**
```bash
chmod +x docker.sh
./docker.sh dev     # Development mode with hot reload
# OR
./docker.sh up      # Production mode
```

3. **Access the app:**
- App: http://localhost:3001
- SpacetimeDB: ws://localhost:3000

### Docker Commands

```bash
./docker.sh dev       # Start development (foreground, hot reload)
./docker.sh up        # Start production (detached)
./docker.sh down      # Stop all services
./docker.sh logs      # View all logs
./docker.sh logs-app  # View app logs only
./docker.sh status    # Check service status
./docker.sh build     # Build production images
./docker.sh shell     # Open shell in app container
./docker.sh clean     # Remove everything (careful!)
```

### Manual Docker Compose

**Development (with hot reload):**
```bash
docker-compose -f docker-compose.dev.yml up
```

**Production:**
```bash
docker-compose up -d
```

**View logs:**
```bash
docker-compose logs -f
```

**Stop:**
```bash
docker-compose down
```

### Docker Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Docker Network                        │
│                                                          │
│  ┌─────────────────────┐    ┌────────────────────────┐ │
│  │  ai-harness-app     │    │  spacetimedb           │ │
│  │  (Node.js 22)       │◀──►│  (clockworklabs image) │ │
│  │  - Port 3000        │    │  - Port 3000           │ │
│  │  - TanStack Start   │    │  - Real-time sync      │ │
│  │  - TanStack AI      │    │  - WebSocket           │ │
│  └─────────────────────┘    └────────────────────────┘ │
│           │                                              │
│           │                                              │
│           ▼                                              │
│  ┌─────────────────────┐                               │
│  │  Host Machine       │                               │
│  │  - Port 3001 (app)  │                               │
│  │  - Port 3000 (stdb) │                               │
│  └─────────────────────┘                               │
└─────────────────────────────────────────────────────────┘
```

### Docker Volumes

- `spacetimedb-data` - Persistent SpacetimeDB data
- `./:/app` (dev only) - Mount source code for hot reload

### Environment Variables for Docker

| Variable | Default | Description |
|----------|---------|-------------|
| `SESSION_PASSWORD` | (required) | 32+ char session secret |
| `OPENAI_API_KEY` | (optional) | OpenAI API key |
| `ANTHROPIC_API_KEY` | (optional) | Anthropic API key |
| `SPACETIMEDB_HOST` | `ws://spacetimedb:3000` | Internal Docker network URL |
| `SPACETIMEDB_DB_NAME` | `ai-harness` | Module name |

## License

MIT
