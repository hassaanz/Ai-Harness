import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { useForm } from '@tanstack/react-form'
import { loginRoute } from './api/auth/login'
import { getAuthServerFn } from '~/lib/auth/middleware'

export const Route = createFileRoute('/login')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (user) {
      throw redirect({ to: '/' })
    }
  },
  component: LoginPage,
})

function LoginPage() {
  const form = useForm({
    defaultValues: {
      email: '',
      password: '',
    },
    onSubmit: async ({ value }) => {
      try {
        await loginRoute.server.POST({
          data: value,
          fetchOptions: { credentials: 'include' },
        })
        window.location.href = '/'
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Login failed')
      }
    },
  })

  return (
    <div className="min-h-screen flex items-center justify-center bg-sidebar">
      <div className="w-full max-w-md px-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white">AI Harness</h1>
          <p className="text-sidebar-muted mt-2">Sign in to your account</p>
        </div>

        <div className="card">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              e.stopPropagation()
              form.handleSubmit()
            }}
            className="space-y-4"
          >
            <form.Field
              name="email"
              validators={{
                onChange: ({ value }) =>
                  !value ? 'Email is required' : !/\S+@\S+\.\S+/.test(value) ? 'Invalid email' : undefined,
              }}
              children={(field) => (
                <div>
                  <label htmlFor={field.name} className="block text-sm font-medium text-sidebar-foreground mb-1">
                    Email
                  </label>
                  <input
                    id={field.name}
                    name={field.name}
                    type="email"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    className="input"
                    placeholder="you@example.com"
                  />
                  {field.state.meta.isTouched && field.state.meta.errors.length > 0 && (
                    <p className="text-red-400 text-sm mt-1">{field.state.meta.errors.join(', ')}</p>
                  )}
                </div>
              )}
            />

            <form.Field
              name="password"
              validators={{
                onChange: ({ value }) =>
                  !value ? 'Password is required' : undefined,
              }}
              children={(field) => (
                <div>
                  <label htmlFor={field.name} className="block text-sm font-medium text-sidebar-foreground mb-1">
                    Password
                  </label>
                  <input
                    id={field.name}
                    name={field.name}
                    type="password"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    className="input"
                    placeholder="••••••••"
                  />
                  {field.state.meta.isTouched && field.state.meta.errors.length > 0 && (
                    <p className="text-red-400 text-sm mt-1">{field.state.meta.errors.join(', ')}</p>
                  )}
                </div>
              )}
            />

            <form.Subscribe
              selector={(state) => [state.canSubmit, state.isSubmitting]}
              children={([canSubmit, isSubmitting]) => (
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="btn-primary w-full"
                >
                  {isSubmitting ? 'Signing in...' : 'Sign In'}
                </button>
              )}
            />
          </form>
        </div>

        <p className="text-center text-sidebar-muted mt-6">
          Don't have an account?{' '}
          <Link to="/register" className="text-primary-400 hover:text-primary-300">
            Create one
          </Link>
        </p>
      </div>
    </div>
  )
}
