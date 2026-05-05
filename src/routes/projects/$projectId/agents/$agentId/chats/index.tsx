import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import { getAgentFn, getChatsFn, createChatFn } from '~/lib/server-fns'
import { useChat, fetchServerSentEvents } from '@tanstack/ai-react'
import { useForm } from '@tanstack/react-form'
import { useState, useEffect, useRef } from 'react'
import { Bot, Send, Plus, MessageSquare, ChevronRight, Loader2 } from 'lucide-react'

export const Route = createFileRoute('/projects/$projectId/agents/$agentId/chats/')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  loader: async ({ params }) => {
    const [agent, chats] = await Promise.all([
      getAgentFn({ data: params.agentId }),
      getChatsFn(),
    ])
    return { agent, chats: chats.filter(c => c.agentId === params.agentId) }
  },
  component: AgentChatsPage,
})

function AgentChatsPage() {
  const { user } = Route.useRouteContext()
  const { agent, chats } = Route.useLoaderData()
  const { params } = Route.useParams()

  return (
    <AppLayout user={user}>
      <div className="p-8">
        <div className="flex items-center gap-2 text-sm text-sidebar-muted mb-2">
          <Link to="/projects" className="hover:text-white">Projects</Link>
          <ChevronRight className="w-4 h-4" />
          <Link to="/projects/$projectId" params={{ projectId: params.projectId }} className="hover:text-white">
            {agent.name}
          </Link>
        </div>

        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">{agent.name}</h1>
            <p className="text-sidebar-muted mt-1">{agent.description}</p>
          </div>
          <button
            onClick={async () => {
              const chat = await createChatFn({
                data: { agentId: agent.id, title: 'New Chat' },
              })
              window.location.href = `/projects/${params.projectId}/agents/${agent.id}/chats/${chat.id}`
            }}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            New Chat
          </button>
        </div>

        <div className="space-y-3">
          {chats.length === 0 ? (
            <div className="card text-center py-16">
              <MessageSquare className="w-16 h-16 mx-auto mb-4 text-sidebar-muted opacity-50" />
              <h2 className="text-lg font-semibold text-white mb-2">No conversations yet</h2>
              <p className="text-sidebar-muted">Start a new chat with this agent</p>
            </div>
          ) : (
            chats.map((chat) => (
              <Link
                key={chat.id}
                to="/projects/$projectId/agents/$agentId/chats/$chatId"
                params={{ projectId: params.projectId, agentId: agent.id, chatId: chat.id }}
                className="card flex items-center gap-4 hover:border-primary-500/50 transition-colors cursor-pointer"
              >
                <div className="w-10 h-10 bg-primary-600/20 rounded-lg flex items-center justify-center">
                  <MessageSquare className="w-5 h-5 text-primary-400" />
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-medium text-white">{chat.title}</h3>
                  <p className="text-xs text-sidebar-muted">{formatDate(chat.updatedAt)}</p>
                </div>
                <ChevronRight className="w-5 h-5 text-sidebar-muted" />
              </Link>
            ))
          )}
        </div>
      </div>
    </AppLayout>
  )
}

function formatDate(date: string): string {
  return new Date(date).toLocaleString()
}
