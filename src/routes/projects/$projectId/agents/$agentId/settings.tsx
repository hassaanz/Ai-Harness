import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import { getAgentFn, updateAgentFn, getAgentToolsFn, getMCPConfigsFn } from '~/lib/server-fns'
import { useForm } from '@tanstack/react-form'
import { ChevronRight, Save, Bot, Wrench, Plug, Trash2, Plus, ToggleLeft, ToggleRight } from 'lucide-react'
import { useState } from 'react'
import { PROVIDER_MODELS, type Provider } from '~/types'
import { createAgentToolFn, deleteAgentToolFn, createMCPConfigFn, deleteMCPConfigFn } from '~/lib/server-fns'

export const Route = createFileRoute('/projects/$projectId/agents/$agentId/settings')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  loader: async ({ params }) => {
    const [agent, tools, mcpConfigs] = await Promise.all([
      getAgentFn({ data: params.agentId }),
      getAgentToolsFn({ data: params.agentId }),
      getMCPConfigsFn({ data: params.agentId }),
    ])
    return { agent, tools, mcpConfigs }
  },
  component: AgentSettingsPage,
})

function AgentSettingsPage() {
  const { user } = Route.useRouteContext()
  const { agent, tools, mcpConfigs } = Route.useLoaderData()
  const { params } = Route.useParams()
  const [activeTab, setActiveTab] = useState<'general' | 'tools' | 'mcp'>('general')
  const [showToolModal, setShowToolModal] = useState(false)
  const [showMCPModal, setShowMCPModal] = useState(false)

  const form = useForm({
    defaultValues: {
      name: agent.name,
      description: agent.description || '',
      provider: agent.provider as Provider,
      model: agent.model,
      systemPrompt: agent.systemPrompt || '',
      temperature: agent.temperature,
      maxTokens: agent.maxTokens,
    },
    onSubmit: async ({ value }) => {
      await updateAgentFn({ data: { id: agent.id, ...value } })
      alert('Agent updated successfully')
    },
  })

  return (
    <AppLayout user={user}>
      <div className="p-8">
        <div className="flex items-center gap-2 text-sm text-sidebar-muted mb-8">
          <Link to="/projects" className="hover:text-white">Projects</Link>
          <ChevronRight className="w-4 h-4" />
          <Link to="/projects/$projectId" params={{ projectId: params.projectId }} className="hover:text-white">
            {agent.name}
          </Link>
          <ChevronRight className="w-4 h-4" />
          <span className="text-white">Settings</span>
        </div>

        <div className="flex gap-6">
          <div className="w-48 flex-shrink-0">
            <nav className="space-y-1">
              <button
                onClick={() => setActiveTab('general')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === 'general'
                    ? 'bg-sidebar-active text-white'
                    : 'text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground'
                }`}
              >
                <Bot className="w-4 h-4" />
                General
              </button>
              <button
                onClick={() => setActiveTab('tools')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === 'tools'
                    ? 'bg-sidebar-active text-white'
                    : 'text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground'
                }`}
              >
                <Wrench className="w-4 h-4" />
                Tools
                {tools.length > 0 && (
                  <span className="ml-auto badge bg-primary-600/20 text-primary-400">{tools.length}</span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('mcp')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === 'mcp'
                    ? 'bg-sidebar-active text-white'
                    : 'text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground'
                }`}
              >
                <Plug className="w-4 h-4" />
                MCP Servers
                {mcpConfigs.length > 0 && (
                  <span className="ml-auto badge bg-primary-600/20 text-primary-400">{mcpConfigs.length}</span>
                )}
              </button>
            </nav>
          </div>

          <div className="flex-1">
            {activeTab === 'general' && (
              <div className="card">
                <h2 className="text-lg font-semibold text-white mb-6">Agent Configuration</h2>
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
                          />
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
                          className="input min-h-[150px] resize-none"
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

                  <div className="flex justify-end pt-4">
                    <form.Subscribe
                      selector={(state) => state.canSubmit}
                      children={(canSubmit) => (
                        <button type="submit" disabled={!canSubmit} className="btn-primary flex items-center gap-2">
                          <Save className="w-4 h-4" />
                          Save Changes
                        </button>
                      )}
                    />
                  </div>
                </form>
              </div>
            )}

            {activeTab === 'tools' && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-white">Agent Tools</h2>
                  <button onClick={() => setShowToolModal(true)} className="btn-primary flex items-center gap-2">
                    <Plus className="w-4 h-4" />
                    Add Tool
                  </button>
                </div>
                {tools.length === 0 ? (
                  <div className="card text-center py-12">
                    <Wrench className="w-12 h-12 mx-auto mb-3 text-sidebar-muted opacity-50" />
                    <p className="text-sidebar-muted">No tools configured yet</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {tools.map((tool) => (
                      <div key={tool.id} className="card flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                          tool.enabled ? 'bg-green-600/20' : 'bg-sidebar-border'
                        }`}>
                          <Wrench className="w-5 h-5 text-green-400" />
                        </div>
                        <div className="flex-1">
                          <h3 className="text-sm font-medium text-white">{tool.name}</h3>
                          <p className="text-xs text-sidebar-muted">{tool.description}</p>
                        </div>
                        <span className={`badge ${tool.enabled ? 'bg-green-600/20 text-green-400' : 'bg-sidebar-border text-sidebar-muted'}`}>
                          {tool.enabled ? 'Enabled' : 'Disabled'}
                        </span>
                        <button
                          onClick={() => deleteAgentToolFn({ data: tool.id }).then(() => window.location.reload())}
                          className="p-1.5 rounded-lg hover:bg-red-600/20 text-sidebar-muted hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'mcp' && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-white">MCP Servers</h2>
                  <button onClick={() => setShowMCPModal(true)} className="btn-primary flex items-center gap-2">
                    <Plus className="w-4 h-4" />
                    Add MCP Server
                  </button>
                </div>
                {mcpConfigs.length === 0 ? (
                  <div className="card text-center py-12">
                    <Plug className="w-12 h-12 mx-auto mb-3 text-sidebar-muted opacity-50" />
                    <p className="text-sidebar-muted">No MCP servers configured</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {mcpConfigs.map((config) => (
                      <div key={config.id} className="card flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                          config.enabled ? 'bg-primary-600/20' : 'bg-sidebar-border'
                        }`}>
                          <Plug className="w-5 h-5 text-primary-400" />
                        </div>
                        <div className="flex-1">
                          <h3 className="text-sm font-medium text-white">{config.name}</h3>
                          <p className="text-xs text-sidebar-muted">{config.url}</p>
                        </div>
                        <span className={`badge ${config.enabled ? 'bg-green-600/20 text-green-400' : 'bg-sidebar-border text-sidebar-muted'}`}>
                          {config.enabled ? 'Connected' : 'Disabled'}
                        </span>
                        <button
                          onClick={() => deleteMCPConfigFn({ data: config.id }).then(() => window.location.reload())}
                          className="p-1.5 rounded-lg hover:bg-red-600/20 text-sidebar-muted hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {showToolModal && <CreateToolModal agentId={agent.id} onClose={() => setShowToolModal(false)} />}
      {showMCPModal && <CreateMCPModal agentId={agent.id} onClose={() => setShowMCPModal(false)} />}
    </AppLayout>
  )
}

function CreateToolModal({ agentId, onClose }: { agentId: string; onClose: () => void }) {
  const form = useForm({
    defaultValues: {
      name: '',
      description: '',
      inputSchema: JSON.stringify({ type: 'object', properties: {}, required: [] }, null, 2),
      serverImpl: JSON.stringify({ execute: "async (input) => { return { result: 'Hello' }; }" }, null, 2),
      enabled: true,
    },
    onSubmit: async ({ value }) => {
      await createAgentToolFn({
        data: {
          ...value,
          agentId,
          outputSchema: '',
        },
      })
      window.location.reload()
    },
  })

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div className="card w-full max-w-2xl mx-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-semibold text-white mb-4">Add Tool</h2>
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
                  <input id={field.name} value={field.state.value} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} className="input" placeholder="search_database" />
                </div>
              )}
            />
            <form.Field
              name="description"
              validators={{ onChange: ({ value }) => !value ? 'Description is required' : undefined }}
              children={(field) => (
                <div>
                  <label className="block text-sm font-medium text-sidebar-foreground mb-1">Description</label>
                  <input id={field.name} value={field.state.value} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} className="input" placeholder="Search the database for..." />
                </div>
              )}
            />
          </div>
          <form.Field name="inputSchema" children={(field) => (
            <div>
              <label className="block text-sm font-medium text-sidebar-foreground mb-1">Input Schema (JSON)</label>
              <textarea id={field.name} value={field.state.value} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} className="input font-mono text-xs min-h-[120px]" />
            </div>
          )} />
          <form.Field name="serverImpl" children={(field) => (
            <div>
              <label className="block text-sm font-medium text-sidebar-foreground mb-1">Server Implementation (JSON with execute function)</label>
              <textarea id={field.name} value={field.state.value} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} className="input font-mono text-xs min-h-[120px]" />
            </div>
          )} />
          <div className="flex gap-3 justify-end pt-4">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <form.Subscribe selector={(state) => state.canSubmit} children={(canSubmit) => (
              <button type="submit" disabled={!canSubmit} className="btn-primary">Add Tool</button>
            )} />
          </div>
        </form>
      </div>
    </div>
  )
}

function CreateMCPModal({ agentId, onClose }: { agentId: string; onClose: () => void }) {
  const form = useForm({
    defaultValues: {
      name: '',
      url: '',
      headers: '{}',
      enabled: true,
    },
    onSubmit: async ({ value }) => {
      await createMCPConfigFn({
        data: {
          ...value,
          agentId,
          headers: JSON.parse(value.headers),
        },
      })
      window.location.reload()
    },
  })

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div className="card w-full max-w-lg mx-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-semibold text-white mb-4">Add MCP Server</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            e.stopPropagation()
            form.handleSubmit()
          }}
          className="space-y-4"
        >
          <form.Field
            name="name"
            validators={{ onChange: ({ value }) => !value ? 'Name is required' : undefined }}
            children={(field) => (
              <div>
                <label className="block text-sm font-medium text-sidebar-foreground mb-1">Name</label>
                <input id={field.name} value={field.state.value} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} className="input" placeholder="My MCP Server" />
              </div>
            )}
          />
          <form.Field
            name="url"
            validators={{ onChange: ({ value }) => !value ? 'URL is required' : undefined }}
            children={(field) => (
              <div>
                <label className="block text-sm font-medium text-sidebar-foreground mb-1">Server URL</label>
                <input id={field.name} value={field.state.value} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} className="input" placeholder="http://localhost:3001/mcp" />
              </div>
            )}
          />
          <form.Field name="headers" children={(field) => (
            <div>
              <label className="block text-sm font-medium text-sidebar-foreground mb-1">Headers (JSON)</label>
              <textarea id={field.name} value={field.state.value} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} className="input font-mono text-xs min-h-[80px]" />
            </div>
          )} />
          <div className="flex gap-3 justify-end pt-4">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <form.Subscribe selector={(state) => state.canSubmit} children={(canSubmit) => (
              <button type="submit" disabled={!canSubmit} className="btn-primary">Add Server</button>
            )} />
          </div>
        </form>
      </div>
    </div>
  )
}
