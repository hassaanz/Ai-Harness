# SpacetimeDB Multiplayer Integration

This document explains how SpacetimeDB is integrated for real-time multiplayer chat functionality.

## Overview

SpacetimeDB provides:
- **Real-time sync**: Messages appear instantly to all participants
- **Multiplayer presence**: See who's online and typing
- **Conflict-free**: ACID transactions ensure data consistency
- **No backend needed**: The database IS the backend

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                          Client (Browser)                        │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  TanStack Router + TanStack DB Collections             │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐   │   │
│  │  │ Live Query  │  │ Live Query  │  │ useMultiplayer  │   │   │
│  │  │ Projects    │  │ Messages    │  │ Chat Hook       │   │   │
│  │  └──────┬──────┘  └──────┬──────┘  └────────┬────────┘   │   │
│  └─────────┼────────────────┼────────────────────┼───────────┘   │
│            │                │                    │               │
│  ┌─────────┼────────────────┼────────────────────┼───────────┐   │
│  │         ▼                ▼                    ▼           │   │
│  │  ┌────────────────────────────────────────────────────┐  │   │
│  │  │      SpacetimeDB Client (WebSocket)               │  │   │
│  │  │   • Real-time subscriptions                        │  │   │
│  │  │   • Auto-reconnect                                │  │   │
│  │  │   • Optimistic updates                            │  │   │
│  │  └────────────────────┬───────────────────────────────┘  │   │
│  └───────────────────────┼──────────────────────────────────┘   │
└────────────────────────┼────────────────────────────────────────┘
                         │ WebSocket
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                     SpacetimeDB Server                           │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Tables + Reducers                     │   │
│  │  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌──────────┐  │   │
│  │  │ project│ │ agent  │ │ chat   │ │ message│ │participant│ │   │
│  │  └────────┘ └────────┘ └────────┘ └────────┘ └──────────┘ │   │
│  │                                                             │   │
│  │  Reducers:                                                 │   │
│  │  • sendMessage()    - Insert message + update participant │   │
│  │  • setTyping()      - Update typing status               │   │
│  │  • joinChat()       - Add participant                     │   │
│  │  • leaveChat()      - Remove participant                │   │
│  └────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────┘
```

## Data Flow

### 1. Sending a Message (User → All Participants)

```
User A types message
         │
         ▼
┌──────────────────┐
│  Client calls    │
│  sendMessage()   │
│  reducer         │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ SpacetimeDB      │
│ Server inserts   │
│ message row      │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Auto-broadcast   │
│ to all clients   │
│ subscribed to    │
│ this chat        │
└────────┬─────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│ All connected clients receive update   │
│ via WebSocket and refresh Live Query   │
└─────────────────────────────────────────┘
```

### 2. Typing Indicators (Real-time Presence)

```typescript
// When user types
setTypingStatus(chatId, true)  → Server → Broadcast → Other users see "typing..."

// After 1 second of inactivity
setTypingStatus(chatId, false) → Server → Broadcast → "typing..." disappears
```

### 3. Participant List (Multiplayer Presence)

```typescript
// On mount
joinChatReducer(chatId, userId)
  ↓
Server inserts participant row
  ↓
All clients in chat see new participant

// On unmount
leaveChatReducer(chatId)
  ↓
Server removes participant row
  ↓
All clients see participant leave
```

## Key Files

### Server-Side (SpacetimeDB Module)

**`spacetimedb/src/index.ts`**
- Defines tables: `user`, `project`, `agent`, `chat`, `message`, `chatParticipant`, etc.
- Reducers for mutations: `sendMessage`, `setTyping`, `joinChat`, `leaveChat`
- Each reducer is a transaction that updates multiple tables atomically

```typescript
// Example reducer
export const sendMessage = reducer({
  id: t.string(),
  chatId: t.string(),
  content: t.string(),
  // ...
}, (ctx, { id, chatId, content, userId, identity }) => {
  // 1. Insert message
  ctx.db.message.insert({ id, chatId, content, ... })
  
  // 2. Update chat timestamp
  const chat = ctx.db.chat.get(chatId)
  ctx.db.chat.update(chatId, { ...chat, updatedAt: new Date() })
  
  // 3. Update participant activity
  const participant = [...ctx.db.chatParticipant.iter()]
    .find(p => p.chatId === chatId && p.identity === identity)
  
  if (participant) {
    ctx.db.chatParticipant.update(participant.id, {
      ...participant,
      lastSeenAt: new Date(),
      isTyping: false, // Reset typing when message sent
    })
  }
})
```

### Client-Side (TanStack DB Collections)

**`src/lib/db/collections.ts`**
- TanStack DB collections that sync with SpacetimeDB
- `messageCollection` with `on-demand` sync mode
- `participantCollection` with `eager` sync mode

```typescript
export const messageCollection = createCollection(
  queryCollectionOptions({
    id: 'messages',
    schema: messageSchema,
    queryKey: ['messages'],
    queryFn: async (ctx) => {
      const conn = getConnection()
      if (!conn) return []
      
      // Filter by chatId from query context
      const chatId = ctx.meta?.chatId
      if (chatId) {
        return [...conn.db.message.iter()].filter(m => m.chatId === chatId)
      }
      return [...conn.db.message.iter()]
    },
    syncMode: 'on-demand', // Only sync what's needed
  })
)
```

**`src/lib/db/hooks.ts`**
- `useMultiplayerChat` hook for real-time chat
- Uses `useLiveQuery` for reactive updates
- Handles connection, typing status, and participant tracking

```typescript
export function useMultiplayerChat({ chatId, userId, agentId }: UseMultiplayerChatOptions) {
  // Connect to SpacetimeDB
  useEffect(() => {
    initializeCollections().then(() => {
      joinChatReducer(chatId, userId)
    })
    
    return () => leaveChatReducer(chatId)
  }, [chatId, userId])

  // Live query for messages (auto-updates when data changes)
  const { data: messages } = useLiveQuery((q) =>
    q
      .from({ msg: messageCollection })
      .where(({ msg }) => eq(msg.chatId, chatId))
      .orderBy(({ msg }) => msg.createdAt, 'asc')
      .select(...)
  )

  // Live query for participants
  const { data: participants } = useLiveQuery((q) =>
    q
      .from({ p: participantCollection })
      .where(({ p }) => eq(p.chatId, chatId))
      .select(...)
  )

  // Send message via reducer
  const sendMessage = useCallback((content: string) => {
    sendMessageReducer(chatId, content, 'user', userId)
  }, [chatId, userId])

  return { messages, participants, sendMessage, ... }
}
```

## Multiplayer Features

### 1. Real-time Messages
- Messages appear instantly for all users
- No polling needed - WebSocket push
- Works across browser tabs/devices

### 2. Typing Indicators
```typescript
// Show when others are typing
const typingUsers = activeParticipants.filter(p => p.isTyping)

