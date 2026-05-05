import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import { getAgentFn, getChatFn } from '~/lib/server-fns'
import { useMultiplayerChat } from '~/lib/db/hooks'
import { useCollaborativeDrafts, useDraftCursors } from '~/lib/db/draft-hooks'
import { useChat, fetchServerSentEvents } from '@tanstack/ai-react'
import { useForm } from '@tanstack/react-form'
import { useState, useEffect, useCallback, useRef } from 'react'
import { Bot, Send, ChevronRight, Loader2, Settings, Wrench, Square, Users, Circle, Edit3, X, MousePointer2 } from 'lucide-react'
import { getIdentity } from '~/lib/spacetimedb/client'
import { cn } from '~/lib/utils'

export const Route = createFileRoute('/projects/$projectId/agents/$agentId/chats/$chatId/collaborative')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  loader: async ({ params }) => {
    const [agent, chat] = await Promise.all([
      getAgentFn({ data: params.agentId }),
      getChatFn({ data: params.chatId }),
    ])
    return { agent, chat }
  },
  component: CollaborativeChatPage,
})

function CollaborativeChatPage() {
  const { user } = Route.useRouteContext()
  const { agent, chat } = Route.useLoaderData()
  const { params } = Route.useParams()
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Multiplayer chat hook
  const {
    messages,
    participants,
    activeParticipants,
    isConnected,
    isLoading,
    sendMessage: sendMultiplayerMessage,
  } = useMultiplayerChat({
    chatId: chat.id,
    userId: user.id,
    agentId: agent.id,
  })

  // Collaborative drafts hook
  const {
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
  } = useCollaborativeDrafts({
    chatId: chat.id,
    userId: user.id,
  })

  // Active draft management
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null)
  const [draftContent, setDraftContent] = useState('')
  const draftUpdateRef = useRef<NodeJS.Timeout>()

  // AI streaming chat
  const {
    messages: aiMessages,
    sendMessage: sendToAI,
    isLoading: aiLoading,
    error: aiError,
    stop,
  } = useChat({
    connection: fetchServerSentEvents('/api/chat', {
      headers: { 'Content-Type': 'application/json' },
    }),
    body: {
      agentId: agent.id,
      conversationId: chat.id,
    },
  })

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, drafts])

  // Handle draft input changes
  const handleDraftChange = (content: string) => {
    setDraftContent(content)
    
    if (editingDraftId) {
      // Debounce updates
      if (draftUpdateRef.current) {
        clearTimeout(draftUpdateRef.current)
      }
      draftUpdateRef.current = setTimeout(() => {
        updateDraft(editingDraftId, content, content.length)
      }, 50)
    }
  }

  // Start creating a new draft
  const startNewDraft = () => {
    const draftId = createDraft('')
    if (draftId) {
      setEditingDraftId(draftId)
      setDraftContent('')
      joinDraft(draftId)
    }
  }

  // Join editing an existing draft
  const startEditingDraft = (draftId: string, initialContent: string) => {
    setEditingDraftId(draftId)
    setDraftContent(initialContent)
    joinDraft(draftId)
  }

  // Cancel editing
  const cancelEditing = () => {
    if (editingDraftId) {
      leaveDraft(editingDraftId)
      setEditingDraftId(null)
      setDraftContent('')
    }
  }

  // Send the draft as a real message
  const sendDraft = () => {
    if (editingDraftId && draftContent.trim()) {
      finalizeDraft(editingDraftId, draftContent.trim())
      setEditingDraftId(null)
      setDraftContent('')
      
      // Also send to AI for response
      sendToAI(draftContent.trim())
    }
  }

  // Form for regular messages
  const form = useForm({
    defaultValues: { message: '' },
    onSubmit: async ({ value }) => {
      if (!value.message.trim()) return
      
      // If we're editing a draft, finalize it
      if (editingDraftId) {
        sendDraft()
      } else {
        // Create a new draft and immediately finalize it
        const draftId = createDraft(value.message.trim())
        if (draftId) {
          finalizeDraft(draftId, value.message.trim())
          sendToAI(value.message.trim())
        }
      }
      
      form.reset()
    },
  })

  // Get other participants
  const myIdentity = getIdentity()?.toHexString()
  const otherParticipants = participants.filter(p => p.identity !== myIdentity)
  const typingUsers = activeParticipants.filter(p => p.identity !== myIdentity)

  return (
    <AppLayout user={user}>
      <div className="flex flex-col h-screen">
        {/* Header */}
        <div className="border-b border-sidebar-border px-6 py-4 flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm text-sidebar-muted">
            <Link to="/projects" className="hover:text-white">Projects</Link>
            <ChevronRight className="w-4 h-4" />
            <Link to="/projects/$projectId/agents/$agentId/chats" 
                  params={{ projectId: params.projectId, agentId: agent.id }} 
                  className="hover:text-white">
              {agent.name}
            </Link>
            <ChevronRight className="w-4 h-4" />
            <span className="text-white">{chat.title}</span>
          </div>
          
          <div className="ml-auto flex items-center gap-3">
            {otherParticipants.length > 0 && (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-primary-600/20 rounded-full">
                <Users className="w-4 h-4 text-primary-400" />
                <span className="text-xs text-primary-400">
                  {participants.length} {participants.length === 1 ? 'user' : 'users'}
                </span>
              </div>
            )}
            
            <div className={`flex items-center gap-1.5 px-2 py-1 rounded text-xs ${
              isConnected ? 'bg-green-600/20 text-green-400' : 'bg-red-600/20 text-red-400'
            }`}>
              <Circle className={`w-2 h-2 ${isConnected ? 'fill-current' : ''}`} />
              {isConnected ? 'Live' : 'Offline'}
            </div>
            
            <Link
              to="/projects/$projectId/agents/$agentId/settings"
              params={{ projectId: params.projectId, agentId: agent.id }}
              className="btn-secondary flex items-center gap-2 text-sm"
            >
              <Settings className="w-4 h-4" />
              Settings
            </Link>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="max-w-3xl mx-auto space-y-4">
            {/* Regular Messages */}
            {messages.map((message) => (
              <RegularMessage 
                key={message.id} 
                message={message} 
                user={user}
                myIdentity={myIdentity}
              />
            ))}

            {/* Draft Messages - Collaborative */}
            {drafts.map((draft) => (
              <DraftMessageBubble
                key={draft.id}
                draft={draft}
                editors={getDraftEditors(draft.id)}
                user={user}
                myIdentity={myIdentity}
                isEditing={editingDraftId === draft.id}
                onStartEdit={() => startEditingDraft(draft.id, draft.content)}
                onCancelEdit={cancelEditing}
              />
            ))}

            {/* AI Loading */}
            {aiLoading && (
              <div className="flex gap-4">
                <div className="w-8 h-8 bg-primary-600/20 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Bot className="w-4 h-4 text-primary-400" />
                </div>
                <div className="bg-sidebar-accent rounded-2xl px-4 py-3 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-primary-400" />
                  <span className="text-sm text-sidebar-muted">Thinking...</span>
                </div>
              </div>
            )}

            {/* Typing Indicators */}
            {typingUsers.length > 0 && (
              <div className="flex gap-4">
                <div className="w-8 h-8 bg-sidebar-accent rounded-lg flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-medium text-sidebar-foreground">
                    {typingUsers[0].userId?.charAt(0).toUpperCase() || '?'}
                  </span>
                </div>
                <div className="bg-sidebar-accent/50 rounded-2xl px-4 py-3 flex items-center gap-2">
                  <span className="flex gap-1">
                    <span className="w-2 h-2 bg-sidebar-muted rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 bg-sidebar-muted rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2 h-2 bg-sidebar-muted rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </span>
                  <span className="text-sm text-sidebar-muted">
                    {typingUsers.length === 1 
                      ? `${typingUsers[0].userId || 'Someone'} is typing...`
                      : `${typingUsers.length} people are typing...`
                    }
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input Area */}
        <div className="border-t border-sidebar-border px-6 py-4">
          {/* Active Draft Indicator */}
          {editingDraftId && (
            <div className="max-w-3xl mx-auto mb-3 flex items-center gap-2 px-3 py-2 bg-orange-600/20 border border-orange-600/30 rounded-lg">
              <Edit3 className="w-4 h-4 text-orange-400" />
              <span className="text-sm text-orange-400">
                Editing draft collaboratively
              </span>
              <button
                onClick={cancelEditing}
                className="ml-auto text-xs text-orange-400 hover:text-orange-300"
              >
                Cancel
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault()
              e.stopPropagation()
              form.handleSubmit()
            }}
            className="max-w-3xl mx-auto flex gap-3"
          >
            <form.Field
              name="message"
              children={(field) => (
                <div className="flex-1 relative">
                  <input
                    id={field.name}
                    value={editingDraftId ? draftContent : field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => {
                      if (editingDraftId) {
                        handleDraftChange(e.target.value)
                      } else {
                        field.handleChange(e.target.value)
                      }
                    }}
                    className={cn(
                      "input w-full",
                      editingDraftId && "border-orange-500/50 focus:border-orange-500 focus:ring-orange-500/20"
                    )}
                    placeholder={editingDraftId ? "Editing draft..." : `Message ${agent.name}...`}
                    disabled={aiLoading || !isConnected}
                    autoFocus
                  />
                  
                  {/* Show other editors */}
                  {editingDraftId && (
                    <DraftEditorsIndicator draftId={editingDraftId} />
                  )}
                </div>
              )}
            />
            
            {!editingDraftId && (
              <button
                type="button"
                onClick={startNewDraft}
                className="btn-secondary flex items-center gap-2"
                title="Create draft for collaborative editing"
              >
                <Edit3 className="w-4 h-4" />
                Draft
              </button>
            )}

            {aiLoading ? (
              <button
                type="button"
                onClick={stop}
                className="btn-secondary flex items-center gap-2"
              >
                <Square className="w-4 h-4" />
                Stop
              </button>
            ) : (
              <form.Subscribe
                selector={(state) => {
                  const value = editingDraftId ? draftContent : state.values.message
                  return value?.trim().length > 0
                }}
                children={(canSend) => (
                  <button
                    type="submit"
                    disabled={!canSend || aiLoading || !isConnected}
                    className={cn(
                      "btn-primary flex items-center gap-2",
                      editingDraftId && "bg-orange-600 hover:bg-orange-700"
                    )}
                  >
                    <Send className="w-4 h-4" />
                    {editingDraftId ? 'Send Draft' : 'Send'}
                  </button>
                )}
              />
            )}
          </form>

          {/* Help Text */}
          {!editingDraftId && (
            <p className="text-center text-xs text-sidebar-muted mt-2">
              Type a message to send, or click &quot;Draft&quot; to create a collaborative draft that others can edit
            </p>
          )}
        </div>
      </div>
    </AppLayout>
  )
}

