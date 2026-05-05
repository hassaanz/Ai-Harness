import { useLiveQuery } from '@tanstack/react-db'
import { eq, and } from '@tanstack/db'
import { useEffect, useCallback, useState } from 'react'
import {
  messageCollection,
  participantCollection,
  chatCollection,
  sendMessageReducer,
  setTypingStatus,
  joinChatReducer,
  leaveChatReducer,
  initializeCollections,
} from './collections'
import { getConnection, getIdentity } from '../spacetimedb/client'
import type { UIMessage } from '@tanstack/ai-react'

export interface MultiplayerMessage {
  id: string
  chatId: string
  role: string
  content: string
  userId?: string
  identity?: string
  createdAt: string
  isLocal: boolean
}

export interface Participant {
  id: string
  chatId: string
  userId: string
  identity: string
  isTyping: boolean
  lastSeenAt: string
  isYou: boolean
}

export interface UseMultiplayerChatOptions {
  chatId: string
  userId: string
  agentId: string
}

export function useMultiplayerChat({ chatId, userId, agentId }: UseMultiplayerChatOptions) {
  const [isConnected, setIsConnected] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const [localMessages, setLocalMessages] = useState<MultiplayerMessage[]>([])

  // Connect to SpacetimeDB
  useEffect(() => {
    let mounted = true
    
    const connect = async () => {
      try {
        await initializeCollections()
        if (mounted) {
          setIsConnected(true)
          // Join the chat as a participant
          joinChatReducer(chatId, userId)
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err : new Error('Failed to connect'))
        }
      }
    }

    connect()

    return () => {
      mounted = false
      leaveChatReducer(chatId)
    }
  }, [chatId, userId])

  // Live query for messages in this chat
  const { data: messages = [], isLoading: messagesLoading } = useLiveQuery((q) =>
    q
      .from({ msg: messageCollection })
      .where(({ msg }) => eq(msg.chatId, chatId))
      .orderBy(({ msg }) => msg.createdAt, 'asc')
      .select(({ msg }) => ({
        id: msg.id,
        chatId: msg.chatId,
        role: msg.role,
        content: msg.content,
        userId: msg.userId,
        identity: msg.identity,
        createdAt: msg.createdAt,
        isLocal: false,
      }))
  )

  // Live query for participants in this chat
  const { data: participants = [], isLoading: participantsLoading } = useLiveQuery((q) =>
    q
      .from({ p: participantCollection })
      .where(({ p }) => eq(p.chatId, chatId))
      .select(({ p }) => ({
        id: p.id,
        chatId: p.chatId,
        userId: p.userId,
        identity: p.identity,
        isTyping: p.isTyping,
        lastSeenAt: p.lastSeenAt,
        isYou: p.identity === getIdentity()?.toHexString(),
      }))
  )

  // Get chat info
  const { data: chat } = useLiveQuery((q) =>
    q
      .from({ c: chatCollection })
      .where(({ c }) => eq(c.id, chatId))
      .select(({ c }) => c)
      .limit(1)
  )

  // Combine local and synced messages
  const allMessages = [...messages, ...localMessages]
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())

  // Get active participants (not you)
  const activeParticipants = participants.filter(p => !p.isYou && p.isTyping)
  const onlineParticipants = participants.filter(p => !p.isYou)

  // Send a message
  const sendMessage = useCallback((content: string, role: string = 'user') => {
    const tempId = `temp-${Date.now()}`
    
    // Add to local state immediately for optimistic UI
    const localMsg: MultiplayerMessage = {
      id: tempId,
      chatId,
      role,
      content,
      userId,
      identity: getIdentity()?.toHexString(),
      createdAt: new Date().toISOString(),
      isLocal: true,
    }
    
    setLocalMessages(prev => [...prev, localMsg])

    // Send via SpacetimeDB reducer
    try {
      sendMessageReducer(chatId, content, role, userId)
      
      // Remove from local after a short delay (real message will arrive)
      setTimeout(() => {
        setLocalMessages(prev => prev.filter(m => m.id !== tempId))
      }, 500)
    } catch (err) {
      // Remove local message on error
      setLocalMessages(prev => prev.filter(m => m.id !== tempId))
      throw err
    }
  }, [chatId, userId])

  // Send AI assistant message (called by server response)
  const sendAssistantMessage = useCallback((content: string, toolCalls?: string) => {
    sendMessageReducer(chatId, content, 'assistant', undefined, toolCalls)
  }, [chatId])

  // Set typing status
  const setTyping = useCallback((isTyping: boolean) => {
    setTypingStatus(chatId, isTyping)
  }, [chatId])

  // Convert to UIMessage format for TanStack AI
  const uiMessages: UIMessage[] = allMessages.map(msg => ({
    id: msg.id,
    role: msg.role as 'user' | 'assistant' | 'system' | 'tool',
    content: msg.content,
    createdAt: new Date(msg.createdAt),
    // Add metadata for multiplayer
    metadata: {
      userId: msg.userId,
      identity: msg.identity,
      isLocal: msg.isLocal,
    },
  }))

  return {
    messages: allMessages,
    uiMessages,
    participants: onlineParticipants,
    activeParticipants,
    isConnected,
    isLoading: messagesLoading || participantsLoading,
    error,
    chat: chat?.[0] || null,
    sendMessage,
    sendAssistantMessage,
    setTyping,
    participantsCount: participants.length,
  }
}

// Hook for chat list
export function useChatList(agentId?: string) {
  const { data: chats = [], isLoading } = useLiveQuery((q) => {
    const base = q.from({ c: chatCollection })
    
    if (agentId) {
      return base.where(({ c }) => eq(c.agentId, agentId))
    }
    
    return base
  })

  return {
    chats: chats.sort((a, b) => 
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    ),
    isLoading,
  }
}

// Hook for projects
export function useProjectList(userId?: string) {
  const { data: projects = [], isLoading } = useLiveQuery((q) => {
    const base = q.from({ p: projectCollection })
    
    if (userId) {
      return base.where(({ p }) => eq(p.userId, userId))
    }
    
    return base
  })

  return {
    projects: projects.sort((a, b) => 
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    ),
    isLoading,
  }
}

import { projectCollection } from './collections'

// Re-export draft hooks
export { useCollaborativeDrafts, useDraftCursors } from './draft-hooks'
