export interface User {
  id: string
  email: string
  name: string
  avatarUrl: string | null
  createdAt: string
  updatedAt: string
}

export interface Project {
  id: string
  name: string
  description: string
  userId: string
  createdAt: string
  updatedAt: string
}

export interface Agent {
  id: string
  projectId: string
  name: string
  description: string
  model: string
  provider: 'openai' | 'anthropic' | 'ollama'
  systemPrompt: string
  temperature: number
  maxTokens: number
  createdAt: string
  updatedAt: string
}

export interface Chat {
  id: string
  agentId: string
  userId: string
  title: string
  createdAt: string
  updatedAt: string
}

export interface Message {
  id: string
  chatId: string
  role: 'user' | 'assistant' | 'system' | 'tool'
  content: string
  toolCalls: ToolCall[] | null
  toolCallId: string | null
  createdAt: string
}

export interface ToolCall {
  id: string
  name: string
  input: Record<string, unknown>
  output: Record<string, unknown> | null
  status: 'pending' | 'running' | 'completed' | 'failed'
}

export interface AgentTool {
  id: string
  agentId: string
  name: string
  description: string
  inputSchema: Record<string, unknown>
  outputSchema: Record<string, unknown> | null
  serverImpl: string
  enabled: boolean
  createdAt: string
}

export interface MCPConfig {
  id: string
  agentId: string
  name: string
  url: string
  headers: Record<string, string>
  enabled: boolean
  createdAt: string
}

export interface MonitoringEvent {
  id: string
  userId: string
  projectId: string
  agentId: string
  chatId: string
  eventType: 'chat_start' | 'chat_complete' | 'tool_call' | 'error' | 'token_usage'
  tokensIn: number
  tokensOut: number
  latencyMs: number
  cost: number
  error: string | null
  createdAt: string
}

export type Provider = 'openai' | 'anthropic' | 'ollama'

export const PROVIDER_MODELS: Record<Provider, string[]> = {
  openai: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'o1', 'o1-mini', 'o3-mini'],
  anthropic: ['claude-sonnet-4-20250514', 'claude-opus-4-20250514', 'claude-haiku-3-20250514'],
  ollama: ['llama3.1', 'mistral', 'codellama', 'phi3'],
}
