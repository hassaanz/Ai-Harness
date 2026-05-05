# Collaborative Draft Messages

A real-time collaborative drafting system where multiple users can see and edit draft messages before they're sent.

## Features

### 1. Draft Visibility
- All connected users can see draft messages as they're being typed
- Drafts appear in a distinct orange/yellow color to differentiate from sent messages
- Real-time updates as the author types

### 2. Collaborative Editing
- Any user can click on a draft to join editing
- Multiple users can edit the same draft simultaneously
- Cursor positions of all editors are tracked and displayed
- See who's editing with avatars and cursor indicators

### 3. Draft Lifecycle
```
Create Draft → Collaborative Editing → Finalize → Regular Message
     ↑              ↓                      ↓
   Author       Others join           Sent to all
                & edit
```

## How It Works

### Creating a Draft

1. **Start a new draft**: Click the "Draft" button in the chat input
2. **Or type normally**: Regular messages can be converted to drafts

```typescript
// Create a new draft
const draftId = createDraft('')
joinDraft(draftId)
```

### Collaborative Editing

When you click on someone else's draft:

1. **Join the draft**: You're added to the editors list
2. **See their cursor**: Their typing position is shown in real-time
3. **Edit together**: Changes sync to all editors instantly

```typescript
// Join editing a draft
joinDraft(draftId)

// Update draft content (debounced)
updateDraft(draftId, content, cursorPosition)

// Leave editing
leaveDraft(draftId)
```

### Finalizing a Draft

When ready to send:

1. **Send the draft**: It becomes a regular message
2. **Everyone sees it**: Finalized message appears in normal color
3. **Draft disappears**: The draft is marked as finalized

```typescript
// Finalize draft into a real message
finalizeDraft(draftId, content)
```

## UI Components

### Draft Message Bubble

```
┌─────────────────────────────────────────┐
│ [Edit Icon]  Draft  • Yours  • 2 editing │
├─────────────────────────────────────────┤
│ Hey, I think we should consider...      │
│                                         │
│ 👆 [User A, User B editing]            │
│ ─────────────────────────────────────   │
│ Click to edit collaboratively           │
└─────────────────────────────────────────┘
         ↑ Orange/Yellow styling
```

### During Collaborative Editing

```
┌─────────────────────────────────────────┐
│ Editing draft collaboratively           │
├─────────────────────────────────────────┤
│ Hey, I think we should consider         │
│ the implications of this approach.      │
│                          │              │
│              [User B cursor 👆]          │
│ ─────────────────────────────────────   │
│ [Cancel]                    [Send Draft]│
└─────────────────────────────────────────┘
```

## Database Schema

### draftMessage Table
```typescript
{
  id: string           // Unique draft ID
  chatId: string      // Parent chat
  content: string     // Draft content
  role: string        // 'user' (default)
  userId: string      // Original author
  identity: string    // SpacetimeDB identity
  editors: string[]   // List of user IDs editing
  activeEditor: string // Currently typing user
  createdAt: Date
  updatedAt: Date
  isFinalized: boolean
  finalizedMessageId?: string
}
```

### draftEditor Table
```typescript
{
  id: string
  draftId: string
  userId: string
  identity: string
  cursorPosition: number
  selectionStart?: number
  selectionEnd?: number
  joinedAt: Date
  lastActivityAt: Date
}
```

## Reducers (Server-Side)

### createDraft
Creates a new draft message.

```typescript
reducer createDraft({
  id: string
  chatId: string
  content: string
  role: string
  userId: string
  identity: string
})
```

### updateDraft
Updates draft content and cursor position.

```typescript
reducer updateDraft({
  id: string
  content: string
  userId: string
  identity: string
  cursorPosition: number
  selectionStart?: number
  selectionEnd?: number
})
```

### joinDraftEditing
Adds a user to the draft editors.

```typescript
reducer joinDraftEditing({
  draftId: string
  userId: string
  identity: string
})
```

### leaveDraftEditing
Removes a user from the draft editors.

```typescript
reducer leaveDraftEditing({
  draftId: string
  identity: string
})
```

### finalizeDraft
Converts draft to a real message.

```typescript
reducer finalizeDraft({
  draftId: string
  messageId: string
  content: string
  role: string
  userId?: string
  identity?: string
})
```

### deleteDraft
Deletes a draft.

```typescript
reducer deleteDraft({
  draftId: string
})
```

## React Hooks

### useCollaborativeDrafts

Main hook for managing collaborative drafts.

```typescript
const {
  drafts,              // All active drafts in chat
  draftEditors,        // All editors across drafts
  getDraftEditors,    // Get editors for specific draft
  createDraft,        // Create new draft
  updateDraft,        // Update draft content
  joinDraft,          // Start editing a draft
  leaveDraft,         // Stop editing a draft
  finalizeDraft,      // Send draft as message
  deleteDraft,        // Delete a draft
  activeDraftId,      // Currently editing draft
  setActiveDraftId,
  myDraft,           // Current user's draft
  amIEditing,        // Is user editing any draft
} = useCollaborativeDrafts({
  chatId: 'chat-123',
  userId: 'user-456',
})
```

### useDraftCursors

Track cursor positions of other editors.

```typescript
const { cursors, cursorCount } = useDraftCursors(draftId)

// cursors: Array of editor positions
// [
//   { userId: 'user-1', cursorPosition: 42, isYou: false },
//   { userId: 'user-2', cursorPosition: 89, isYou: false }
// ]
```

## Usage Example

```tsx
function ChatPage() {
  const { drafts, createDraft, joinDraft, finalizeDraft } = useCollaborativeDrafts({
    chatId: 'chat-123',
    userId: 'user-456',
  })

  return (
    <div>
      {/* Show drafts */}
      {drafts.map(draft => (
        <DraftBubble
          key={draft.id}
          draft={draft}
          onClick={() => joinDraft(draft.id)}
        />
      ))}

      {/* Create draft button */}
      <button onClick={() => createDraft('')}>
        New Draft
      </button>
    </div>
  )
}
```

## Real-Time Sync

All changes sync instantly via SpacetimeDB:

1. **User types** → `updateDraft` reducer called
2. **Server updates** → Database row updated
3. **Auto-broadcast** → All clients receive update
4. **UI updates** → Draft content refreshes in real-time

```
User A types → SpacetimeDB → All users see update
     ↑                              ↓
     └──────── WebSocket ←──────────┘
```

## Styling

Draft messages use distinct styling:

```css
/* Draft bubble */
.draft-bubble {
  background: rgba(234, 88, 12, 0.1);  /* Orange tint */
  border: 2px dashed rgba(234, 88, 12, 0.5);
  color: #fb923c;  /* Orange text */
}

/* During editing */
.draft-bubble.editing {
  background: rgba(234, 88, 12, 0.2);
  border: 2px solid rgba(234, 88, 12, 0.8);
}
```

## Best Practices

1. **Debounced Updates**: Draft updates are debounced (50ms) to reduce network traffic
2. **Cursor Tracking**: Cursor positions update in real-time for presence awareness
3. **Cleanup**: Drafts are cleaned up when users leave or finalize
4. **Conflict Resolution**: Last-write-wins for simple text editing
5. **Permissions**: Anyone in the chat can edit any draft (collaborative by design)

## Future Enhancements

- [ ] **Selection highlighting**: Show selected text ranges
- [ ] **Comments**: Add comments to specific draft sections
- [ ] **Version history**: Track draft changes over time
- [ ] **Permissions**: Restrict editing to specific users
- [ ] **Conflict UI**: Visual merge interface for conflicting changes
