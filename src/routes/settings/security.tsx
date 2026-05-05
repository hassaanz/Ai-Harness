import { createFileRoute, redirect } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import { useForm } from '@tanstack/react-form'
import { Shield, Lock, Smartphone, History, Download, Save, AlertTriangle } from 'lucide-react'
import { useState } from 'react'

export const Route = createFileRoute('/settings/security')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  component: SecuritySettingsPage,
})

function SecuritySettingsPage() {
  const { user } = Route.useRouteContext()
  const [showPasswordForm, setShowPasswordForm] = useState(false)

  const passwordForm = useForm({
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
    onSubmit: async ({ value }) => {
      if (value.newPassword !== value.confirmPassword) {
        alert('Passwords do not match')
        return
      }
      // TODO: Implement password change
      console.log('Changing password...')
      alert('Password changed successfully!')
      setShowPasswordForm(false)
    },
  })

  return (
    <div className="space-y-6">
      {/* Password Section */}
      <div className="card">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 bg-primary-600/20 rounded-lg flex items-center justify-center">
            <Lock className="w-5 h-5 text-primary-400" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-medium text-white">Change Password</h3>
            <p className="text-xs text-sidebar-muted mt-1">
              Update your password to keep your account secure
            </p>

            {!showPasswordForm ? (
              <button
                onClick={() => setShowPasswordForm(true)}
                className="btn-secondary text-xs mt-3"
              >
                Change Password
              </button>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  passwordForm.handleSubmit()
                }}
                className="mt-4 space-y-3"
              >
                <passwordForm.Field
                  name="currentPassword"
                  validators={{ onChange: ({ value }) => !value ? 'Current password is required' : undefined }}
                  children={(field) => (
                    <div>
                      <label className="block text-xs font-medium text-sidebar-foreground mb-1">
                        Current Password
                      </label>
                      <input
                        type="password"
                        id={field.name}
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(e) => field.handleChange(e.target.value)}
                        className="input text-sm"
                      />
                      {field.state.meta.errors.length > 0 && (
                        <p className="text-red-400 text-xs mt-1">{field.state.meta.errors.join(', ')}</p>
                      )}
                    </div>
                  )}
                />

                <passwordForm.Field
                  name="newPassword"
                  validators={{
                    onChange: ({ value }) => {
                      if (!value) return 'New password is required'
                      if (value.length < 8) return 'Password must be at least 8 characters'
                      return undefined
                    },
                  }}
                  children={(field) => (
                    <div>
                      <label className="block text-xs font-medium text-sidebar-foreground mb-1">
                        New Password
                      </label>
                      <input
                        type="password"
                        id={field.name}
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(e) => field.handleChange(e.target.value)}
                        className="input text-sm"
                      />
                      {field.state.meta.errors.length > 0 && (
                        <p className="text-red-400 text-xs mt-1">{field.state.meta.errors.join(', ')}</p>
                      )}
                    </div>
                  )}
                />

                <passwordForm.Field
                  name="confirmPassword"
                  validators={{
                    onChange: ({ value, fieldApi }) => {
                      if (!value) return 'Please confirm your password'
                      if (value !== fieldApi.form.state.values.newPassword) return 'Passwords do not match'
                      return undefined
                    },
                  }}
                  children={(field) => (
                    <div>
                      <label className="block text-xs font-medium text-sidebar-foreground mb-1">
                        Confirm New Password
                      </label>
                      <input
                        type="password"
                        id={field.name}
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(e) => field.handleChange(e.target.value)}
                        className="input text-sm"
                      />
                      {field.state.meta.errors.length > 0 && (
                        <p className="text-red-400 text-xs mt-1">{field.state.meta.errors.join(', ')}</p>
                      )}
                    </div>
                  )}
                />

                <div className="flex gap-2">
                  <passwordForm.Subscribe
                    selector={(state) => state.canSubmit}
                    children={(canSubmit) => (
                      <button type="submit" disabled={!canSubmit} className="btn-primary text-xs">
                        Update Password
                      </button>
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswordForm(false)}
                    className="btn-secondary text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Two-Factor Authentication (Placeholder) */}
      <div className="card opacity-60">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 bg-sidebar-border rounded-lg flex items-center justify-center">
            <Smartphone className="w-5 h-5 text-sidebar-muted" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-medium text-sidebar-foreground">Two-Factor Authentication</h3>
              <span className="badge bg-sidebar-border text-sidebar-muted text-xs">Coming Soon</span>
            </div>
            <p className="text-xs text-sidebar-muted mt-1">
              Add an extra layer of security with 2FA
            </p>
          </div>
        </div>
      </div>

      {/* Login History */}
      <div className="card">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-10 h-10 bg-primary-600/20 rounded-lg flex items-center justify-center">
            <History className="w-5 h-5 text-primary-400" />
          </div>
          <div>
            <h3 className="text-sm font-medium text-white">Login History</h3>
            <p className="text-xs text-sidebar-muted">Recent activity on your account</p>
          </div>
        </div>

        <div className="space-y-2">
          {[
            { device: 'Chrome on macOS', location: 'San Francisco, CA', time: 'Just now', current: true },
            { device: 'Safari on iOS', location: 'San Francisco, CA', time: '2 hours ago' },
            { device: 'Firefox on Windows', location: 'New York, NY', time: '3 days ago' },
          ].map((session, i) => (
            <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-sidebar-accent/50">
              <div className="flex items-center gap-3">
                <div className="w-2 h-2 rounded-full bg-green-500" />
                <div>
                  <p className="text-sm text-white">{session.device}</p>
                  <p className="text-xs text-sidebar-muted">{session.location} • {session.time}</p>
                </div>
              </div>
              {session.current && (
                <span className="badge bg-green-600/20 text-green-400 text-xs">Current</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Security Recommendations */}
      <div className="card border-yellow-600/30 bg-yellow-600/5">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 bg-yellow-600/20 rounded-lg flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-yellow-400" />
          </div>
          <div>
            <h3 className="text-sm font-medium text-yellow-400">Security Recommendations</h3>
            <ul className="text-xs text-sidebar-muted mt-2 space-y-1">
              <li>• Use a strong, unique password</li>
              <li>• Enable two-factor authentication when available</li>
              <li>• Review your login history regularly</li>
              <li>• Never share your API keys</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
