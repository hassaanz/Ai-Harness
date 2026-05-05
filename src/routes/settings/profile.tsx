import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { getAuthServerFn } from '~/lib/auth/middleware'
import { AppLayout } from '~/components/AppLayout'
import { useForm } from '@tanstack/react-form'
import { User, Camera, Save, Loader2 } from 'lucide-react'
import { useState } from 'react'

export const Route = createFileRoute('/settings/profile')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  component: ProfileSettingsPage,
})

function ProfileSettingsPage() {
  const { user } = Route.useRouteContext()
  const [isSaving, setIsSaving] = useState(false)

  const form = useForm({
    defaultValues: {
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl || '',
    },
    onSubmit: async ({ value }) => {
      setIsSaving(true)
      // TODO: Implement profile update
      await new Promise(resolve => setTimeout(resolve, 1000))
      setIsSaving(false)
      alert('Profile updated successfully!')
    },
  })

  return (
    <div className="card">
      <div className="flex items-center gap-4 mb-6">
        <div className="relative">
          <div className="w-20 h-20 bg-sidebar-accent rounded-full flex items-center justify-center">
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.name} className="w-full h-full rounded-full object-cover" />
            ) : (
              <User className="w-10 h-10 text-sidebar-muted" />
            )}
          </div>
          <button className="absolute bottom-0 right-0 w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center hover:bg-primary-700 transition-colors">
            <Camera className="w-4 h-4 text-white" />
          </button>
        </div>
        <div>
          <h2 className="text-lg font-semibold text-white">Profile Information</h2>
          <p className="text-sm text-sidebar-muted">Update your personal details</p>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          e.stopPropagation()
          form.handleSubmit()
        }}
        className="space-y-4"
      >
        <div className="grid grid-cols-2 gap-4">
          <form.Field
            name="name"
            validators={{
              onChange: ({ value }) => !value ? 'Name is required' : undefined,
            }}
            children={(field) => (
              <div>
                <label className="block text-sm font-medium text-sidebar-foreground mb-1">
                  Display Name
                </label>
                <input
                  id={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="input"
                />
                {field.state.meta.isTouched && field.state.meta.errors.length > 0 && (
                  <p className="text-red-400 text-sm mt-1">{field.state.meta.errors.join(', ')}</p>
                )}
              </div>
            )}
          />

          <form.Field
            name="email"
            validators={{
              onChange: ({ value }) => {
                if (!value) return 'Email is required'
                if (!/\S+@\S+\.\S+/.test(value)) return 'Invalid email'
                return undefined
              },
            }}
            children={(field) => (
              <div>
                <label className="block text-sm font-medium text-sidebar-foreground mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  id={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className="input"
                />
                {field.state.meta.isTouched && field.state.meta.errors.length > 0 && (
                  <p className="text-red-400 text-sm mt-1">{field.state.meta.errors.join(', ')}</p>
                )}
              </div>
            )}
          />
        </div>

        <div className="flex justify-end pt-4">
          <form.Subscribe
            selector={(state) => state.canSubmit}
            children={(canSubmit) => (
              <button
                type="submit"
                disabled={!canSubmit || isSaving}
                className="btn-primary flex items-center gap-2"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Changes
                  </>
                )}
              </button>
            )}
          />
        </div>
      </form>
    </div>
  )
}
