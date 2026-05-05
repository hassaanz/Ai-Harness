import type { User, Project, Agent, Chat, AgentTool, MCPConfig, MonitoringEvent } from '~/types'
import { nanoid } from 'nanoid'
import { hashPassword } from '~/lib/auth/password'

const users = new Map<string, User & { passwordHash: string }>()
const projects = new Map<string, Project>()
const agents = new Map<string, Agent>()
const chats = new Map<string, Chat>()
const agentTools = new Map<string, AgentTool>()
const mcpConfigs = new Map<string, MCPConfig>()
const monitoringEvents = new Map<string, MonitoringEvent>()

export async function createUser(email: string, name: string, password: string): Promise<User> {
  const existingUser = Array.from(users.values()).find(u => u.email === email)
  if (existingUser) {
    throw new Error('User with this email already exists')
  }

  const passwordHash = await hashPassword(password)
  const now = new Date().toISOString()
  const user: User & { passwordHash: string } = {
    id: nanoid(),
    email,
    name,
    passwordHash,
    avatarUrl: null,
    createdAt: now,
    updatedAt: now,
  }

  users.set(user.id, user)

  const { passwordHash: _, ...safeUser } = user
  return safeUser
}

export async function findUserByEmail(email: string): Promise<(User & { passwordHash: string }) | null> {
  return Array.from(users.values()).find(u => u.email === email) || null
}

export function findUserById(id: string): User | null {
  const user = users.get(id)
  if (!user) return null

  const { passwordHash: _, ...safeUser } = user
  return safeUser
}

export function createProject(userId: string, name: string, description: string): Project {
  const now = new Date().toISOString()
  const project: Project = {
    id: nanoid(),
    name,
    description,
    userId,
    createdAt: now,
    updatedAt: now,
  }

  projects.set(project.id, project)
  return project
}

export function getProjectsByUserId(userId: string): Project[] {
  return Array.from(projects.values()).filter(p => p.userId === userId)
}

export function getProjectById(id: string): Project | null {
  return projects.get(id) || null
}

export function updateProject(id: string, updates: Partial<Pick<Project, 'name' | 'description'>>): Project | null {
  const project = projects.get(id)
  if (!project) return null

  const updated = { ...project, ...updates, updatedAt: new Date().toISOString() }
  projects.set(id, updated)
  return updated
}

export function deleteProject(id: string): boolean {
  return projects.delete(id)
}

export function createAgent(projectId: string, data: Omit<Agent, 'id' | 'projectId' | 'createdAt' | 'updatedAt'>): Agent {
  const now = new Date().toISOString()
  const agent: Agent = {
    id: nanoid(),
    projectId,
    createdAt: now,
    updatedAt: now,
    ...data,
  }

  agents.set(agent.id, agent)
  return agent
}

export function getAgentsByProjectId(projectId: string): Agent[] {
  return Array.from(agents.values()).filter(a => a.projectId === projectId)
}

export function getAgentById(id: string): Agent | null {
  return agents.get(id) || null
}

export function updateAgent(id: string, updates: Partial<Agent>): Agent | null {
  const agent = agents.get(id)
  if (!agent) return null

  const updated = { ...agent, ...updates, updatedAt: new Date().toISOString() }
  agents.set(id, updated)
  return updated
}

export function deleteAgent(id: string): boolean {
  return agents.delete(id)
}

export function createChat(agentId: string, userId: string, title: string): Chat {
  const now = new Date().toISOString()
  const chat: Chat = {
    id: nanoid(),
    agentId,
    userId,
    title,
    createdAt: now,
    updatedAt: now,
  }

  chats.set(chat.id, chat)
  return chat
}

export function getChatsByAgentId(agentId: string): Chat[] {
  return Array.from(chats.values()).filter(c => c.agentId === agentId)
}

export function getChatsByUserId(userId: string): Chat[] {
  return Array.from(chats.values()).filter(c => c.userId === userId)
}

export function getChatById(id: string): Chat | null {
  return chats.get(id) || null
}

export function updateChat(id: string, updates: Partial<Pick<Chat, 'title'>>): Chat | null {
  const chat = chats.get(id)
  if (!chat) return null

  const updated = { ...chat, ...updates, updatedAt: new Date().toISOString() }
  chats.set(id, updated)
  return updated
}

export function deleteChat(id: string): boolean {
  return chats.delete(id)
}

export function createAgentTool(agentId: string, data: Omit<AgentTool, 'id' | 'agentId' | 'createdAt'>): AgentTool {
  const tool: AgentTool = {
    id: nanoid(),
    agentId,
    createdAt: new Date().toISOString(),
    ...data,
  }

  agentTools.set(tool.id, tool)
  return tool
}

export function getAgentToolsByAgentId(agentId: string): AgentTool[] {
  return Array.from(agentTools.values()).filter(t => t.agentId === agentId)
}

export function updateAgentTool(id: string, updates: Partial<AgentTool>): AgentTool | null {
  const tool = agentTools.get(id)
  if (!tool) return null

  const updated = { ...tool, ...updates }
  agentTools.set(id, updated)
  return updated
}

export function deleteAgentTool(id: string): boolean {
  return agentTools.delete(id)
}

export function createMCPConfig(agentId: string, data: Omit<MCPConfig, 'id' | 'agentId' | 'createdAt'>): MCPConfig {
  const config: MCPConfig = {
    id: nanoid(),
    agentId,
    createdAt: new Date().toISOString(),
    ...data,
  }

  mcpConfigs.set(config.id, config)
  return config
}

export function getMCPConfigsByAgentId(agentId: string): MCPConfig[] {
  return Array.from(mcpConfigs.values()).filter(c => c.agentId === agentId)
}

export function updateMCPConfig(id: string, updates: Partial<MCPConfig>): MCPConfig | null {
  const config = mcpConfigs.get(id)
  if (!config) return null

  const updated = { ...config, ...updates }
  mcpConfigs.set(id, updated)
  return updated
}

export function deleteMCPConfig(id: string): boolean {
  return mcpConfigs.delete(id)
}

export function recordMonitoringEvent(event: Omit<MonitoringEvent, 'id' | 'createdAt'>): MonitoringEvent {
  const monitoringEvent: MonitoringEvent = {
    id: nanoid(),
    createdAt: new Date().toISOString(),
    ...event,
  }

  monitoringEvents.set(monitoringEvent.id, monitoringEvent)
  return monitoringEvent
}

export function getMonitoringEventsByUserId(userId: string): MonitoringEvent[] {
  return Array.from(monitoringEvents.values())
    .filter(e => e.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 100)
}

export function getMonitoringStats(userId: string) {
  const events = Array.from(monitoringEvents.values()).filter(e => e.userId === userId)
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
}

export function getRecentChats(userId: string, limit = 10): (Chat & { agentName: string; projectName: string })[] {
  const userChats = Array.from(chats.values())
    .filter(c => c.userId === userId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, limit)

  return userChats.map(chat => {
    const agent = agents.get(chat.agentId)
    const project = agent ? projects.get(agent.projectId) : null
    return {
      ...chat,
      agentName: agent?.name || 'Unknown Agent',
      projectName: project?.name || 'Unknown Project',
    }
  })
}
