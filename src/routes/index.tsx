import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import {
  getRecentChatsFn,
  getMonitoringStatsFn,
  getProjectsFn,
} from '~/lib/server-fns'
import { Bot, MessageSquare, Clock, TrendingUp, AlertTriangle, FolderOpen } from 'lucide-react'

export const Route = createFileRoute('/')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  loader: async ({ context }) => {
    const [recentChats, stats, projects] = await Promise.all([
      getRecentChatsFn(),
      getMonitoringStatsFn(),
      getProjectsFn(),
    ])
    return { recentChats, stats, projects }
  },
  component: DashboardPage,
})

function DashboardPage() {
  const { user } = Route.useRouteContext()
  const { recentChats, stats, projects } = Route.useLoaderData()

  return (
    <AppLayout user={user}>
      <div className="p-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-sidebar-muted mt-1">Welcome back, {user.name}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            icon={MessageSquare}
            label="Total Chats"
            value={stats.totalChats.toLocaleString()}
            sublabel={`${stats.todayChats} today`}
            color="primary"
          />
          <StatCard
            icon={TrendingUp}
            label="Tokens Used"
            value={formatNumber(stats.totalTokens)}
            sublabel={`${formatNumber(stats.todayTokens)} today`}
            color="green"
          />
          <StatCard
            icon={Clock}
            label="Avg Latency"
            value={`${stats.avgLatency}ms`}
            sublabel="Last 24 hours"
            color="yellow"
          />
          <StatCard
            icon={AlertTriangle}
            label="Errors"
            value={stats.errorCount.toString()}
            sublabel={`${stats.errorCount > 0 ? 'Needs attention' : 'All good'}`}
            color={stats.errorCount > 0 ? 'red' : 'green'}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white">Recent Chats</h2>
              <Link to="/projects" className="text-sm text-primary-400 hover:text-primary-300">
                View all
              </Link>
            </div>
            {recentChats.length === 0 ? (
              <div className="text-center py-8 text-sidebar-muted">
                <MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No chats yet</p>
                <Link to="/projects" className="text-primary-400 hover:text-primary-300 text-sm mt-2 inline-block">
                  Create your first agent
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {recentChats.slice(0, 5).map((chat) => (
                  <Link
                    key={chat.id}
                    to="/projects/$projectId/agents/$agentId/chats/$chatId"
                    params={{
                      projectId: 'default',
                      agentId: chat.agentId,
                      chatId: chat.id,
                    }}
                    className="block p-3 rounded-lg bg-sidebar hover:bg-sidebar-accent transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-primary-600/20 rounded-lg flex items-center justify-center">
                        <Bot className="w-4 h-4 text-primary-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate">{chat.title}</p>
                        <p className="text-xs text-sidebar-muted">{chat.agentName} · {chat.projectName}</p>
                      </div>
                      <span className="text-xs text-sidebar-muted">
                        {formatDate(chat.updatedAt)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white">Your Projects</h2>
              <Link to="/projects" className="text-sm text-primary-400 hover:text-primary-300">
                View all
              </Link>
            </div>
            {projects.length === 0 ? (
              <div className="text-center py-8 text-sidebar-muted">
                <FolderOpen className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No projects yet</p>
                <Link to="/projects" className="text-primary-400 hover:text-primary-300 text-sm mt-2 inline-block">
                  Create your first project
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {projects.slice(0, 5).map((project) => (
                  <Link
                    key={project.id}
                    to="/projects/$projectId"
                    params={{ projectId: project.id }}
                    className="block p-3 rounded-lg bg-sidebar hover:bg-sidebar-accent transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-primary-600/20 rounded-lg flex items-center justify-center">
                        <FolderOpen className="w-4 h-4 text-primary-400" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-white">{project.name}</p>
                        <p className="text-xs text-sidebar-muted line-clamp-1">{project.description}</p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
  sublabel,
  color,
}: {
  icon: typeof Bot
  label: string
  value: string
  sublabel: string
  color: string
}) {
  const colorClasses: Record<string, string> = {
    primary: 'bg-primary-600/20 text-primary-400',
    green: 'bg-green-600/20 text-green-400',
    yellow: 'bg-yellow-600/20 text-yellow-400',
    red: 'bg-red-600/20 text-red-400',
  }

  return (
    <div className="card">
      <div className="flex items-center gap-4">
        <div className={cn('w-12 h-12 rounded-lg flex items-center justify-center', colorClasses[color])}>
          <Icon className="w-6 h-6" />
        </div>
        <div>
          <p className="text-sm text-sidebar-muted">{label}</p>
          <p className="text-2xl font-bold text-white">{value}</p>
          <p className="text-xs text-sidebar-muted">{sublabel}</p>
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
  const hours = Math.floor(diff / (1000 * 60 * 60))
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))

  if (hours === 0) return 'Just now'
  if (hours < 24) return `${hours}h ago`
  if (days < 7) return `${days}d ago`
  return d.toLocaleDateString()
}
