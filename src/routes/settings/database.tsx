import { createFileRoute, redirect } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import { Database, Download, Upload, Trash2, AlertTriangle, Clock, HardDrive } from 'lucide-react'
import { useState } from 'react'

export const Route = createFileRoute('/settings/database')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  component: DatabaseSettingsPage,
})

function DatabaseSettingsPage() {
  const { user } = Route.useRouteContext()
  const [isBackingUp, setIsBackingUp] = useState(false)
  const [showResetModal, setShowResetModal] = useState(false)

  const handleBackup = async () => {
    setIsBackingUp(true)
    // TODO: Implement actual backup
    await new Promise(resolve => setTimeout(resolve, 2000))
    setIsBackingUp(false)
    alert('Backup created successfully!')
  }

  const handleReset = async () => {
    // TODO: Implement actual reset
    alert('This would reset all data. Feature disabled for safety.')
    setShowResetModal(false)
  }

  // Mock stats
  const stats = {
    totalSize: '2.4 MB',
    lastBackup: 'Never',
    tables: 9,
    rows: 1247,
  }

  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="card text-center">
          <Database className="w-8 h-8 text-primary-400 mx-auto mb-2" />
          <p className="text-2xl font-bold text-white">{stats.totalSize}</p>
          <p className="text-xs text-sidebar-muted">Total Size</p>
        </div>
        <div className="card text-center">
          <Clock className="w-8 h-8 text-primary-400 mx-auto mb-2" />
          <p className="text-2xl font-bold text-white">{stats.lastBackup}</p>
          <p className="text-xs text-sidebar-muted">Last Backup</p>
        </div>
        <div className="card text-center">
          <HardDrive className="w-8 h-8 text-primary-400 mx-auto mb-2" />
          <p className="text-2xl font-bold text-white">{stats.tables}</p>
          <p className="text-xs text-sidebar-muted">Tables</p>
        </div>
        <div className="card text-center">
          <Download className="w-8 h-8 text-primary-400 mx-auto mb-2" />
          <p className="text-2xl font-bold text-white">{stats.rows}</p>
          <p className="text-xs text-sidebar-muted">Total Rows</p>
        </div>
      </div>

      {/* Backup & Export */}
      <div className="card">
        <h3 className="text-sm font-medium text-white mb-4">Backup & Export</h3>
        
        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 rounded-lg bg-sidebar-accent/50">
            <div className="flex items-center gap-3">
              <Download className="w-5 h-5 text-primary-400" />
              <div>
                <p className="text-sm text-white">Export Database</p>
                <p className="text-xs text-sidebar-muted">Download a complete backup of your data</p>
              </div>
            </div>
            <button
              onClick={handleBackup}
              disabled={isBackingUp}
              className="btn-secondary text-sm"
            >
              {isBackingUp ? 'Creating...' : 'Export'}
            </button>
          </div>

          <div className="flex items-center justify-between p-4 rounded-lg bg-sidebar-accent/50">
            <div className="flex items-center gap-3">
              <Upload className="w-5 h-5 text-primary-400" />
              <div>
                <p className="text-sm text-white">Import Database</p>
                <p className="text-xs text-sidebar-muted">Restore from a previous backup</p>
              </div>
            </div>
            <label className="btn-secondary text-sm cursor-pointer">
              Import
              <input type="file" accept=".json,.sql" className="hidden" />
            </label>
          </div>
        </div>
      </div>

      {/* Table Information */}
      <div className="card">
        <h3 className="text-sm font-medium text-white mb-4">Database Tables</h3>
        <div className="space-y-2">
          {[
            { name: 'user', rows: 1, size: '0.5 KB' },
            { name: 'project', rows: 3, size: '1.2 KB' },
            { name: 'agent', rows: 5, size: '2.1 KB' },
            { name: 'chat', rows: 12, size: '4.8 KB' },
            { name: 'message', rows: 156, size: '245 KB' },
            { name: 'chatParticipant', rows: 8, size: '1.4 KB' },
            { name: 'agentTool', rows: 4, size: '2.3 KB' },
            { name: 'mcpConfig', rows: 2, size: '1.1 KB' },
            { name: 'monitoringEvent', rows: 1056, size: '2.1 MB' },
          ].map((table) => (
            <div key={table.name} className="flex items-center justify-between p-3 rounded-lg bg-sidebar-accent/50">
              <div className="flex items-center gap-3">
                <Database className="w-4 h-4 text-sidebar-muted" />
                <span className="text-sm font-mono text-sidebar-foreground">{table.name}</span>
              </div>
              <div className="flex items-center gap-4 text-xs text-sidebar-muted">
                <span>{table.rows.toLocaleString()} rows</span>
                <span>{table.size}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Danger Zone */}
      <div className="card border-red-600/30">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 bg-red-600/20 rounded-lg flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-red-400" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-medium text-red-400">Danger Zone</h3>
            <p className="text-xs text-sidebar-muted mt-1">
              These actions are destructive and cannot be undone
            </p>
            
            <button
              onClick={() => setShowResetModal(true)}
              className="btn-danger text-xs mt-3 flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              Reset Database
            </button>
          </div>
        </div>
      </div>

      {showResetModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="card w-full max-w-md mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-red-600/20 rounded-lg flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Reset Database?</h3>
                <p className="text-xs text-sidebar-muted">This action cannot be undone</p>
              </div>
            </div>
            
            <p className="text-sm text-sidebar-foreground mb-4">
              This will permanently delete all data including projects, agents, chats, and messages.
              Make sure you have a backup before proceeding.
            </p>

            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowResetModal(false)} className="btn-secondary">
                Cancel
              </button>
              <button onClick={handleReset} className="btn-danger">
                Reset Database
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
