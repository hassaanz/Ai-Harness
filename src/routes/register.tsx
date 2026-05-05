import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { useForm } from '@tanstack/react-form'
import { registerRoute } from './api/auth/register'
import { getAuthServerFn } from '~/lib/auth/middleware'

export const Route = createFileRoute('/register')({
  beforeLoad: async ({ request }) => {
    const user = await getAuthServerFn({ request })
    if (user) {
      throw redirect({ to: '/' })
    }
  },
  component: RegisterPage,
})

function RegisterPage() {
  const form = useForm({
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
    onSubmit: async ({ value }) => {
      if (value.password !== value.confirmPassword) {
        alert('Passwords do not match')
        return
      }

      try {
        await registerRoute.server.POST({
          data: {
            name: value.name,
            email: value.email,
            password: value.password,
          },
          fetchOptions: { credentials: 'include' },
        })
        window.location.href = '/'
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Registration failed')
      }
    },
  })

  return (
    <div className="min-h-screen flex items-center justify-center bg-sidebar">
      <div className="w-full max-w-md px-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white">AI Harness</h1>
          <p className="text-sidebar-muted mt-2">Create your account</p>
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
              name="name"
              validators={{
                onChange: ({ value }) =>
                  !value ? 'Name is required' : value.length < 2 ? 'Name must be at least 2 characters' : undefined,
              }}
              children={(field) => (
                <div>
                  <label htmlFor={field.name} className="block text-sm font-medium text-sidebar-foreground mb-1">
                    Name
                  </label>
                  <input
                    id={field.name}
                    name={field.name}
                    type="text"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    className="input"
                    placeholder="John Doe"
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
                  !value ? 'Password is required' : value.length < 8 ? 'Password must be at least 8 characters' : undefined,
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

            <form.Field
              name="confirmPassword"
              validators={{
                onChange: ({ value, fieldApi }) =>
                  !value ? 'Please confirm your password' : value !== fieldApi.form.state.values.password ? 'Passwords do not match' : undefined,
              }}
              children={(field) => (
                <div>
                  <label htmlFor={field.name} className="block text-sm font-medium text-sidebar-foreground mb-1">
                    Confirm Password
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
                  {isSubmitting ? 'Creating account...' : 'Create Account'}
                </button>
              )}
            />
          </form>
        </div>

        <p className="text-center text-sidebar-muted mt-6">
          Already have an account?{' '}
          <Link to="/login" className="text-primary-400 hover:text-primary-300">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
