import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import { getProjectFn, updateProjectFn, deleteProjectFn } from '~/lib/server-fns'
import { useForm } from '@tanstack/react-form'
import { ChevronRight, Save, Trash2 } from 'lucide-react'

export const Route = createFileRoute('/projects/$projectId/settings')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  loader: async ({ params }) => {
    return getProjectFn({ data: params.projectId })
  },
  component: ProjectSettingsPage,
})

function ProjectSettingsPage() {
  const { user } = Route.useRouteContext()
  const project = Route.useLoaderData()
  const { params } = Route.useParams()

  const form = useForm({
    defaultValues: {
      name: project.name,
      description: project.description || '',
    },
    onSubmit: async ({ value }) => {
      await updateProjectFn({ data: { id: project.id, ...value } })
      alert('Project updated')
    },
  })

  const handleDelete = async () => {
    if (confirm('Are you sure you want to delete this project? This cannot be undone.')) {
      await deleteProjectFn({ data: project.id })
      window.location.href = '/projects'
    }
  }

  return (
    <AppLayout user={user}>
      <div className="p-8">
        <div className="flex items-center gap-2 text-sm text-sidebar-muted mb-8">
          <Link to="/projects" className="hover:text-white">Projects</Link>
          <ChevronRight className="w-4 h-4" />
          <Link to="/projects/$projectId" params={{ projectId: params.projectId }} className="hover:text-white">
            {project.name}
          </Link>
          <ChevronRight className="w-4 h-4" />
          <span className="text-white">Settings</span>
        </div>

        <div className="max-w-2xl space-y-6">
          <div className="card">
            <h2 className="text-lg font-semibold text-white mb-6">Project Settings</h2>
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
                    <textarea
                      id={field.name}
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                      className="input min-h-[100px] resize-none"
                    />
                  </div>
                )}
              />
              <div className="flex justify-end">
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

          <div className="card border-red-600/30">
            <h2 className="text-lg font-semibold text-red-400 mb-4">Danger Zone</h2>
            <p className="text-sm text-sidebar-muted mb-4">
              Once you delete a project, there is no going back. Please be certain.
            </p>
            <button onClick={handleDelete} className="btn-danger flex items-center gap-2">
              <Trash2 className="w-4 h-4" />
              Delete Project
            </button>
          </div>
        </div>
      </div>
    </AppLayout>
  )
}
