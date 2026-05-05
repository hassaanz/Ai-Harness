import { useLiveQuery } from '@tanstack/react-db'
import { eq, and } from '@tanstack/db'
import { useEffect, useCallback, useState, useRef } from 'react'
import {
  messageCollection,
  participantCollection,
  chatCollection,
  draftMessageCollection,
  draftEditorCollection,
  sendMessageReducer,
  setTypingStatus,
  joinChatReducer,
  leaveChatReducer,
  createDraftReducer,
  updateDraftReducer,
  joinDraftEditingReducer,
  leaveDraftEditingReducer,
  finalizeDraftReducer,
  deleteDraftReducer,
} from './collections'
import { getConnection, getIdentity } from '../spacetimedb/client'

export interface DraftMessage {
  id: string
  chatId: string
  content: string
  role: string
  userId: string
  identity: string
  editors: string[]
  activeEditor?: string
  createdAt: string
  updatedAt: string
  isFinalized: boolean
  isLocal: boolean
}

export interface DraftEditor {
  id: string
  draftId: string
  userId: string
  identity: string
  cursorPosition: number
  selectionStart?: number
  selectionEnd?: number
  joinedAt: string
  lastActivityAt: string
  isYou: boolean
}

export interface UseCollaborativeDraftOptions {
  chatId: string
  userId: string
}

export function useCollaborativeDrafts({ chatId, userId }: UseCollaborativeDraftOptions) {
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null)
  const [isCreatingDraft, setIsCreatingDraft] = useState(false)
  const typingTimeoutRef = useRef<NodeJS.Timeout>()
  const draftUpdateRef = useRef<NodeJS.Timeout>()

  // Live query for drafts in this chat
  const { data: drafts = [], isLoading: draftsLoading } = useLiveQuery((q) =>
    q
      .from({ d: draftMessageCollection })
      .where(({ d }) => eq(d.chatId, chatId))
      .where(({ d }) => eq(d.isFinalized, false))
      .orderBy(({ d }) => d.createdAt, 'asc')
      .select(({ d }) => ({
        id: d.id,
        chatId: d.chatId,
        content: d.content,
        role: d.role,
        userId: d.userId,
        identity: d.identity,
        editors: d.editors,
        activeEditor: d.activeEditor,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
        isFinalized: d.isFinalized,
        isLocal: false,
      }))
  )

  // Live query for draft editors
  const { data: draftEditors = [], isLoading: editorsLoading } = useLiveQuery((q) =>
    q
      .from({ e: draftEditorCollection })
      .from({ d: draftMessageCollection })
      .where(({ e, d }) => eq(e.draftId, d.id))
      .where(({ d }) => eq(d.chatId, chatId))
      .select(({ e, d }) => ({
        id: e.id,
        draftId: e.draftId,
        userId: e.userId,
        identity: e.identity,
        cursorPosition: e.cursorPosition,
        selectionStart: e.selectionStart,
        selectionEnd: e.selectionEnd,
        joinedAt: e.joinedAt,
        lastActivityAt: e.lastActivityAt,
        isYou: e.identity === getIdentity()?.toHexString(),
      }))
  )

  // Get editors for a specific draft
  const getDraftEditors = useCallback((draftId: string) => {
    return draftEditors.filter(e => e.draftId === draftId)
  }, [draftEditors])

  // Create a new draft
  const createDraft = useCallback((initialContent: string = '') => {
    const id = crypto.randomUUID()
    const identity = getIdentity()?.toHexString()
    
    if (!identity) return null

    createDraftReducer({
      id,
      chatId,
      content: initialContent,
      role: 'user',
      userId,
      identity,
    })

    setActiveDraftId(id)
    setIsCreatingDraft(true)
    return id
  }, [chatId, userId])

  // Update draft content (with debouncing)
  const updateDraft = useCallback((draftId: string, content: string, cursorPosition?: number) => {
    const identity = getIdentity()?.toHexString()
    if (!identity) return

    // Clear existing timeout
    if (draftUpdateRef.current) {
      clearTimeout(draftUpdateRef.current)
    }

    // Debounce updates
    draftUpdateRef.current = setTimeout(() => {
      updateDraftReducer({
        id: draftId,
        content,
        userId,
        identity,
        cursorPosition: cursorPosition ?? content.length,
      })
    }, 100)
  }, [userId])

  // Join editing a draft
  const joinDraft = useCallback((draftId: string) => {
    const identity = getIdentity()?.toHexString()
    if (!identity) return

    joinDraftEditingReducer({
      draftId,
      userId,
      identity,
    })

    setActiveDraftId(draftId)
  }, [userId])

  // Leave editing a draft
  const leaveDraft = useCallback((draftId: string) => {
    const identity = getIdentity()?.toHexString()
    if (!identity) return

    leaveDraftEditingReducer({
      draftId,
      identity,
    })

    if (activeDraftId === draftId) {
      setActiveDraftId(null)
    }
  }, [activeDraftId])

  // Finalize a draft into a real message
  const finalizeDraft = useCallback((draftId: string, content: string) => {
    const identity = getIdentity()?.toHexString()
    if (!identity) return

    const messageId = crypto.randomUUID()

    finalizeDraftReducer({
      draftId,
      messageId,
      content,
      role: 'user',
      userId,
      identity,
    })

    setActiveDraftId(null)
    setIsCreatingDraft(false)
  }, [userId])

  // Delete a draft
  const deleteDraft = useCallback((draftId: string) => {
    deleteDraftReducer({ draftId })
    
    if (activeDraftId === draftId) {
      setActiveDraftId(null)
      setIsCreatingDraft(false)
    }
  }, [activeDraftId])

  // Get current user's active draft
  const myDraft = drafts.find(d => 
    d.userId === userId && !d.isFinalized
  )

  // Check if user is editing any draft
  const amIEditing = activeDraftId !== null || isCreatingDraft

  return {
    drafts,
    draftEditors,
    getDraftEditors,
    createDraft,
    updateDraft,
    joinDraft,
    leaveDraft,
    finalizeDraft,
    deleteDraft,
    activeDraftId,
    setActiveDraftId,
    myDraft,
    amIEditing,
    isLoading: draftsLoading || editorsLoading,
  }
}

// Hook for tracking other users' cursors in drafts
export function useDraftCursors(draftId: string | null) {
  const { data: editors = [] } = useLiveQuery((q) =>
    q
      .from({ e: draftEditorCollection })
      .where(({ e }) => eq(e.draftId, draftId || ''))
      .select(({ e }) => ({
        id: e.id,
        draftId: e.draftId,
        userId: e.userId,
        identity: e.identity,
        cursorPosition: e.cursorPosition,
        selectionStart: e.selectionStart,
        selectionEnd: e.selectionEnd,
        lastActivityAt: e.lastActivityAt,
        isYou: e.identity === getIdentity()?.toHexString(),
      }))
  )

  const otherCursors = editors.filter(e => !e.isYou)

  return {
    cursors: otherCursors,
    cursorCount: otherCursors.length,
  }
}