// In UI
{typingUsers.length > 0 && (
  <div className="typing-indicator">
    {typingUsers[0].userId} is typing...
  </div>
)}
```

### 3. Online Presence
```typescript
// Show active participants
const onlineParticipants = participants.filter(p => 
  new Date(p.lastSeenAt).getTime() > Date.now() - 30000 // Last 30s
)

// In UI
<div className="participant-avatars">
  {onlineParticipants.map(p => (
    <Avatar key={p.id} userId={p.userId} />
  ))}
</div>
```

### 4. Identity Tracking
- Each client has a unique identity from SpacetimeDB
- Distinguish your messages from others'
- Track who sent each message

```typescript
const myIdentity = getIdentity()?.toHexString()
const isMyMessage = message.identity === myIdentity
```

## Usage Example

```tsx
function ChatPage() {
  const { user, params } = useRouteContext()
  
  // Multiplayer hook handles everything
  const {
    messages,
    participants,
    activeParticipants,
    isConnected,
    sendMessage,
    setTyping,
  } = useMultiplayerChat({
    chatId: params.chatId,
    userId: user.id,
    agentId: params.agentId,
  })

  const handleSend = (content: string) => {
    // Appears instantly for all users
    sendMessage(content, 'user')
  }

  return (
    <div>
      {/* Show other participants */}
      <div className="presence-bar">
        {participants.map(p => (
          <UserAvatar key={p.id} user={p} isTyping={p.isTyping} />
        ))}
      </div>

      {/* Messages */}
      {messages.map(msg => (
        <Message 
          key={msg.id}
          content={msg.content}
          isMine={msg.identity === getIdentity()?.toHexString()}
        />
      ))}

      {/* Typing indicators */}
      {activeParticipants.filter(p => !p.isYou).map(p => (
        <TypingIndicator key={p.id} user={p} />
      ))}

      {/* Input */}
      <input 
        onChange={() => setTyping(true)}
        onKeyDown={() => {
          setTimeout(() => setTyping(false), 1000)
        }}
      />
      <button onClick={() => handleSend(inputValue)}>Send</button>
    </div>
  )
}
```

## Benefits

1. **No Backend Code**: Reducers run in the database
2. **Real-time by Default**: WebSocket sync out of the box
3. **Type Safety**: Generated TypeScript bindings
4. **Scalable**: Handles thousands of concurrent connections
5. **Offline-First**: Local caching + optimistic updates
6. **Conflict Resolution**: ACID transactions prevent race conditions

## Deployment

### Local Development
```bash
# Start SpacetimeDB local server
spacetime dev --template nodejs-ts

# Run the app
npm run dev
```

### Production
```bash
# Publish SpacetimeDB module
spacetime publish ai-harness

# Set environment variables
SPACETIMEDB_HOST=wss://maincloud.spacetimedb.com
SPACETIMEDB_DB_NAME=ai-harness

# Deploy
npm run build
npm run start
```

## How It Works With TanStack AI

The multiplayer chat works alongside TanStack AI:

1. **User sends message** → Stored in SpacetimeDB (appears instantly for all)
2. **AI processes message** → Server-side via `/api/chat` route
3. **AI generates response** → Server calls `sendMessageReducer()` 
4. **Response appears** → Broadcast to all clients in real-time

```
┌──────────┐     ┌──────────────┐     ┌─────────────┐
│  User A  │────▶│ SpacetimeDB  │◀────│   User B    │
│  Types   │     │  Message     │     │  Sees it    │
└────┬─────┘     └──────┬───────┘     └─────────────┘
     │                  │
     │                  ▼
     │           ┌──────────────┐
     │           │ AI Agent     │
     │           │ Server       │
     │           │ (/api/chat)  │
     │           └──────┬───────┘
     │                  │
     │                  ▼
     │           ┌──────────────┐
     └───────────│ AI Response  │
                 │ (via reducer)│
                 └──────────────┘
```

This creates a **multiplayer AI chat experience** where:
- Multiple users can chat with the AI simultaneously
- Everyone sees all messages in real-time
- The AI responds to the collective conversation
- Perfect for collaborative AI-assisted workflows
