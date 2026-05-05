import { createCollection } from '@tanstack/react-db'
import { queryCollectionOptions } from '@tanstack/query-db-collection'
import { z } from 'zod'
import { connectSpacetimeDB, getConnection, sendMessageReducer, setTypingStatus, joinChatReducer, leaveChatReducer } from './client'

// Schemas
const projectSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  userId: z.string(),
  createdAt: z.string().or(z.date()),
  updatedAt: z.string().or(z.date()),
})

const agentSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  name: z.string(),
  description: z.string().optional(),
  model: z.string(),
  provider: z.string(),
  systemPrompt: z.string().optional(),
  temperature: z.number(),
  maxTokens: z.number(),
  createdAt: z.string().or(z.date()),
  updatedAt: z.string().or(z.date()),
})

const chatSchema = z.object({
  id: z.string(),
  agentId: z.string(),
  userId: z.string(),
  title: z.string(),
  createdAt: z.string().or(z.date()),
  updatedAt: z.string().or(z.date()),
})

const messageSchema = z.object({
  id: z.string(),
  chatId: z.string(),
  role: z.string(),
  content: z.string(),
  toolCalls: z.string().optional(),
  toolCallId: z.string().optional(),
  createdAt: z.string().or(z.date()),
  userId: z.string().optional(),
  identity: z.string().optional(),
})

const participantSchema = z.object({
  id: z.string(),
  chatId: z.string(),
  userId: z.string(),
  identity: z.string(),
  joinedAt: z.string().or(z.date()),
  lastSeenAt: z.string().or(z.date()),
  isTyping: z.boolean(),
  isEditingDraft: z.boolean().default(false),
  activeDraftId: z.string().optional(),
})

const draftMessageSchema = z.object({
  id: z.string(),
  chatId: z.string(),
  content: z.string(),
  role: z.string().default('user'),
  userId: z.string(),
  identity: z.string(),
  editors: z.string().default('[]'),
  activeEditor: z.string().optional(),
  createdAt: z.string().or(z.date()),
  updatedAt: z.string().or(z.date()),
  isFinalized: z.boolean().default(false),
  finalizedMessageId: z.string().optional(),
})

const draftEditorSchema = z.object({
  id: z.string(),
  draftId: z.string(),
  userId: z.string(),
  identity: z.string(),
  cursorPosition: z.number().default(0),
  selectionStart: z.number().optional(),
  selectionEnd: z.number().optional(),
  joinedAt: z.string().or(z.date()),
  lastActivityAt: z.string().or(z.date()),
})

// Connect to SpacetimeDB and create collections
let isConnected = false

export async function initializeCollections() {
  if (isConnected) return
  
  await connectSpacetimeDB({
    onConnect: () => {
      isConnected = true
      console.log('[TanStack DB] Collections synced with SpacetimeDB')
    },
  })
}

// Projects Collection
export const projectCollection = createCollection(
  queryCollectionOptions({
    id: 'projects',
    schema: projectSchema,
    queryKey: ['projects'],
    queryFn: async () => {
      const conn = getConnection()
      if (!conn) return []
      return [...conn.db.project.iter()]
    },
    syncMode: 'eager',
  })
)

// Agents Collection
export const agentCollection = createCollection(
  queryCollectionOptions({
    id: 'agents',
    schema: agentSchema,
    queryKey: ['agents'],
    queryFn: async () => {
      const conn = getConnection()
      if (!conn) return []
      return [...conn.db.agent.iter()]
    },
    syncMode: 'on-demand',
  })
)

// Chats Collection
export const chatCollection = createCollection(
  queryCollectionOptions({
    id: 'chats',
    schema: chatSchema,
    queryKey: ['chats'],
    queryFn: async () => {
      const conn = getConnection()
      if (!conn) return []
      return [...conn.db.chat.iter()]
    },
    syncMode: 'on-demand',
  })
)

// Messages Collection - Real-time for multiplayer chat
export const messageCollection = createCollection(
  queryCollectionOptions({
    id: 'messages',
    schema: messageSchema,
    queryKey: ['messages'],
    queryFn: async (ctx) => {
      const conn = getConnection()
      if (!conn) return []
      
      // Filter by chatId if provided in context
      const chatId = ctx.meta?.chatId
      if (chatId) {
        return [...conn.db.message.iter()].filter(m => m.chatId === chatId)
      }
      
      return [...conn.db.message.iter()]
    },
    syncMode: 'on-demand',
  })
)

// Participants Collection - For multiplayer presence
export const participantCollection = createCollection(
  queryCollectionOptions({
    id: 'participants',
    schema: participantSchema,
    queryKey: ['participants'],
    queryFn: async () => {
      const conn = getConnection()
      if (!conn) return []
      return [...conn.db.chatParticipant.iter()]
    },
    syncMode: 'eager',
  })
)

// Draft Messages Collection - For collaborative editing
export const draftMessageCollection = createCollection(
  queryCollectionOptions({
    id: 'draftMessages',
    schema: draftMessageSchema,
    queryKey: ['draftMessages'],
    queryFn: async (ctx) => {
      const conn = getConnection()
      if (!conn) return []

      const chatId = ctx.meta?.chatId
      if (chatId) {
        return [...conn.db.draftMessage.iter()].filter(d => d.chatId === chatId && !d.isFinalized)
      }

      return [...conn.db.draftMessage.iter()].filter(d => !d.isFinalized)
    },
    syncMode: 'eager',
  })
)

// Draft Editors Collection - For tracking cursor positions
export const draftEditorCollection = createCollection(
  queryCollectionOptions({
    id: 'draftEditors',
    schema: draftEditorSchema,
    queryKey: ['draftEditors'],
    queryFn: async (ctx) => {
      const conn = getConnection()
      if (!conn) return []

      const draftId = ctx.meta?.draftId
      if (draftId) {
        return [...conn.db.draftEditor.iter()].filter(e => e.draftId === draftId)
      }

      return [...conn.db.draftEditor.iter()]
    },
    syncMode: 'eager',
  })
)

// Re-export multiplayer helpers
export {
  sendMessageReducer,
  setTypingStatus,
  joinChatReducer,
  leaveChatReducer,
}

// Export draft-related functions
export {
  createDraftReducer,
  updateDraftReducer,
  joinDraftEditingReducer,
  leaveDraftEditingReducer,
  finalizeDraftReducer,
  deleteDraftReducer,
} from '../spacetimedb/client'
