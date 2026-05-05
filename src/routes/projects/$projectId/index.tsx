import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import { getProjectFn, getAgentsFn, createAgentFn } from '~/lib/server-fns'
import { useForm } from '@tanstack/react-form'
import { Bot, Plus, MessageSquare, Settings, Trash2, Zap, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { PROVIDER_MODELS, type Provider } from '~/types'
import { deleteAgentFn } from '~/lib/server-fns'

export const Route = createFileRoute('/projects/$projectId/')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  loader: async ({ params }) => {
    const [project, agents] = await Promise.all([
      getProjectFn({ data: params.projectId }),
      getAgentsFn({ data: params.projectId }),
    ])
    return { project, agents }
  },
  component: ProjectPage,
})

function ProjectPage() {
  const { user } = Route.useRouteContext()
  const { project, agents } = Route.useLoaderData()
  const [showCreateModal, setShowCreateModal] = useState(false)

  return (
    <AppLayout user={user}>
      <div className="p-8">
        <div className="flex items-center gap-2 text-sm text-sidebar-muted mb-2">
          <Link to="/projects" className="hover:text-white">Projects</Link>
          <ChevronRight className="w-4 h-4" />
          <span className="text-white">{project.name}</span>
        </div>

        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">{project.name}</h1>
            <p className="text-sidebar-muted mt-1">{project.description}</p>
          </div>
          <div className="flex gap-2">
            <Link
              to="/projects/$projectId/settings"
              params={{ projectId: project.id }}
              className="btn-secondary flex items-center gap-2"
            >
              <Settings className="w-4 h-4" />
              Settings
            </Link>
            <button
              onClick={() => setShowCreateModal(true)}
              className="btn-primary flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              New Agent
            </button>
          </div>
        </div>

        {agents.length === 0 ? (
          <div className="card text-center py-16">
            <Bot className="w-16 h-16 mx-auto mb-4 text-sidebar-muted opacity-50" />
            <h2 className="text-lg font-semibold text-white mb-2">No agents yet</h2>
            <p className="text-sidebar-muted mb-6">Create your first AI agent to start chatting</p>
            <button onClick={() => setShowCreateModal(true)} className="btn-primary">
              Create Agent
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {agents.map((agent) => (
              <AgentCard key={agent.id} agent={agent} projectId={project.id} />
            ))}
          </div>
        )}
      </div>

      {showCreateModal && (
        <CreateAgentModal
          projectId={project.id}
          onClose={() => setShowCreateModal(false)}
        />
      )}
    </AppLayout>
  )
}

function AgentCard({ agent, projectId }: { agent: { id: string; name: string; description: string; provider: string; model: string }; projectId: string }) {
  return (
    <div className="card hover:border-primary-500/50 transition-colors group">
      <Link to="/projects/$projectId/agents/$agentId" params={{ projectId, agentId: agent.id }}>
        <div className="flex items-start justify-between mb-4">
          <div className="w-10 h-10 bg-primary-600/20 rounded-lg flex items-center justify-center">
            <Bot className="w-5 h-5 text-primary-400" />
          </div>
          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Link
              to="/projects/$projectId/agents/$agentId/settings"
              params={{ projectId, agentId: agent.id }}
              className="p-1.5 rounded-lg hover:bg-sidebar-border text-sidebar-muted hover:text-sidebar-foreground"
              onClick={(e) => e.stopPropagation()}
            >
              <Settings className="w-4 h-4" />
            </Link>
            <button
              className="p-1.5 rounded-lg hover:bg-red-600/20 text-sidebar-muted hover:text-red-400"
              onClick={(e) => {
                e.stopPropagation()
                e.preventDefault()
                if (confirm('Delete this agent?')) {
                  deleteAgentFn({ data: agent.id })
                  window.location.reload()
                }
              }}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
        <h3 className="text-lg font-semibold text-white mb-1">{agent.name}</h3>
        <p className="text-sm text-sidebar-muted line-clamp-2 mb-4">{agent.description}</p>
        <div className="flex items-center gap-2 mb-4">
          <span className="badge bg-primary-600/20 text-primary-400">{agent.provider}</span>
          <span className="badge bg-sidebar-border text-sidebar-muted">{agent.model}</span>
        </div>
      </Link>
      <Link
        to="/projects/$projectId/agents/$agentId/chats"
        params={{ projectId, agentId: agent.id }}
        className="text-sm text-primary-400 hover:text-primary-300 flex items-center gap-1"
      >
        <MessageSquare className="w-4 h-4" />
        Start Chat
      </Link>
    </div>
  )
}

