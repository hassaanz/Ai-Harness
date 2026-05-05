import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import { getProjectsFn, createProjectFn } from '~/lib/server-fns'
import { useForm } from '@tanstack/react-form'
import { FolderOpen, Plus, Bot, Settings, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { deleteProjectFn } from '~/lib/server-fns'

export const Route = createFileRoute('/projects/')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  loader: async () => {
    return getProjectsFn()
  },
  component: ProjectsPage,
})

function ProjectsPage() {
  const { user } = Route.useRouteContext()
  const projects = Route.useLoaderData()
  const [showCreateModal, setShowCreateModal] = useState(false)

  return (
    <AppLayout user={user}>
      <div className="p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Projects</h1>
            <p className="text-sidebar-muted mt-1">Manage your AI agent projects</p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            New Project
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="card text-center py-16">
            <FolderOpen className="w-16 h-16 mx-auto mb-4 text-sidebar-muted opacity-50" />
            <h2 className="text-lg font-semibold text-white mb-2">No projects yet</h2>
            <p className="text-sidebar-muted mb-6">Create your first project to start building AI agents</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="btn-primary"
            >
              Create Project
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        )}
      </div>

      {showCreateModal && (
        <CreateProjectModal onClose={() => setShowCreateModal(false)} />
      )}
    </AppLayout>
  )
}

function ProjectCard({ project }: { project: { id: string; name: string; description: string } }) {
  return (
    <div className="card hover:border-primary-500/50 transition-colors group">
      <Link to="/projects/$projectId" params={{ projectId: project.id }}>
        <div className="flex items-start justify-between mb-4">
          <div className="w-10 h-10 bg-primary-600/20 rounded-lg flex items-center justify-center">
            <FolderOpen className="w-5 h-5 text-primary-400" />
          </div>
          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Link
              to="/projects/$projectId/settings"
              params={{ projectId: project.id }}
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
                if (confirm('Delete this project?')) {
                  deleteProjectFn({ data: project.id })
                  window.location.reload()
                }
              }}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
        <h3 className="text-lg font-semibold text-white mb-1">{project.name}</h3>
        <p className="text-sm text-sidebar-muted line-clamp-2 mb-4">{project.description}</p>
      </Link>
      <Link
        to="/projects/$projectId"
        params={{ projectId: project.id }}
        className="text-sm text-primary-400 hover:text-primary-300 flex items-center gap-1"
      >
        <Bot className="w-4 h-4" />
        View Agents
      </Link>
    </div>
  )
}

function CreateProjectModal({ onClose }: { onClose: () => void }) {
  const form = useForm({
    defaultValues: {
      name: '',
      description: '',
    },
    onSubmit: async ({ value }) => {
      await createProjectFn({ data: value })
      window.location.reload()
    },
  })

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div className="card w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-semibold text-white mb-4">Create Project</h2>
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
              onChange: ({ value }) => !value ? 'Project name is required' : undefined,
            }}
            children={(field) => (
              <div>
                <label className="block text-sm font-medium text-sidebar-foreground mb-1">Name</label>
                <input
                  id={field.name}
                  name={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="input"
                  placeholder="My AI Project"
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
                <textarea
                  id={field.name}
                  name={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="input min-h-[100px] resize-none"
                  placeholder="Describe what this project is for..."
                />
              </div>
            )}
          />

          <div className="flex gap-3 justify-end">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <form.Subscribe
              selector={(state) => state.canSubmit}
              children={(canSubmit) => (
                <button type="submit" disabled={!canSubmit} className="btn-primary">
                  Create Project
                </button>
              )}
            />
          </div>
        </form>
      </div>
    </div>
  )
}
