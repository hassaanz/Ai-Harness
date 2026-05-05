import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import { useForm } from '@tanstack/react-form'
import { Webhook, Plus, Trash2, Save, ToggleLeft, ToggleRight, AlertCircle, CheckCircle, Copy } from 'lucide-react'
import { useState, useEffect } from 'react'

interface WebhookConfig {
  id: string
  name: string
  url: string
  events: string[]
  secret: string
  active: boolean
  createdAt: string
  lastDelivery?: {
    status: 'success' | 'failed'
    timestamp: string
    statusCode?: number
  }
}

const AVAILABLE_EVENTS = [
  { id: 'chat.message.created', label: 'Message Created', description: 'When a new message is sent' },
  { id: 'chat.message.completed', label: 'Message Completed', description: 'When AI finishes responding' },
  { id: 'agent.tool.called', label: 'Tool Called', description: 'When an agent uses a tool' },
  { id: 'user.joined', label: 'User Joined', description: 'When a user joins a chat' },
  { id: 'user.left', label: 'User Left', description: 'When a user leaves a chat' },
  { id: 'monitoring.threshold.exceeded', label: 'Threshold Exceeded', description: 'When usage limits are exceeded' },
]

export const Route = createFileRoute('/settings/webhooks')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  component: WebhooksPage,
})

function WebhooksPage() {
  const { user } = Route.useRouteContext()
  const [webhooks, setWebhooks] = useState<WebhookConfig[]>([])
  const [showAddModal, setShowAddModal] = useState(false)
  const [loading, setLoading] = useState(true)

  // Load webhooks from localStorage
  useEffect(() => {
    const stored = localStorage.getItem('ai-harness-webhooks')
    if (stored) {
      try {
        setWebhooks(JSON.parse(stored))
      } catch {
        console.error('Failed to parse stored webhooks')
      }
    }
    setLoading(false)
  }, [])

  // Save webhooks when they change
  useEffect(() => {
    if (!loading) {
      localStorage.setItem('ai-harness-webhooks', JSON.stringify(webhooks))
    }
  }, [webhooks, loading])

  const toggleWebhook = (id: string) => {
    setWebhooks(webhooks.map(w =>
      w.id === id ? { ...w, active: !w.active } : w
    ))
  }

  const deleteWebhook = (id: string) => {
    if (confirm('Are you sure you want to delete this webhook?')) {
      setWebhooks(webhooks.filter(w => w.id !== id))
    }
  }

  const testWebhook = async (webhook: WebhookConfig) => {
    try {
      const response = await fetch(webhook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Secret': webhook.secret,
          'X-Webhook-Event': 'test',
        },
        body: JSON.stringify({
          event: 'test',
          timestamp: new Date().toISOString(),
          data: { message: 'Test webhook from AI Harness' },
        }),
      })

      const updated = webhooks.map(w =>
        w.id === webhook.id
          ? {
              ...w,
              lastDelivery: {
                status: response.ok ? 'success' : 'failed',
                timestamp: new Date().toISOString(),
                statusCode: response.status,
              },
            }
          : w
      )
      setWebhooks(updated)

      if (response.ok) {
        alert('Webhook test successful!')
      } else {
        alert(`Webhook test failed: ${response.status} ${response.statusText}`)
      }
    } catch (error) {
      const updated = webhooks.map(w =>
        w.id === webhook.id
          ? {
              ...w,
              lastDelivery: {
                status: 'failed',
                timestamp: new Date().toISOString(),
              },
            }
          : w
      )
      setWebhooks(updated)
      alert(`Webhook test failed: ${error instanceof Error ? error.message : 'Network error'}`)
    }
  }

  return (
    <AppLayout user={user}>
      <div className="p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Webhooks</h1>
            <p className="text-sidebar-muted mt-1">
              Configure webhooks to integrate with external services
            </p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Webhook
          </button>
        </div>

        {/* Info Card */}
        <div className="card mb-6 border-blue-600/30 bg-blue-600/5">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 bg-blue-600/20 rounded-lg flex items-center justify-center flex-shrink-0">
              <Webhook className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h3 className="text-sm font-medium text-blue-400">About Webhooks</h3>
              <p className="text-sm text-sidebar-muted mt-1">
                Webhooks allow you to receive real-time notifications when events occur in your AI Harness
                instance. Use them to integrate with Slack, Discord, Zapier, or your own services.
              </p>
            </div>
          </div>
        </div>

        {/* Webhooks List */}
        {loading ? (
          <div className="card text-center py-12">
            <div className="animate-spin w-8 h-8 border-2 border-primary-600 border-t-transparent rounded-full mx-auto mb-4" />
            <p className="text-sidebar-muted">Loading webhooks...</p>
          </div>
        ) : webhooks.length === 0 ? (
          <div className="card text-center py-12">
            <Webhook className="w-16 h-16 mx-auto mb-4 text-sidebar-muted opacity-50" />
            <h2 className="text-lg font-semibold text-white mb-2">No webhooks configured</h2>
            <p className="text-sidebar-muted mb-6">
              Add webhooks to receive notifications about chat events, agent actions, and more
            </p>
            <button
              onClick={() => setShowAddModal(true)}
              className="btn-primary"
            >
              Add Your First Webhook
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {webhooks.map((webhook) => (
              <WebhookCard
                key={webhook.id}
                webhook={webhook}
                onToggle={() => toggleWebhook(webhook.id)}
                onDelete={() => deleteWebhook(webhook.id)}
                onTest={() => testWebhook(webhook)}
              />
            ))}
          </div>
        )}
      </div>

      {showAddModal && (
        <AddWebhookModal
          onClose={() => setShowAddModal(false)}
          onSave={(webhook) => {
            setWebhooks([...webhooks, webhook])
            setShowAddModal(false)
          }}
        />
      )}
    </AppLayout>
  )
}

