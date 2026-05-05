import type { ReactNode } from 'react'
import { Component, type ErrorInfo } from 'react'
import { ErrorState } from './ui'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
  errorInfo: ErrorInfo | null
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null, errorInfo: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo)
    this.setState({ error, errorInfo })
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-sidebar p-8">
          <div className="card max-w-2xl w-full">
            <ErrorState
              title="Something went wrong"
              message={this.state.error?.message || 'An unexpected error occurred'}
              onRetry={() => this.setState({ hasError: false, error: null, errorInfo: null })}
            />
            {this.state.errorInfo && (
              <details className="mt-4 p-4 bg-sidebar-accent rounded-lg">
                <summary className="cursor-pointer text-sm text-sidebar-muted">Error Details</summary>
                <pre className="mt-2 text-xs text-sidebar-muted overflow-auto max-h-48">
                  {this.state.errorInfo.componentStack}
                </pre>
              </details>
            )}
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

// Hook for async error handling
export function useAsyncError() {
  const [error, setError] = useState<Error | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const execute = async <T,>(promise: Promise<T>): Promise<T | null> => {
    setIsLoading(true)
    setError(null)
    
    try {
      const result = await promise
      return result
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)))
      return null
    } finally {
      setIsLoading(false)
    }
  }

  const reset = () => setError(null)

  return { error, isLoading, execute, reset }
}

import { useState } from 'react'
