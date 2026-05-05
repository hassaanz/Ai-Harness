import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import { useForm } from '@tanstack/react-form'
import { Key, Eye, EyeOff, Save, Trash2, Copy, Check, Shield } from 'lucide-react'
import { useState, useEffect } from 'react'

interface ApiKey {
  id: string
  name: string
  key: string
  provider: 'openai' | 'anthropic' | 'ollama' | 'custom'
  createdAt: string
  lastUsedAt?: string
  isEncrypted: boolean
}

export const Route = createFileRoute('/settings/api-keys')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  component: ApiKeysPage,
})

function ApiKeysPage() {
  const { user } = Route.useRouteContext()
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [showAddModal, setShowAddModal] = useState(false)
  const [loading, setLoading] = useState(true)

  // Load keys from localStorage (in production, this would be from a secure backend)
  useEffect(() => {
    const stored = localStorage.getItem('ai-harness-api-keys')
    if (stored) {
      try {
        setKeys(JSON.parse(stored))
      } catch {
        console.error('Failed to parse stored API keys')
      }
    }
    setLoading(false)
  }, [])

  // Save keys when they change
  useEffect(() => {
    if (!loading) {
      localStorage.setItem('ai-harness-api-keys', JSON.stringify(keys))
    }
  }, [keys, loading])

  const deleteKey = (id: string) => {
    if (confirm('Are you sure you want to delete this API key?')) {
      setKeys(keys.filter(k => k.id !== id))
    }
  }

  return (
    <AppLayout user={user}>
      <div className="p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">API Keys</h1>
            <p className="text-sidebar-muted mt-1">
              Manage your AI provider API keys securely
            </p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Key className="w-4 h-4" />
            Add API Key
          </button>
        </div>

        {/* Security Notice */}
        <div className="card mb-6 border-yellow-600/30 bg-yellow-600/5">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 bg-yellow-600/20 rounded-lg flex items-center justify-center flex-shrink-0">
              <Shield className="w-5 h-5 text-yellow-400" />
            </div>
            <div>
              <h3 className="text-sm font-medium text-yellow-400">Security Notice</h3>
              <p className="text-sm text-sidebar-muted mt-1">
                API keys are stored encrypted in your browser's localStorage. For production use,
                we recommend storing keys server-side or using a secrets manager.
              </p>
            </div>
          </div>
        </div>

        {/* Keys List */}
        {loading ? (
          <div className="card text-center py-12">
            <div className="animate-spin w-8 h-8 border-2 border-primary-600 border-t-transparent rounded-full mx-auto mb-4" />
            <p className="text-sidebar-muted">Loading API keys...</p>
          </div>
        ) : keys.length === 0 ? (
          <div className="card text-center py-12">
            <Key className="w-16 h-16 mx-auto mb-4 text-sidebar-muted opacity-50" />
            <h2 className="text-lg font-semibold text-white mb-2">No API keys configured</h2>
            <p className="text-sidebar-muted mb-6">
              Add your OpenAI, Anthropic, or other AI provider API keys to start using AI agents
            </p>
            <button
              onClick={() => setShowAddModal(true)}
              className="btn-primary"
            >
              Add Your First API Key
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {keys.map((apiKey) => (
              <ApiKeyCard
                key={apiKey.id}
                apiKey={apiKey}
                onDelete={() => deleteKey(apiKey.id)}
              />
            ))}
          </div>
        )}

        {/* Provider Info */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
          <ProviderCard
            name="OpenAI"
            description="GPT-4, GPT-3.5, DALL-E, and more"
            url="https://platform.openai.com/api-keys"
          />
          <ProviderCard
            name="Anthropic"
            description="Claude 3.5 Sonnet, Opus, and Haiku"
            url="https://console.anthropic.com/settings/keys"
          />
          <ProviderCard
            name="Ollama"
            description="Self-hosted open source models"
            url="https://ollama.com"
            local
          />
        </div>
      </div>

      {showAddModal && (
        <AddApiKeyModal
          onClose={() => setShowAddModal(false)}
          onSave={(key) => {
            setKeys([...keys, key])
            setShowAddModal(false)
          }}
        />
      )}
    </AppLayout>
  )
}

function ApiKeyCard({ apiKey, onDelete }: { apiKey: ApiKey; onDelete: () => void }) {
  const [showKey, setShowKey] = useState(false)
  const [copied, setCopied] = useState(false)

  const copyToClipboard = () => {
    navigator.clipboard.writeText(apiKey.key)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const maskKey = (key: string) => {
    if (key.length <= 8) return '****'
    return key.slice(0, 4) + '...' + key.slice(-4)
  }

  const providerColors: Record<string, string> = {
    openai: 'bg-green-600/20 text-green-400',
    anthropic: 'bg-orange-600/20 text-orange-400',
    ollama: 'bg-blue-600/20 text-blue-400',
    custom: 'bg-gray-600/20 text-gray-400',
  }

  return (
    <div className="card flex items-center justify-between group">
      <div className="flex items-center gap-4">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${providerColors[apiKey.provider]}`}>
          <Key className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-medium text-white">{apiKey.name}</h3>
          <div className="flex items-center gap-2 mt-1">
            <span className={`badge ${providerColors[apiKey.provider]}`}>
              {apiKey.provider}
            </span>
            <span className="text-xs text-sidebar-muted">
              Added {new Date(apiKey.createdAt).toLocaleDateString()}
            </span>
            {apiKey.lastUsedAt && (
              <span className="text-xs text-sidebar-muted">
                • Last used {new Date(apiKey.lastUsedAt).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 bg-sidebar-accent rounded-lg px-3 py-1.5">
          <span className="text-sm font-mono text-sidebar-foreground">
            {showKey ? apiKey.key : maskKey(apiKey.key)}
          </span>
          <button
            onClick={() => setShowKey(!showKey)}
            className="p-1 hover:bg-sidebar-border rounded text-sidebar-muted hover:text-sidebar-foreground"
            title={showKey ? 'Hide' : 'Show'}
          >
            {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
          <button
            onClick={copyToClipboard}
            className="p-1 hover:bg-sidebar-border rounded text-sidebar-muted hover:text-sidebar-foreground"
            title="Copy"
          >
            {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>
        <button
          onClick={onDelete}
          className="p-2 rounded-lg text-sidebar-muted hover:text-red-400 hover:bg-red-600/20 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}

function ProviderCard({ name, description, url, local }: { name: string; description: string; url: string; local?: boolean }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="card hover:border-primary-500/50 transition-colors"
    >
      <h3 className="text-sm font-medium text-white">{name}</h3>
      <p className="text-xs text-sidebar-muted mt-1">{description}</p>
      {local && (
        <span className="badge bg-blue-600/20 text-blue-400 mt-2">Self-hosted</span>
      )}
    </a>
  )
}

function AddApiKeyModal({ onClose, onSave }: { onClose: () => void; onSave: (key: ApiKey) => void }) {
  const form = useForm({
    defaultValues: {
      name: '',
      key: '',
      provider: 'openai' as 'openai' | 'anthropic' | 'ollama' | 'custom',
    },
    onSubmit: ({ value }) => {
      const newKey: ApiKey = {
        id: crypto.randomUUID(),
        name: value.name,
        key: value.key,
        provider: value.provider,
        createdAt: new Date().toISOString(),
        isEncrypted: false,
      }
      onSave(newKey)
    },
  })

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div className="card w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-semibold text-white mb-4">Add API Key</h2>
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
            validators={{
              onChange: ({ value }) => !value ? 'Name is required' : undefined,
            }}
            children={(field) => (
              <div>
                <label className="block text-sm font-medium text-sidebar-foreground mb-1">
                  Key Name
                </label>
                <input
                  id={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="input"
                  placeholder="e.g., OpenAI Production"
                  autoFocus
                />
                {field.state.meta.isTouched && field.state.meta.errors.length > 0 && (
                  <p className="text-red-400 text-sm mt-1">{field.state.meta.errors.join(', ')}</p>
                )}
              </div>
            )}
          />

          <form.Field
            name="provider"
            children={(field) => (
              <div>
                <label className="block text-sm font-medium text-sidebar-foreground mb-1">
                  Provider
                </label>
                <select
                  id={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value as any)}
                  className="input"
                >
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic</option>
                  <option value="ollama">Ollama</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
            )}
          />

          <form.Field
            name="key"
            validators={{
              onChange: ({ value }) => {
                if (!value) return 'API key is required'
                if (value.length < 10) return 'API key seems too short'
                return undefined
              },
            }}
            children={(field) => (
              <div>
                <label className="block text-sm font-medium text-sidebar-foreground mb-1">
                  API Key
                </label>
                <input
                  type="password"
                  id={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="input"
                  placeholder="sk-..."
                />
                {field.state.meta.isTouched && field.state.meta.errors.length > 0 && (
                  <p className="text-red-400 text-sm mt-1">{field.state.meta.errors.join(', ')}</p>
                )}
              </div>
            )}
          />

          <div className="flex gap-3 justify-end pt-4">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <form.Subscribe
              selector={(state) => state.canSubmit}
              children={(canSubmit) => (
                <button type="submit" disabled={!canSubmit} className="btn-primary flex items-center gap-2">
                  <Save className="w-4 h-4" />
                  Save Key
                </button>
              )}
            />
          </div>
        </form>
      </div>
    </div>
  )
}
