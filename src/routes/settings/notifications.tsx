import { createFileRoute, redirect } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import { useForm } from '@tanstack/react-form'
import { Bell, Mail, MessageSquare, AlertTriangle, Save } from 'lucide-react'

export const Route = createFileRoute('/settings/notifications')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  component: NotificationsSettingsPage,
})

function NotificationsSettingsPage() {
  const { user } = Route.useRouteContext()

  const form = useForm({
    defaultValues: {
      emailNotifications: true,
      chatAlerts: true,
      usageAlerts: true,
      weeklyReports: false,
      marketingEmails: false,
    },
    onSubmit: async ({ value }) => {
      // TODO: Implement notification settings update
      console.log('Saving notification settings:', value)
      alert('Notification preferences saved!')
    },
  })

  const notificationOptions = [
    {
      id: 'emailNotifications',
      title: 'Email Notifications',
      description: 'Receive email notifications for important events',
      icon: Mail,
    },
    {
      id: 'chatAlerts',
      title: 'Chat Alerts',
      description: 'Get notified when someone mentions you in a chat',
      icon: MessageSquare,
    },
    {
      id: 'usageAlerts',
      title: 'Usage Alerts',
      description: 'Receive alerts when approaching usage limits',
      icon: AlertTriangle,
    },
    {
      id: 'weeklyReports',
      title: 'Weekly Reports',
      description: 'Receive weekly usage and analytics reports',
      icon: Bell,
    },
  ]

  return (
    <div className="card">
      <h2 className="text-lg font-semibold text-white mb-2">Notification Preferences</h2>
      <p className="text-sm text-sidebar-muted mb-6">
        Choose how you want to be notified about activity
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          e.stopPropagation()
          form.handleSubmit()
        }}
        className="space-y-4"
      >
        {notificationOptions.map((option) => (
          <form.Field
            key={option.id}
            name={option.id as any}
            children={(field) => (
              <label className="flex items-start gap-4 p-4 rounded-lg border border-sidebar-border hover:bg-sidebar-accent/50 transition-colors cursor-pointer">
                <div className="w-10 h-10 bg-primary-600/20 rounded-lg flex items-center justify-center flex-shrink-0">
                  <option.icon className="w-5 h-5 text-primary-400" />
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-medium text-white">{option.title}</h3>
                  <p className="text-xs text-sidebar-muted mt-1">{option.description}</p>
                </div>
                <input
                  type="checkbox"
                  checked={field.state.value}
                  onChange={(e) => field.handleChange(e.target.checked)}
                  className="w-5 h-5 mt-1 rounded border-sidebar-border bg-sidebar-accent text-primary-600 focus:ring-primary-500"
                />
              </label>
            )}
          />
        ))}

        <div className="flex justify-end pt-4 border-t border-sidebar-border">
          <form.Subscribe
            selector={(state) => state.canSubmit}
            children={(canSubmit) => (
              <button type="submit" disabled={!canSubmit} className="btn-primary flex items-center gap-2">
                <Save className="w-4 h-4" />
                Save Preferences
              </button>
            )}
          />
        </div>
      </form>
    </div>
  )
}
