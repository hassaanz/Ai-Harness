import { createServerFn } from '@tanstack/react-start'
import { requireAuth } from '~/lib/auth/middleware'
import { connectSpacetimeDB, getConnection } from '~/lib/spacetimedb/client'

// Ensure we're connected to SpacetimeDB
async function ensureConnection() {
  try {
    await connectSpacetimeDB()
  } catch {
    // Already connected or error handled elsewhere
  }
}

export const getProjectsFn = createServerFn({ method: 'GET' })
  .handler(async ({ request }) => {
    const user = await requireAuth(request)
    await ensureConnection()
    
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    return [...conn.db.project.iter()].filter(p => p.userId === user.id)
  })

export const createProjectFn = createServerFn({ method: 'POST' })
  .validator((data: { name: string; description: string }) => data)
  .handler(async ({ data, request }) => {
    const user = await requireAuth(request)
    await ensureConnection()
    
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    const id = crypto.randomUUID()
    conn.reducers.createProject({
      id,
      name: data.name,
      description: data.description,
      userId: user.id,
    })
    
    return conn.db.project.get(id)
  })

export const getProjectFn = createServerFn({ method: 'GET' })
  .validator((id: string) => id)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    const project = conn.db.project.get(data)
    if (!project) throw new Error('Project not found')
    return project
  })

export const updateProjectFn = createServerFn({ method: 'PUT' })
  .validator((data: { id: string; name?: string; description?: string }) => data)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    const { id, ...updates } = data
    conn.reducers.updateProject({ id, ...updates })
    return conn.db.project.get(id)
  })

export const deleteProjectFn = createServerFn({ method: 'DELETE' })
  .validator((id: string) => id)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    conn.reducers.deleteProject({ id: data })
    return { success: true }
  })

export const getAgentsFn = createServerFn({ method: 'GET' })
  .validator((projectId: string) => projectId)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    return [...conn.db.agent.iter()].filter(a => a.projectId === data)
  })

export const createAgentFn = createServerFn({ method: 'POST' })
  .validator((data: {
    projectId: string
    name: string
    description: string
    model: string
    provider: string
    systemPrompt: string
    temperature: number
    maxTokens: number
  }) => data)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    const id = crypto.randomUUID()
    conn.reducers.createAgent({
      id,
      ...data,
    })
    
    return conn.db.agent.get(id)
  })

export const getAgentFn = createServerFn({ method: 'GET' })
  .validator((id: string) => id)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    const agent = conn.db.agent.get(data)
    if (!agent) throw new Error('Agent not found')
    return agent
  })

export const updateAgentFn = createServerFn({ method: 'PUT' })
  .validator((data: { id: string } & Record<string, unknown>) => data)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    const { id, ...updates } = data
    conn.reducers.updateAgent({ id, ...updates })
    return conn.db.agent.get(id)
  })

export const deleteAgentFn = createServerFn({ method: 'DELETE' })
  .validator((id: string) => id)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    conn.reducers.deleteAgent({ id: data })
    return { success: true }
  })

// Chat functions using SpacetimeDB reducers
export const getChatsFn = createServerFn({ method: 'GET' })
  .handler(async ({ request }) => {
    const user = await requireAuth(request)
    await ensureConnection()
    
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    return [...conn.db.chat.iter()].filter(c => c.userId === user.id)
  })

export const createChatFn = createServerFn({ method: 'POST' })
  .validator((data: { agentId: string; title: string }) => data)
  .handler(async ({ data, request }) => {
    const user = await requireAuth(request)
    await ensureConnection()
    
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    const id = crypto.randomUUID()
    conn.reducers.createChat({
      id,
      agentId: data.agentId,
      userId: user.id,
      title: data.title,
    })
    
    return conn.db.chat.get(id)
  })

export const getChatFn = createServerFn({ method: 'GET' })
  .validator((id: string) => id)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    const chat = conn.db.chat.get(data)
    if (!chat) throw new Error('Chat not found')
    return chat
  })

export const getChatMessagesFn = createServerFn({ method: 'GET' })
  .validator((chatId: string) => chatId)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    return [...conn.db.message.iter()]
      .filter(m => m.chatId === data)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
  })

export const updateChatFn = createServerFn({ method: 'PUT' })
  .validator((data: { id: string; title?: string }) => data)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    const { id, ...updates } = data
    const chat = conn.db.chat.get(id)
    if (!chat) throw new Error('Chat not found')
    
    conn.db.chat.update(id, { ...chat, ...updates, updatedAt: new Date() })
    return conn.db.chat.get(id)
  })

export const deleteChatFn = createServerFn({ method: 'DELETE' })
  .validator((id: string) => id)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    conn.db.chat.delete(data)
    return { success: true }
  })

export const getAgentToolsFn = createServerFn({ method: 'GET' })
  .validator((agentId: string) => agentId)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    return [...conn.db.agentTool.iter()].filter(t => t.agentId === data)
  })

