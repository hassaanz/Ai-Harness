import { createFileRoute, redirect, Link, Outlet } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import { Key, Webhook, User, Bell, Shield, Database } from 'lucide-react'
import { cn } from '~/lib/utils'
import { useLocation } from '@tanstack/react-router'

export const Route = createFileRoute('/settings')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  component: SettingsLayout,
})

const settingsNav = [
  { name: 'API Keys', href: '/settings/api-keys', icon: Key, description: 'Manage AI provider keys' },
  { name: 'Webhooks', href: '/settings/webhooks', icon: Webhook, description: 'Configure integrations' },
  { name: 'Profile', href: '/settings/profile', icon: User, description: 'Update your profile' },
  { name: 'Notifications', href: '/settings/notifications', icon: Bell, description: 'Notification preferences' },
  { name: 'Security', href: '/settings/security', icon: Shield, description: 'Password & 2FA' },
  { name: 'Database', href: '/settings/database', icon: Database, description: 'Backup & restore' },
]

function SettingsLayout() {
  const { user } = Route.useRouteContext()
  const location = useLocation()

  // If we're at /settings exactly, show the settings overview
  if (location.pathname === '/settings') {
    return (
      <AppLayout user={user}>
        <div className="p-8">
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-white">Settings</h1>
            <p className="text-sidebar-muted mt-1">
              Manage your account, API keys, and integrations
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {settingsNav.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  className="card hover:border-primary-500/50 transition-colors group"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 bg-primary-600/20 rounded-lg flex items-center justify-center group-hover:bg-primary-600/30 transition-colors">
                      <Icon className="w-5 h-5 text-primary-400" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-sm font-medium text-white group-hover:text-primary-400 transition-colors">
                        {item.name}
                      </h3>
                      <p className="text-xs text-sidebar-muted mt-1">{item.description}</p>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        </div>
      </AppLayout>
    )
  }

  // Otherwise, render the nested route
  return (
    <AppLayout user={user}>
      <div className="p-8">
        <div className="flex gap-6">
          {/* Settings Sidebar */}
          <div className="w-64 flex-shrink-0">
            <nav className="space-y-1">
              {settingsNav.map((item) => {
                const Icon = item.icon
                const isActive = location.pathname === item.href
                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-sidebar-active text-white'
                        : 'text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground'
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    {item.name}
                  </Link>
                )
              })}
            </nav>
          </div>

          {/* Settings Content */}
          <div className="flex-1">
            <Outlet />
          </div>
        </div>
      </div>
    </AppLayout>
  )
}