// Regular Message Component
function RegularMessage({ 
  message, 
  user,
  myIdentity 
}: { 
  message: any
  user: any
  myIdentity?: string 
}) {
  return (
    <div className={`flex gap-4 ${message.role === 'user' ? 'justify-end' : ''}`}>
      {message.role !== 'user' && (
        <div className="w-8 h-8 bg-primary-600/20 rounded-lg flex items-center justify-center flex-shrink-0">
          {message.role === 'assistant' ? (
            <Bot className="w-4 h-4 text-primary-400" />
          ) : (
            <Wrench className="w-4 h-4 text-yellow-400" />
          )}
        </div>
      )}
      
      <div
        className={cn(
          "rounded-2xl px-4 py-3 max-w-[80%]",
          message.role === 'user'
            ? 'bg-primary-600 text-white'
            : message.role === 'tool'
            ? 'bg-yellow-600/20 text-yellow-300 border border-yellow-600/30'
            : 'bg-sidebar-accent text-sidebar-foreground'
        )}
      >
        {message.role === 'user' && message.identity && (
          <p className="text-xs opacity-70 mb-1">
            {message.identity === myIdentity ? 'You' : message.userId || 'Someone'}
          </p>
        )}
        
        <div className="whitespace-pre-wrap">{message.content}</div>
      </div>
      
      {message.role === 'user' && (
        <div className="w-8 h-8 bg-sidebar-accent rounded-lg flex items-center justify-center flex-shrink-0">
          <span className="text-sm font-medium text-sidebar-foreground">
            {message.identity === myIdentity 
              ? user.name.charAt(0).toUpperCase()
              : (message.userId?.charAt(0).toUpperCase() || '?')
            }
          </span>
        </div>
      )}
    </div>
  )
}

