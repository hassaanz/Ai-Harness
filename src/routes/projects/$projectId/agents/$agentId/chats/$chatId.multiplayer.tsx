import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import { getAgentFn, getChatFn, getChatParticipantsFn } from '~/lib/server-fns'
import { useChat, fetchServerSentEvents } from '@tanstack/react-react'
import { useForm } from '@tanstack/react-form'
import { useState, useEffect, useCallback, useRef } from 'react'
import { Bot, Send, ChevronRight, Loader2, Settings, Wrench, Square, Users, Circle } from 'lucide-react'
import { useMultiplayerChat } from '~/lib/db/hooks'
import { getIdentity } from '~/lib/spacetimedb/client'

export const Route = createFileRoute('/projects/$projectId/agents/$agentId/chats/$chatId')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  loader: async ({ params }) => {
    const [agent, chat, participants] = await Promise.all([
      getAgentFn({ data: params.agentId }),
      getChatFn({ data: params.chatId }),
      getChatParticipantsFn({ data: params.chatId }),
    ])
    return { agent, chat, initialParticipants: participants }
  },
  component: ChatPage,
})

function ChatPage() {
  const { user } = Route.useRouteContext()
  const { agent, chat, initialParticipants } = Route.useLoaderData()
  const { params } = Route.useParams()
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const [titleEdited, setTitleEdited] = useState(false)

  // Multiplayer chat hook - handles SpacetimeDB sync
  const {
    messages,
    uiMessages,
    participants,
    activeParticipants,
    isConnected,
    isLoading,
    error,
    sendMessage: sendMultiplayerMessage,
    sendAssistantMessage,
    setTyping,
    participantsCount,
  } = useMultiplayerChat({
    chatId: chat.id,
    userId: user.id,
    agentId: agent.id,
  })

  // AI streaming chat for assistant responses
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
    onFinish: () => {
      // AI response finished, it will be stored via multiplayer
    },
  })

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, aiMessages])

  // Handle typing indicator
  const [isTypingLocal, setIsTypingLocal] = useState(false)
  const typingTimeoutRef = useRef<NodeJS.Timeout>()

  const handleTyping = useCallback(() => {
    if (!isTypingLocal) {
      setIsTypingLocal(true)
      setTyping(true)
    }
    
    clearTimeout(typingTimeoutRef.current)
    typingTimeoutRef.current = setTimeout(() => {
      setIsTypingLocal(false)
      setTyping(false)
    }, 1000)
  }, [isTypingLocal, setTyping])

  // Form for sending messages
  const form = useForm({
    defaultValues: { message: '' },
    onSubmit: async ({ value }) => {
      if (!value.message.trim()) return
      
      const content = value.message.trim()
      
      // Send to multiplayer (appears instantly for all users)
      sendMultiplayerMessage(content, 'user')
      
      // Clear input
      form.reset()
      setTyping(false)
      clearTimeout(typingTimeoutRef.current)
      
      // Also send to AI for response
      sendToAI(content)
    },
  })

  // Get other participants (not you)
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
          
          {/* Connection status */}
          <div className="ml-auto flex items-center gap-3">
            {otherParticipants.length > 0 && (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-primary-600/20 rounded-full">
                <Users className="w-4 h-4 text-primary-400" />
                <span className="text-xs text-primary-400">
                  {participantsCount} {participantsCount === 1 ? 'user' : 'users'}
                </span>
                <div className="flex -space-x-2">
                  {otherParticipants.slice(0, 3).map((p, i) => (
                    <div
                      key={p.id}
                      className="w-6 h-6 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 
                                 flex items-center justify-center text-xs text-white border-2 border-sidebar"
                      style={{ zIndex: otherParticipants.length - i }}
                      title={p.userId}
                    >
                      {p.userId.charAt(0).toUpperCase()}
                    </div>
                  ))}
                  {otherParticipants.length > 3 && (
                    <div className="w-6 h-6 rounded-full bg-sidebar-accent flex items-center justify-center text-xs text-sidebar-foreground border-2 border-sidebar">
                      +{otherParticipants.length - 3}
                    </div>
                  )}
                </div>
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

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="w-16 h-16 bg-primary-600/20 rounded-2xl flex items-center justify-center mb-4">
                <Bot className="w-8 h-8 text-primary-400" />
              </div>
              <h2 className="text-xl font-semibold text-white mb-2">Start a conversation</h2>
              <p className="text-sidebar-muted max-w-md mb-2">
                Send a message to {agent.name}.
              </p>
              {participantsCount > 1 && (
                <p className="text-primary-400 text-sm">
                  {participantsCount - 1} other {participantsCount - 1 === 1 ? 'person' : 'people'} in this chat
                </p>
              )}
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-6">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex gap-4 ${message.role === 'user' ? 'justify-end' : ''}`}
                >
                  {/* Avatar */}
                  {message.role !== 'user' && (
                    <div className="w-8 h-8 bg-primary-600/20 rounded-lg flex items-center justify-center flex-shrink-0">
                      {message.role === 'assistant' ? (
                        <Bot className="w-4 h-4 text-primary-400" />
                      ) : (
                        <Wrench className="w-4 h-4 text-yellow-400" />
                      )}
                    </div>
                  )}
                  
                  {/* Message content */}
                  <div
                    className={`rounded-2xl px-4 py-3 max-w-[80%] ${
                      message.role === 'user'
                        ? 'bg-primary-600 text-white'
                        : message.role === 'tool'
                        ? 'bg-yellow-600/20 text-yellow-300 border border-yellow-600/30'
                        : 'bg-sidebar-accent text-sidebar-foreground'
                    }`}
                  >
                    {/* Show user info for multiplayer */}
                    {message.role === 'user' && message.identity && (
                      <p className="text-xs opacity-70 mb-1">
                        {message.identity === myIdentity ? 'You' : message.userId || 'Someone'}
                      </p>
                    )}
                    
                    <div className="whitespace-pre-wrap">{message.content}</div>
                    
                    {message.toolCalls && (
                      <div className="mt-2 p-2 bg-sidebar rounded border border-sidebar-border">
                        <p className="text-xs text-sidebar-muted">Tool calls</p>
                      </div>
                    )}
                  </div>
                  
                  {/* User avatar */}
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
              ))}
              
              {/* AI loading indicator */}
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
              
              {/* Typing indicators from other users */}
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
          )}
        </div>

        {/* Error display */}
        {(error || aiError) && (
          <div className="px-6 py-2 bg-red-600/20 border-t border-red-600/30 text-red-400 text-sm text-center">
            {error?.message || aiError?.message}
          </div>
        )}

        {/* Input */}
        <div className="border-t border-sidebar-border px-6 py-4">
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
                <input
                  id={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => {
                    field.handleChange(e.target.value)
                    handleTyping()
                  }}
                  className="input flex-1"
                  placeholder={`Message ${agent.name}...`}
                  disabled={aiLoading || !isConnected}
                  autoFocus
                />
              )}
            />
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
                selector={(state) => state.values.message?.trim().length > 0}
                children={(canSend) => (
                  <button
                    type="submit"
                    disabled={!canSend || aiLoading || !isConnected}
                    className="btn-primary flex items-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    Send
                  </button>
                )}
              />
            )}
          </form>
          
          {!isConnected && (
            <p className="text-center text-xs text-red-400 mt-2">
              Disconnected from server. Reconnecting...
            </p>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