function WebhookCard({
  webhook,
  onToggle,
  onDelete,
  onTest,
}: {
  webhook: WebhookConfig
  onToggle: () => void
  onDelete: () => void
  onTest: () => void
}) {
  const [showSecret, setShowSecret] = useState(false)
  const [copied, setCopied] = useState(false)

  const copySecret = () => {
    navigator.clipboard.writeText(webhook.secret)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className={`card transition-all ${webhook.active ? '' : 'opacity-60'}`}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-medium text-white">{webhook.name}</h3>
            <span className={`badge ${webhook.active ? 'bg-green-600/20 text-green-400' : 'bg-sidebar-border text-sidebar-muted'}`}>
              {webhook.active ? 'Active' : 'Inactive'}
            </span>
          </div>
          <p className="text-xs text-sidebar-muted mt-1 font-mono">{webhook.url}</p>
          
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs text-sidebar-muted">Secret:</span>
            <code className="text-xs bg-sidebar-accent px-2 py-0.5 rounded font-mono">
              {showSecret ? webhook.secret : '••••••••••••'}
            </code>
            <button
              onClick={() => setShowSecret(!showSecret)}
              className="text-xs text-primary-400 hover:text-primary-300"
            >
              {showSecret ? 'Hide' : 'Show'}
            </button>
            <button
              onClick={copySecret}
              className="text-xs text-primary-400 hover:text-primary-300"
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>

          {webhook.events.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-3">
              {webhook.events.map((event) => (
                <span key={event} className="badge bg-sidebar-accent text-sidebar-muted text-xs">
                  {event.split('.').pop()}
                </span>
              ))}
            </div>
          )}

          {webhook.lastDelivery && (
            <div className="flex items-center gap-2 mt-3">
              {webhook.lastDelivery.status === 'success' ? (
                <>
                  <CheckCircle className="w-4 h-4 text-green-400" />
                  <span className="text-xs text-green-400">
                    Last delivery succeeded
                    {webhook.lastDelivery.statusCode && ` (${webhook.lastDelivery.statusCode})`}
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-red-400" />
                  <span className="text-xs text-red-400">
                    Last delivery failed
                    {webhook.lastDelivery.statusCode && ` (${webhook.lastDelivery.statusCode})`}
                  </span>
                </>
              )}
              <span className="text-xs text-sidebar-muted">
                • {new Date(webhook.lastDelivery.timestamp).toLocaleString()}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 ml-4">
          <button
            onClick={onTest}
            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-sidebar-accent text-sidebar-foreground hover:bg-sidebar-border transition-colors"
          >
            Test
          </button>
          <button
            onClick={onToggle}
            className="p-2 rounded-lg hover:bg-sidebar-accent transition-colors"
            title={webhook.active ? 'Deactivate' : 'Activate'}
          >
            {webhook.active ? (
              <ToggleRight className="w-5 h-5 text-green-400" />
            ) : (
              <ToggleLeft className="w-5 h-5 text-sidebar-muted" />
            )}
          </button>
          <button
            onClick={onDelete}
            className="p-2 rounded-lg text-sidebar-muted hover:text-red-400 hover:bg-red-600/20 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

function AddWebhookModal({ onClose, onSave }: { onClose: () => void; onSave: (webhook: WebhookConfig) => void }) {
  const [selectedEvents, setSelectedEvents] = useState<string[]>([])

  const form = useForm({
    defaultValues: {
      name: '',
      url: '',
      secret: '',
    },
    onSubmit: ({ value }) => {
      const newWebhook: WebhookConfig = {
        id: crypto.randomUUID(),
        name: value.name,
        url: value.url,
        events: selectedEvents,
        secret: value.secret || generateSecret(),
        active: true,
        createdAt: new Date().toISOString(),
      }
      onSave(newWebhook)
    },
  })

  const generateSecret = () => {
    return 'wh_' + Array.from(crypto.getRandomValues(new Uint8Array(32)))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')
  }

  const toggleEvent = (eventId: string) => {
    setSelectedEvents(prev =>
      prev.includes(eventId)
        ? prev.filter(e => e !== eventId)
        : [...prev, eventId]
    )
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div className="card w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-semibold text-white mb-4">Add Webhook</h2>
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
                <label className="block text-sm font-medium text-sidebar-foreground mb-1">
                  Webhook Name
                </label>
                <input
                  id={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="input"
                  placeholder="e.g., Slack Notifications"
                  autoFocus
                />
                {field.state.meta.isTouched && field.state.meta.errors.length > 0 && (
                  <p className="text-red-400 text-sm mt-1">{field.state.meta.errors.join(', ')}</p>
                )}
              </div>
            )}
          />

          <form.Field
            name="url"
            validators={{
              onChange: ({ value }) => {
                if (!value) return 'URL is required'
                try {
                  new URL(value)
                  return undefined
                } catch {
                  return 'Invalid URL'
                }
              },
            }}
            children={(field) => (
              <div>
                <label className="block text-sm font-medium text-sidebar-foreground mb-1">
                  Endpoint URL
                </label>
                <input
                  id={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="input"
                  placeholder="https://hooks.slack.com/services/..."
                />
                {field.state.meta.isTouched && field.state.meta.errors.length > 0 && (
                  <p className="text-red-400 text-sm mt-1">{field.state.meta.errors.join(', ')}</p>
                )}
              </div>
            )}
          />

          <form.Field
            name="secret"
            children={(field) => (
              <div>
                <label className="block text-sm font-medium text-sidebar-foreground mb-1">
                  Secret (optional)
                </label>
                <input
                  type="password"
                  id={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="input"
                  placeholder="Auto-generated if empty"
                />
                <p className="text-xs text-sidebar-muted mt-1">
                  Used to verify webhook signatures. Auto-generated if not provided.
                </p>
              </div>
            )}
          />

          <div>
            <label className="block text-sm font-medium text-sidebar-foreground mb-2">
              Events to Subscribe
            </label>
            <div className="space-y-2">
              {AVAILABLE_EVENTS.map((event) => (
                <label
                  key={event.id}
                  className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    selectedEvents.includes(event.id)
                      ? 'border-primary-500 bg-primary-600/10'
                      : 'border-sidebar-border hover:bg-sidebar-accent'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selectedEvents.includes(event.id)}
                    onChange={() => toggleEvent(event.id)}
                    className="mt-1"
                  />
                  <div>
                    <p className="text-sm font-medium text-white">{event.label}</p>
                    <p className="text-xs text-sidebar-muted">{event.description}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="flex gap-3 justify-end pt-4">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <form.Subscribe
              selector={(state) => state.canSubmit}
              children={(canSubmit) => (
                <button
                  type="submit"
                  disabled={!canSubmit || selectedEvents.length === 0}
                  className="btn-primary flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  Save Webhook
                </button>
              )}
            />
          </div>
        </form>
      </div>
    </div>
  )
}
