import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import { getMonitoringStatsFn, getMonitoringEventsFn } from '~/lib/server-fns'
import { BarChart3, TrendingUp, Zap, AlertTriangle, Clock, DollarSign, ChevronRight } from 'lucide-react'

export const Route = createFileRoute('/monitoring')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  loader: async () => {
    const [stats, events] = await Promise.all([
      getMonitoringStatsFn(),
      getMonitoringEventsFn(),
    ])
    return { stats, events }
  },
  component: MonitoringPage,
})

function MonitoringPage() {
  const { user } = Route.useRouteContext()
  const { stats, events } = Route.useLoaderData()

  return (
    <AppLayout user={user}>
      <div className="p-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white">Monitoring</h1>
          <p className="text-sidebar-muted mt-1">Track AI usage, performance, and errors</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            icon={BarChart3}
            label="Total Chats"
            value={stats.totalChats.toLocaleString()}
            change={stats.todayChats > 0 ? `${stats.todayChats} today` : 'No activity today'}
            color="primary"
          />
          <StatCard
            icon={Zap}
            label="Tokens Processed"
            value={formatNumber(stats.totalTokens)}
            change={`${formatNumber(stats.todayTokens)} today`}
            color="green"
          />
          <StatCard
            icon={Clock}
            label="Avg Response Time"
            value={`${stats.avgLatency}ms`}
            change={stats.avgLatency < 2000 ? 'Good' : 'Slow'}
            color={stats.avgLatency < 2000 ? 'green' : 'yellow'}
          />
          <StatCard
            icon={DollarSign}
            label="Estimated Cost"
            value={`$${stats.totalCost.toFixed(4)}`}
            change={`$${stats.todayCost.toFixed(4)} today`}
            color="yellow"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="card">
            <h3 className="text-sm font-medium text-sidebar-muted mb-4">Token Distribution</h3>
            <div className="flex items-center justify-center h-32">
              <div className="text-center">
                <p className="text-3xl font-bold text-white">{formatNumber(stats.totalTokens)}</p>
                <p className="text-xs text-sidebar-muted">total tokens</p>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="text-sm font-medium text-sidebar-muted mb-4">Error Rate</h3>
            <div className="flex items-center justify-center h-32">
              <div className="text-center">
                <p className={`text-3xl font-bold ${stats.errorCount > 0 ? 'text-red-400' : 'text-green-400'}`}>
                  {stats.totalChats > 0
                    ? ((stats.errorCount / stats.totalChats) * 100).toFixed(1)
                    : 0}%
                </p>
                <p className="text-xs text-sidebar-muted">{stats.errorCount} errors</p>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="text-sm font-medium text-sidebar-muted mb-4">Latency P50</h3>
            <div className="flex items-center justify-center h-32">
              <div className="text-center">
                <p className="text-3xl font-bold text-white">{stats.avgLatency}ms</p>
                <p className="text-xs text-sidebar-muted">average</p>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-white mb-4">Recent Events</h3>
          {events.length === 0 ? (
            <div className="text-center py-8 text-sidebar-muted">
              <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No events recorded yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-sidebar-border">
                    <th className="text-left py-3 px-4 text-sm font-medium text-sidebar-muted">Type</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-sidebar-muted">Tokens</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-sidebar-muted">Latency</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-sidebar-muted">Cost</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-sidebar-muted">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {events.slice(0, 20).map((event) => (
                    <tr key={event.id} className="border-b border-sidebar-border/50 hover:bg-sidebar-accent/50">
                      <td className="py-3 px-4">
                        <span className={`badge ${
                          event.eventType === 'error' ? 'bg-red-600/20 text-red-400' :
                          event.eventType === 'tool_call' ? 'bg-primary-600/20 text-primary-400' :
                          event.eventType === 'chat_complete' ? 'bg-green-600/20 text-green-400' :
                          'bg-sidebar-border text-sidebar-muted'
                        }`}>
                          {event.eventType}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-sm text-sidebar-foreground">
                        {(event.tokensIn + event.tokensOut).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-sm text-sidebar-foreground">
                        {event.latencyMs}ms
                      </td>
                      <td className="py-3 px-4 text-sm text-sidebar-foreground">
                        ${event.cost.toFixed(4)}
                      </td>
                      <td className="py-3 px-4 text-sm text-sidebar-muted">
                        {formatDate(event.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
  change,
  color,
}: {
  icon: typeof BarChart3
  label: string
  value: string
  change: string
  color: string
}) {
  const colors: Record<string, { bg: string; text: string }> = {
    primary: { bg: 'bg-primary-600/20', text: 'text-primary-400' },
    green: { bg: 'bg-green-600/20', text: 'text-green-400' },
    yellow: { bg: 'bg-yellow-600/20', text: 'text-yellow-400' },
    red: { bg: 'bg-red-600/20', text: 'text-red-400' },
  }

  return (
    <div className="card">
      <div className="flex items-center gap-4">
        <div className={`${colors[color].bg} w-12 h-12 rounded-lg flex items-center justify-center`}>
          <Icon className={`w-6 h-6 ${colors[color].text}`} />
        </div>
        <div>
          <p className="text-sm text-sidebar-muted">{label}</p>
          <p className="text-2xl font-bold text-white">{value}</p>
          <p className="text-xs text-sidebar-muted">{change}</p>
        </div>
      </div>
    </div>
  )
}

function formatNumber(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`
  return n.toString()
}

function formatDate(date: string): string {
  const d = new Date(date)
  const now = new Date()
  const diff = now.getTime() - d.getTime()
  const minutes = Math.floor(diff / (1000 * 60))
  const hours = Math.floor(diff / (1000 * 60 * 60))

  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  return d.toLocaleDateString()
}
