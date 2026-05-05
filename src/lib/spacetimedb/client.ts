import { DbConnection } from '@stdb/module_bindings'
import type { Identity, EventContext, ConnectionEvent } from '@stdb/module_bindings'

const HOST = process.env.SPACETIMEDB_HOST || 'ws://localhost:3000'
const DB_NAME = process.env.SPACETIMEDB_DB_NAME || 'ai-harness'

let connection: DbConnection | null = null
let identity: Identity | null = null

export interface SpacetimeDBCallbacks {
  onConnect?: (conn: DbConnection, identity: Identity, token: string) => void
  onDisconnect?: () => void
  onError?: (error: Error) => void
}

export async function connectSpacetimeDB(callbacks: SpacetimeDBCallbacks = {}): Promise<DbConnection> {
  if (connection) {
    return connection
  }

  return new Promise((resolve, reject) => {
    const token = loadToken()

    const conn = DbConnection.builder()
      .withUri(HOST)
      .withModuleName(DB_NAME)
      .withToken(token)
      .onConnect((ctx, id, newToken) => {
        identity = id
        connection = ctx.db
        saveToken(newToken)
        
        // Subscribe to all tables
        ctx.subscriptionBuilder()
          .onApplied(() => {
            console.log('[SpacetimeDB] Subscription applied')
            callbacks.onConnect?.(ctx.db, id, newToken)
            resolve(ctx.db)
          })
          .subscribeToAllTables()
        
        console.log('[SpacetimeDB] Connected as', id.toHexString())
      })
      .onConnectError((err) => {
        console.error('[SpacetimeDB] Connection error:', err)
        callbacks.onError?.(err)
        reject(err)
      })
      .onDisconnect(() => {
        console.log('[SpacetimeDB] Disconnected')
        connection = null
        identity = null
        callbacks.onDisconnect?.()
      })
      .build()
  })
}

export function getConnection(): DbConnection | null {
  return connection
}

export function getIdentity(): Identity | null {
  return identity
}

function loadToken(): string {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('spacetimedb-token') || ''
  }
  return ''
}

function saveToken(token: string): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('spacetimedb-token', token)
  }
}

// Multiplayer chat helpers
export function sendMessageReducer(
  chatId: string,
  content: string,
  role: string = 'user',
  userId?: string,
  toolCalls?: string,
  toolCallId?: string
): void {
  if (!connection) {
    throw new Error('Not connected to SpacetimeDB')
  }

  const id = crypto.randomUUID()
  const identity = getIdentity()?.toHexString()

  connection.reducers.sendMessage({
    id,
    chatId,
    role,
    content,
    userId,
    identity,
    toolCalls,
    toolCallId,
  })
}

export function setTypingStatus(chatId: string, isTyping: boolean): void {
  if (!connection) return
  
  const identity = getIdentity()?.toHexString()
  if (!identity) return

  connection.reducers.setTyping({
    chatId,
    identity,
    isTyping,
  })
}

export function joinChatReducer(chatId: string, userId: string): void {
  if (!connection) return

  const identity = getIdentity()?.toHexString()
  if (!identity) return

  connection.reducers.joinChat({
    chatId,
    userId,
    identity,
  })
}

export function leaveChatReducer(chatId: string): void {
  if (!connection) return

  const identity = getIdentity()?.toHexString()
  if (!identity) return

  connection.reducers.leaveChat({
    chatId,
    identity,
  })
}

// Draft message reducers for collaborative editing
export function createDraftReducer({
  id,
  chatId,
  content,
  role = 'user',
  userId,
  identity,
}: {
  id: string
  chatId: string
  content: string
  role?: string
  userId: string
  identity: string
}): void {
  if (!connection) {
    throw new Error('Not connected to SpacetimeDB')
  }

  connection.reducers.createDraft({
    id,
    chatId,
    content,
    role,
    userId,
    identity,
  })
}

export function updateDraftReducer({
  id,
  content,
  userId,
  identity,
  cursorPosition,
  selectionStart,
  selectionEnd,
}: {
  id: string
  content: string
  userId: string
  identity: string
  cursorPosition?: number
  selectionStart?: number
  selectionEnd?: number
}): void {
  if (!connection) return

  connection.reducers.updateDraft({
    id,
    content,
    userId,
    identity,
    cursorPosition: cursorPosition ?? content.length,
    selectionStart,
    selectionEnd,
  })
}

export function joinDraftEditingReducer({
  draftId,
  userId,
  identity,
}: {
  draftId: string
  userId: string
  identity: string
}): void {
  if (!connection) return

  connection.reducers.joinDraftEditing({
    draftId,
    userId,
    identity,
  })
}

export function leaveDraftEditingReducer({
  draftId,
  identity,
}: {
  draftId: string
  identity: string
}): void {
  if (!connection) return

  connection.reducers.leaveDraftEditing({
    draftId,
    identity,
  })
}

export function finalizeDraftReducer({
  draftId,
  messageId,
  content,
  role = 'user',
  userId,
  identity,
}: {
  draftId: string
  messageId: string
  content: string
  role?: string
  userId?: string
  identity?: string
}): void {
  if (!connection) return

  connection.reducers.finalizeDraft({
    draftId,
    messageId,
    content,
    role,
    userId,
    identity,
  })
}

export function deleteDraftReducer({ draftId }: { draftId: string }): void {
  if (!connection) return

  connection.reducers.deleteDraft({
    draftId,
  })
}