// Draft Message Bubble Component
function DraftMessageBubble({
  draft,
  editors,
  user,
  myIdentity,
  isEditing,
  onStartEdit,
  onCancelEdit,
}: {
  draft: any
  editors: any[]
  user: any
  myIdentity?: string
  isEditing: boolean
  onStartEdit: () => void
  onCancelEdit: () => void
}) {
  const isMine = draft.identity === myIdentity
  const otherEditors = editors.filter(e => !e.isYou)

  return (
    <div className={cn(
      "flex gap-4",
      isEditing && "opacity-100",
      !isEditing && "opacity-70 hover:opacity-90 transition-opacity"
    )}>
      <div className="w-8 h-8 bg-orange-600/30 rounded-lg flex items-center justify-center flex-shrink-0">
        <Edit3 className="w-4 h-4 text-orange-400" />
      </div>
      
      <div 
        className={cn(
          "flex-1 max-w-[80%] rounded-2xl px-4 py-3 border-2 border-dashed cursor-pointer transition-all",
          isEditing 
            ? "bg-orange-600/20 border-orange-500 text-orange-100"
            : "bg-orange-600/10 border-orange-600/50 text-sidebar-foreground hover:border-orange-500/70"
        )}
        onClick={() => !isEditing && onStartEdit()}
      >
        {/* Header */}
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-medium text-orange-400">Draft</span>
          {isMine && <span className="text-xs text-orange-400/70">• Yours</span>}
          {otherEditors.length > 0 && (
            <span className="text-xs text-orange-400/70">
              • {otherEditors.length} editing
            </span>
          )}
        </div>

        {/* Content */}
        <div className={cn(
          "whitespace-pre-wrap",
          !isEditing && "line-clamp-3"
        )}>
          {draft.content || (
            <span className="italic text-sidebar-muted">
              {isEditing ? "Start typing..." : "Empty draft - click to edit"}
            </span>
          )}
        </div>

        {/* Editor Avatars */}
        {otherEditors.length > 0 && (
          <div className="flex items-center gap-1 mt-3">
            <MousePointer2 className="w-3 h-3 text-orange-400" />
            <div className="flex -space-x-2">
              {otherEditors.slice(0, 3).map((editor, i) => (
                <div
                  key={editor.id}
                  className="w-6 h-6 rounded-full bg-orange-600 border-2 border-sidebar flex items-center justify-center text-xs text-white"
                  title={`Editing at position ${editor.cursorPosition}`}
                >
                  {editor.userId?.charAt(0).toUpperCase() || '?'}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        {isEditing && (
          <div className="flex items-center gap-2 mt-3 pt-3 border-t border-orange-600/30">
            <span className="text-xs text-orange-400/70">
              Click outside to stop editing
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation()
                onCancelEdit()
              }}
              className="ml-auto p-1 hover:bg-orange-600/20 rounded text-orange-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {!isEditing && (
          <div className="flex items-center gap-2 mt-3 pt-3 border-t border-orange-600/20">
            <span className="text-xs text-orange-400/50">
              Click to edit collaboratively
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

// Draft Editors Indicator
function DraftEditorsIndicator({ draftId }: { draftId: string }) {
  const { cursors } = useDraftCursors(draftId)
  const otherCursors = cursors.filter(c => !c.isYou)

  if (otherCursors.length === 0) return null

  return (
    <div className="absolute -top-8 left-0 flex items-center gap-2">
      <div className="flex items-center gap-1 px-2 py-1 bg-orange-600/20 rounded-full border border-orange-600/30">
        <Users className="w-3 h-3 text-orange-400" />
        <span className="text-xs text-orange-400">
          {otherCursors.length} editing
        </span>
      </div>
    </div>
  )
}
