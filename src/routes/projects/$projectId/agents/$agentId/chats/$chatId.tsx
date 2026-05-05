import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import { getAgentFn, getChatFn, updateChatFn } from '~/lib/server-fns'
import { useChat, fetchServerSentEvents } from '@tanstack/ai-react'
import { useForm } from '@tanstack/react-form'
import { useState, useEffect, useRef, useCallback } from 'react'
import { Bot, Send, ChevronRight, Loader2, Settings, Wrench, Square } from 'lucide-react'

export const Route = createFileRoute('/projects/$projectId/agents/$agentId/chats/$chatId')({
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
  component: ChatPage,
})

function ChatPage() {
  const { user } = Route.useRouteContext()
  const { agent, chat } = Route.useLoaderData()
  const { params } = Route.useParams()
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const [titleEdited, setTitleEdited] = useState(false)

  const {
    messages,
    sendMessage,
    isLoading,
    error,
    stop,
  } = useChat({
    connection: fetchServerSentEvents('/api/chat', {
      headers: { 'Content-Type': 'application/json' },
    }),
    body: {
      agentId: agent.id,
      conversationId: chat.id,
    },
    onFinish: async () => {
      if (messages.length === 2 && !titleEdited) {
        const firstUserMessage = messages.find(m => m.role === 'user')
        if (firstUserMessage) {
          const title = firstUserMessage.content.slice(0, 50) + (firstUserMessage.content.length > 50 ? '...' : '')
          await updateChatFn({ data: { id: chat.id, title } })
          setTitleEdited(true)
        }
      }
    },
  })

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const form = useForm({
    defaultValues: {
      message: '',
    },
    onSubmit: async ({ value }) => {
      if (value.message.trim()) {
        sendMessage(value.message.trim())
        form.reset()
      }
    },
  })

  return (
    <AppLayout user={user}>
      <div className="flex flex-col h-screen">
        <div className="border-b border-sidebar-border px-6 py-4 flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm text-sidebar-muted">
            <Link to="/projects" className="hover:text-white">Projects</Link>
            <ChevronRight className="w-4 h-4" />
            <Link to="/projects/$projectId/agents/$agentId/chats" params={{ projectId: params.projectId, agentId: agent.id }} className="hover:text-white">
              {agent.name}
            </Link>
            <ChevronRight className="w-4 h-4" />
            <span className="text-white">{chat.title}</span>
          </div>
          <div className="ml-auto flex gap-2">
            <Link
              to="/projects/$projectId/agents/$agentId/settings"
              params={{ projectId: params.projectId, agentId: agent.id }}
              className="btn-secondary flex items-center gap-2 text-sm"
            >
              <Settings className="w-4 h-4" />
              Agent Settings
            </Link>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="w-16 h-16 bg-primary-600/20 rounded-2xl flex items-center justify-center mb-4">
                <Bot className="w-8 h-8 text-primary-400" />
              </div>
              <h2 className="text-xl font-semibold text-white mb-2">Start a conversation</h2>
              <p className="text-sidebar-muted max-w-md">
                Send a message to {agent.name}. This agent uses {agent.provider}'s {agent.model} model.
              </p>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-6">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex gap-4 ${message.role === 'user' ? 'justify-end' : ''}`}
                >
                  {message.role === 'assistant' && (
                    <div className="w-8 h-8 bg-primary-600/20 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Bot className="w-4 h-4 text-primary-400" />
                    </div>
                  )}
                  <div
                    className={`rounded-2xl px-4 py-3 max-w-[80%] ${
                      message.role === 'user'
                        ? 'bg-primary-600 text-white'
                        : message.role === 'tool'
                        ? 'bg-yellow-600/20 text-yellow-300 border border-yellow-600/30'
                        : 'bg-sidebar-accent text-sidebar-foreground'
                    }`}
                  >
                    {message.parts?.map((part, idx) => {
                      if (part.type === 'text') {
                        return (
                          <div key={idx} className="whitespace-pre-wrap">{part.content}</div>
                        )
                      }
                      if (part.type === 'tool-call') {
                        return (
                          <div key={idx} className="my-2 p-3 bg-sidebar rounded-lg border border-sidebar-border">
                            <div className="flex items-center gap-2 mb-2">
                              <Wrench className="w-4 h-4 text-primary-400" />
                              <span className="text-sm font-medium text-white">{part.name}</span>
                              <span className={`badge ${
                                part.state === 'running' ? 'bg-yellow-600/20 text-yellow-400' :
                                part.state === 'completed' ? 'bg-green-600/20 text-green-400' :
                                part.state === 'error' ? 'bg-red-600/20 text-red-400' :
                                'bg-sidebar-border text-sidebar-muted'
                              }`}>
                                {part.state}
                              </span>
                            </div>
                            {part.input && (
                              <pre className="text-xs text-sidebar-muted bg-sidebar-accent p-2 rounded overflow-x-auto">
                                {JSON.stringify(part.input, null, 2)}
                              </pre>
                            )}
                            {part.output && (
                              <pre className="text-xs text-green-400 bg-sidebar-accent p-2 rounded overflow-x-auto mt-2">
                                {JSON.stringify(part.output, null, 2)}
                              </pre>
                            )}
                          </div>
                        )
                      }
                      return null
                    })}
                    {!message.parts && message.content && (
                      <div className="whitespace-pre-wrap">{message.content}</div>
                    )}
                  </div>
                  {message.role === 'user' && (
                    <div className="w-8 h-8 bg-sidebar-accent rounded-lg flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-medium text-sidebar-foreground">
                        {user.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  )}
                </div>
              ))}
              {isLoading && (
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
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {error && (
          <div className="px-6 py-2 bg-red-600/20 border-t border-red-600/30 text-red-400 text-sm text-center">
            Error: {error.message}
          </div>
        )}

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
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="input flex-1"
                  placeholder={`Message ${agent.name}...`}
                  disabled={isLoading}
                  autoFocus
                />
              )}
            />
            {isLoading ? (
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
                    disabled={!canSend || isLoading}
                    className="btn-primary flex items-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    Send
                  </button>
                )}
              />
            )}
          </form>
        </div>
      </div>
    </AppLayout>
  )
}
