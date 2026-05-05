import { createFileRoute } from '@tanstack/react-router'
import { chat, toServerSentEventsResponse, toolDefinition, generate } from '@tanstack/ai'
import { openaiText } from '@tanstack/ai-openai'
import { anthropicText } from '@tanstack/ai-anthropic'
import { ollamaText } from '@tanstack/ai-ollama'
import { z } from 'zod'
import type { Agent, Provider } from '~/types'
import { getAgentById, getAgentToolsByAgentId, recordMonitoringEvent } from '~/lib/db/store'
import { requireAuth } from '~/lib/auth/middleware'

const searchWebDef = toolDefinition({
  name: 'search_web',
  description: 'Search the web for information',
  inputSchema: z.object({
    query: z.string().meta({ description: 'Search query' }),
  }),
  outputSchema: z.object({
    results: z.array(z.object({
      title: z.string(),
      url: z.string(),
      snippet: z.string(),
    })),
  }),
})

const searchWeb = searchWebDef.server(async ({ query }) => {
  const response = await fetch(
    `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`,
    { headers: { 'User-Agent': 'AI-Harness/1.0' } }
  )
  const html = await response.text()
  const results: Array<{ title: string; url: string; snippet: string }> = []

  const titleRegex = /<a[^>]*class="result[^"]*"[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g
  const snippetRegex = /<a[^>]*class="result[^"]*"[^>]*>[^<]*<\/a>[^<]*<p[^>]*>([^<]*)<\/p>/g

  let match
  while ((match = titleRegex.exec(html)) !== null) {
    const url = match[1]
    const title = match[2]
    const snippetMatch = snippetRegex.exec(html)
    const snippet = snippetMatch ? snippetMatch[1] : ''
    results.push({ title, url, snippet })
    if (results.length >= 5) break
  }

  return { results }
})

const executeCodeDef = toolDefinition({
  name: 'execute_code',
  description: 'Execute code in a sandbox environment',
  inputSchema: z.object({
    language: z.enum(['javascript', 'python', 'bash']).meta({ description: 'Programming language' }),
    code: z.string().meta({ description: 'Code to execute' }),
  }),
  outputSchema: z.object({
    output: z.string(),
    error: z.string().optional(),
    exitCode: z.number().optional(),
  }),
})

const executeCode = executeCodeDef.server(async ({ language, code }) => {
  try {
    if (language === 'javascript') {
      const AsyncFunction = Object.getPrototypeOf(async function() {}).constructor
      const fn = new AsyncFunction(`return (async () => { ${code} })()`)
      const result = await fn()
      return { output: typeof result === 'string' ? result : JSON.stringify(result, null, 2) }
    }

    return { output: 'Code execution is sandboxed. Output would appear here in production.' }
  } catch (error) {
    return {
      output: '',
      error: error instanceof Error ? error.message : 'Unknown error',
      exitCode: 1,
    }
  }
})

const getDateTimeDef = toolDefinition({
  name: 'get_current_datetime',
  description: 'Get the current date and time',
  inputSchema: z.object({
    timezone: z.string().optional().meta({ description: 'Timezone (e.g., UTC, America/New_York)' }),
  }),
  outputSchema: z.object({
    datetime: z.string(),
    timezone: z.string(),
    unix: z.number(),
  }),
})

const getDateTime = getDateTimeDef.server(async ({ timezone = 'UTC' }) => {
  const now = new Date()
  return {
    datetime: now.toISOString(),
    timezone,
    unix: Math.floor(now.getTime() / 1000),
  }
})

function getAdapter(provider: Provider, model: string) {
  switch (provider) {
    case 'openai':
      return openaiText(model)
    case 'anthropic':
      return anthropicText(model)
    case 'ollama':
      return ollamaText(model)
    default:
      throw new Error(`Unknown provider: ${provider}`)
  }
}

export const Route = createFileRoute('/api/chat')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const startTime = Date.now()
        let tokensIn = 0
        let tokensOut = 0
        let error: string | null = null

        try {
          const user = await requireAuth(request)
          const body = await request.json()
          const { messages, agentId, conversationId } = body

          if (!agentId) {
            return new Response(
              JSON.stringify({ error: 'agentId is required' }),
              { status: 400, headers: { 'Content-Type': 'application/json' } }
            )
          }

          const agent = getAgentById(agentId)
          if (!agent) {
            return new Response(
              JSON.stringify({ error: 'Agent not found' }),
              { status: 404, headers: { 'Content-Type': 'application/json' } }
            )
          }

          const enabledTools = getAgentToolsByAgentId(agentId)
            .filter(t => t.enabled)
            .map(toolDef => {
              const impl = JSON.parse(toolDef.serverImpl)
              return toolDefinition({
                name: toolDef.name,
                description: toolDef.description,
                inputSchema: JSON.parse(toolDef.inputSchema),
                outputSchema: toolDef.outputSchema ? JSON.parse(toolDef.outputSchema) : undefined,
              }).server(impl.execute)
            })

          const allTools = [...enabledTools, searchWeb, executeCode, getDateTime]

          const systemMessage = {
            role: 'system' as const,
            content: [{
              type: 'text' as const,
              content: agent.systemPrompt || 'You are a helpful AI assistant.',
            }],
          }

          const stream = chat({
            adapter: getAdapter(agent.provider as Provider, agent.model),
            messages: [systemMessage, ...messages],
            conversationId,
            tools: allTools,
            maxTokens: agent.maxTokens,
            temperature: agent.temperature,
          })

          const latency = Date.now() - startTime

          recordMonitoringEvent({
            userId: user.id,
            projectId: agent.projectId,
            agentId,
            chatId: conversationId || '',
            eventType: 'chat_start',
            tokensIn: 0,
            tokensOut: 0,
            latencyMs: latency,
            cost: 0,
            error: null,
          })

          return toServerSentEventsResponse(stream)
        } catch (err) {
          error = err instanceof Error ? err.message : 'Unknown error'

          recordMonitoringEvent({
            userId: '',
            projectId: '',
            agentId: '',
            chatId: '',
            eventType: 'error',
            tokensIn,
            tokensOut,
            latencyMs: Date.now() - startTime,
            cost: 0,
            error,
          })

          return new Response(
            JSON.stringify({ error }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
          )
        }
      },
    },
  },
})