export const createAgentToolFn = createServerFn({ method: 'POST' })
  .validator((data: {
    agentId: string
    name: string
    description: string
    inputSchema: string
    outputSchema: string
    serverImpl: string
    enabled: boolean
  }) => data)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    const id = crypto.randomUUID()
    conn.reducers.createAgentTool({ id, ...data })
    return conn.db.agentTool.get(id)
  })

export const updateAgentToolFn = createServerFn({ method: 'PUT' })
  .validator((data: { id: string } & Record<string, unknown>) => data)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    const { id, ...updates } = data
    conn.reducers.updateAgentTool({ id, ...updates })
    return conn.db.agentTool.get(id)
  })

export const deleteAgentToolFn = createServerFn({ method: 'DELETE' })
  .validator((id: string) => id)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    conn.reducers.deleteAgentTool({ id: data })
    return { success: true }
  })

export const getMCPConfigsFn = createServerFn({ method: 'GET' })
  .validator((agentId: string) => agentId)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    return [...conn.db.mcpConfig.iter()].filter(c => c.agentId === data)
  })

export const createMCPConfigFn = createServerFn({ method: 'POST' })
  .validator((data: {
    agentId: string
    name: string
    url: string
    headers: Record<string, string>
    enabled: boolean
  }) => data)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    const id = crypto.randomUUID()
    conn.db.mcpConfig.insert({
      id,
      ...data,
      headers: JSON.stringify(data.headers),
      createdAt: new Date(),
    })
    return conn.db.mcpConfig.get(id)
  })

export const updateMCPConfigFn = createServerFn({ method: 'PUT' })
  .validator((data: { id: string } & Record<string, unknown>) => data)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    const { id, ...updates } = data
    const config = conn.db.mcpConfig.get(id)
    if (!config) throw new Error('MCP config not found')
    
    conn.db.mcpConfig.update(id, { ...config, ...updates })
    return conn.db.mcpConfig.get(id)
  })

export const deleteMCPConfigFn = createServerFn({ method: 'DELETE' })
  .validator((id: string) => id)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    conn.db.mcpConfig.delete(data)
    return { success: true }
  })

export const getMonitoringStatsFn = createServerFn({ method: 'GET' })
  .handler(async ({ request }) => {
    const user = await requireAuth(request)
    await ensureConnection()
    
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    const events = [...conn.db.monitoringEvent.iter()].filter(e => e.userId === user.id)
    const now = Date.now()
    const oneDayAgo = now - 24 * 60 * 60 * 1000
    const recentEvents = events.filter(e => new Date(e.createdAt).getTime() > oneDayAgo)

    const totalChats = events.filter(e => e.eventType === 'chat_complete').length
    const totalTokens = events.reduce((sum, e) => sum + e.tokensIn + e.tokensOut, 0)
    const totalCost = events.reduce((sum, e) => sum + e.cost, 0)
    const avgLatency = events.length > 0
      ? events.reduce((sum, e) => sum + e.latencyMs, 0) / events.length
      : 0
    const errorCount = events.filter(e => e.eventType === 'error').length

    const todayChats = recentEvents.filter(e => e.eventType === 'chat_complete').length
    const todayTokens = recentEvents.reduce((sum, e) => sum + e.tokensIn + e.tokensOut, 0)
    const todayCost = recentEvents.reduce((sum, e) => sum + e.cost, 0)

    return {
      totalChats,
      totalTokens,
      totalCost,
      avgLatency: Math.round(avgLatency),
      errorCount,
      todayChats,
      todayTokens,
      todayCost,
    }
  })

export const getMonitoringEventsFn = createServerFn({ method: 'GET' })
  .handler(async ({ request }) => {
    const user = await requireAuth(request)
    await ensureConnection()
    
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    return [...conn.db.monitoringEvent.iter()]
      .filter(e => e.userId === user.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 100)
  })

export const recordMonitoringEventFn = createServerFn({ method: 'POST' })
  .validator((data: Omit<import('~/types').MonitoringEvent, 'id' | 'createdAt'>) => data)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    const id = crypto.randomUUID()
    conn.reducers.recordMonitoringEvent({ id, ...data })
    return conn.db.monitoringEvent.get(id)
  })

export const getRecentChatsFn = createServerFn({ method: 'GET' })
  .handler(async ({ request }) => {
    const user = await requireAuth(request)
    await ensureConnection()
    
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    const userChats = [...conn.db.chat.iter()]
      .filter(c => c.userId === user.id)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 10)

    return userChats.map(chat => {
      const agent = conn.db.agent.get(chat.agentId)
      const project = agent ? conn.db.project.get(agent.projectId) : null
      return {
        ...chat,
        agentName: agent?.name || 'Unknown Agent',
        projectName: project?.name || 'Unknown Project',
      }
    })
  })

export const getChatParticipantsFn = createServerFn({ method: 'GET' })
  .validator((chatId: string) => chatId)
  .handler(async ({ data }) => {
    await ensureConnection()
    const conn = getConnection()
    if (!conn) throw new Error('Not connected to SpacetimeDB')
    
    return [...conn.db.chatParticipant.iter()].filter(p => p.chatId === data)
  })

import { getConnection as getSpacetimeConnection } from '~/lib/spacetimedb/client'
export { getSpacetimeConnection }