function CreateAgentModal({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const form = useForm({
    defaultValues: {
      name: '',
      description: '',
      provider: 'openai' as Provider,
      model: PROVIDER_MODELS.openai[0],
      systemPrompt: 'You are a helpful AI assistant.',
      temperature: 0.7,
      maxTokens: 4096,
    },
    onSubmit: async ({ value }) => {
      await createAgentFn({ data: { projectId, ...value } })
      window.location.reload()
    },
  })

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 overflow-y-auto py-8" onClick={onClose}>
      <div className="card w-full max-w-2xl mx-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-semibold text-white mb-4">Create Agent</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            e.stopPropagation()
            form.handleSubmit()
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-4">
            <form.Field
              name="name"
              validators={{ onChange: ({ value }) => !value ? 'Name is required' : undefined }}
              children={(field) => (
                <div>
                  <label className="block text-sm font-medium text-sidebar-foreground mb-1">Name</label>
                  <input
                    id={field.name}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    className="input"
                    placeholder="My Agent"
                    autoFocus
                  />
                  {field.state.meta.isTouched && field.state.meta.errors.length > 0 && (
                    <p className="text-red-400 text-sm mt-1">{field.state.meta.errors.join(', ')}</p>
                  )}
                </div>
              )}
            />

            <form.Field
              name="description"
              children={(field) => (
                <div>
                  <label className="block text-sm font-medium text-sidebar-foreground mb-1">Description</label>
                  <input
                    id={field.name}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    className="input"
                    placeholder="What does this agent do?"
                  />
                </div>
              )}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <form.Field
              name="provider"
              children={(field) => (
                <div>
                  <label className="block text-sm font-medium text-sidebar-foreground mb-1">Provider</label>
                  <select
                    id={field.name}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => {
                      const provider = e.target.value as Provider
                      field.handleChange(provider)
                      form.setFieldValue('model', PROVIDER_MODELS[provider][0])
                    }}
                    className="input"
                  >
                    <option value="openai">OpenAI</option>
                    <option value="anthropic">Anthropic</option>
                    <option value="ollama">Ollama</option>
                  </select>
                </div>
              )}
            />

            <form.Field
              name="model"
              children={(field) => (
                <div>
                  <label className="block text-sm font-medium text-sidebar-foreground mb-1">Model</label>
                  <select
                    id={field.name}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    className="input"
                  >
                    {form.state.values.provider && PROVIDER_MODELS[form.state.values.provider as Provider]?.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              )}
            />
          </div>

          <form.Field
            name="systemPrompt"
            children={(field) => (
              <div>
                <label className="block text-sm font-medium text-sidebar-foreground mb-1">System Prompt</label>
                <textarea
                  id={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="input min-h-[120px] resize-none"
                  placeholder="You are a helpful AI assistant..."
                />
              </div>
            )}
          />

          <div className="grid grid-cols-2 gap-4">
            <form.Field
              name="temperature"
              children={(field) => (
                <div>
                  <label className="block text-sm font-medium text-sidebar-foreground mb-1">
                    Temperature: {field.state.value}
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="2"
                    step="0.1"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(parseFloat(e.target.value))}
                    className="w-full"
                  />
                </div>
              )}
            />

            <form.Field
              name="maxTokens"
              children={(field) => (
                <div>
                  <label className="block text-sm font-medium text-sidebar-foreground mb-1">Max Tokens</label>
                  <input
                    type="number"
                    id={field.name}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(parseInt(e.target.value))}
                    className="input"
                    min="1"
                    max="128000"
                  />
                </div>
              )}
            />
          </div>

          <div className="flex gap-3 justify-end pt-4">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <form.Subscribe
              selector={(state) => state.canSubmit}
              children={(canSubmit) => (
                <button type="submit" disabled={!canSubmit} className="btn-primary flex items-center gap-2">
                  <Zap className="w-4 h-4" />
                  Create Agent
                </button>
              )}
            />
          </div>
        </form>
      </div>
    </div>
  )
}
