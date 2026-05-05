import { table, t, schema, reducer } from 'spacetimedb/server'

const spacetimedb = schema({
  user: table(
    { public: false },
    {
      id: t.string().primaryKey(),
      email: t.string().indexUnique(),
      name: t.string(),
      passwordHash: t.string(),
      avatarUrl: t.string().optional(),
      createdAt: t.timestamp(),
      updatedAt: t.timestamp(),
    }
  ),

  project: table(
    { public: true },
    {
      id: t.string().primaryKey(),
      name: t.string(),
      description: t.string().optional(),
      userId: t.string().indexBtree(),
      createdAt: t.timestamp(),
      updatedAt: t.timestamp(),
    }
  ),

  agent: table(
    { public: true },
    {
      id: t.string().primaryKey(),
      projectId: t.string().indexBtree(),
      name: t.string(),
      description: t.string().optional(),
      model: t.string(),
      provider: t.string(),
      systemPrompt: t.string().optional(),
      temperature: t.float64(),
      maxTokens: t.uint32(),
      createdAt: t.timestamp(),
      updatedAt: t.timestamp(),
    }
  ),

  chat: table(
    { public: true },
    {
      id: t.string().primaryKey(),
      agentId: t.string().indexBtree(),
      userId: t.string().indexBtree(),
      title: t.string(),
      createdAt: t.timestamp(),
      updatedAt: t.timestamp(),
    }
  ),

  message: table(
    { public: true },
    {
      id: t.string().primaryKey(),
      chatId: t.string().indexBtree(),
      role: t.string(),
      content: t.string(),
      toolCalls: t.string().optional(),
      toolCallId: t.string().optional(),
      createdAt: t.timestamp(),
      userId: t.string().optional(),
      identity: t.string().optional(),
      // Collaborative editing
      isDraft: t.bool().default(false),
      draftId: t.string().optional().indexBtree(),
      editedBy: t.string().optional(),
      editedAt: t.timestamp().optional(),
      version: t.uint32().default(1),
    }
  ),

  // Draft messages for real-time collaborative editing
  draftMessage: table(
    { public: true },
    {
      id: t.string().primaryKey(),
      chatId: t.string().indexBtree(),
      content: t.string(),
      role: t.string().default('user'),
      userId: t.string().indexBtree(),
      identity: t.string().indexBtree(),
      // Collaborative editing
      editors: t.string().default('[]'), // JSON array of user IDs
      activeEditor: t.string().optional(), // Currently editing user
      // Timestamps
      createdAt: t.timestamp(),
      updatedAt: t.timestamp(),
      // Finalization
      isFinalized: t.bool().default(false),
      finalizedMessageId: t.string().optional(),
    }
  ),

  // Track who is currently editing which draft
  draftEditor: table(
    { public: true },
    {
      id: t.string().primaryKey(),
      draftId: t.string().indexBtree(),
      userId: t.string().indexBtree(),
      identity: t.string().indexBtree(),
      cursorPosition: t.uint32().default(0),
      selectionStart: t.uint32().optional(),
      selectionEnd: t.uint32().optional(),
      joinedAt: t.timestamp(),
      lastActivityAt: t.timestamp(),
    }
  ),

  chatParticipant: table(
    { public: true },
    {
      id: t.string().primaryKey(),
      chatId: t.string().indexBtree(),
      userId: t.string().indexBtree(),
      identity: t.string().indexBtree(),
      joinedAt: t.timestamp(),
      lastSeenAt: t.timestamp(),
      isTyping: t.bool(),
      isEditingDraft: t.bool().default(false),
      activeDraftId: t.string().optional(),
    }
  ),

  agentTool: table(
    { public: true },
    {
      id: t.string().primaryKey(),
      agentId: t.string().indexBtree(),
      name: t.string(),
      description: t.string(),
      inputSchema: t.string(),
      outputSchema: t.string().optional(),
      serverImpl: t.string(),
      enabled: t.bool(),
      createdAt: t.timestamp(),
    }
  ),

  mcpConfig: table(
    { public: true },
    {
      id: t.string().primaryKey(),
      agentId: t.string().indexBtree(),
      name: t.string(),
      url: t.string(),
      headers: t.string(),
      enabled: t.bool(),
      createdAt: t.timestamp(),
    }
  ),

  monitoringEvent: table(
    { public: false },
    {
      id: t.string().primaryKey(),
      userId: t.string().indexBtree(),
      projectId: t.string().indexBtree(),
      agentId: t.string().indexBtree(),
      chatId: t.string().indexBtree(),
      eventType: t.string(),
      tokensIn: t.uint32(),
      tokensOut: t.uint32(),
      latencyMs: t.uint32(),
      cost: t.float64(),
      error: t.string().optional(),
      createdAt: t.timestamp(),
    }
  ),
})

// REDUCERS

export const createChat = reducer({
  id: t.string(),
  agentId: t.string(),
  userId: t.string(),
  title: t.string(),
}, (ctx, { id, agentId, userId, title }) => {
  ctx.db.chat.insert({
    id,
    agentId,
    userId,
    title,
    createdAt: new Date(),
    updatedAt: new Date(),
  })
})

export const sendMessage = reducer({
  id: t.string(),
  chatId: t.string(),
  role: t.string(),
  content: t.string(),
  userId: t.string().optional(),
  identity: t.string().optional(),
  toolCalls: t.string().optional(),
  toolCallId: t.string().optional(),
  isDraft: t.bool().default(false),
  draftId: t.string().optional(),
}, (ctx, { id, chatId, role, content, userId, identity, toolCalls, toolCallId, isDraft, draftId }) => {
  ctx.db.message.insert({
    id,
    chatId,
    role,
    content,
    userId,
    identity,
    toolCalls,
    toolCallId,
    createdAt: new Date(),
    isDraft,
    draftId,
    version: 1,
  })

  const chat = ctx.db.chat.get(chatId)
  if (chat) {
    ctx.db.chat.update(chatId, { ...chat, updatedAt: new Date() })
  }

  if (identity) {
    const existingParticipant = [...ctx.db.chatParticipant.iter()]
      .find(p => p.chatId === chatId && p.identity === identity)
    
    if (existingParticipant) {
      ctx.db.chatParticipant.update(existingParticipant.id, {
        ...existingParticipant,
        lastSeenAt: new Date(),
        isTyping: false,
        isEditingDraft: false,
        activeDraftId: null,
      })
    }
  }
})

// Draft message reducers for collaborative editing
export const createDraft = reducer({
  id: t.string(),
  chatId: t.string(),
  content: t.string(),
  role: t.string().default('user'),
  userId: t.string(),
  identity: t.string(),
}, (ctx, { id, chatId, content, role, userId, identity }) => {
  ctx.db.draftMessage.insert({
    id,
    chatId,
    content,
    role,
    userId,
    identity,
    editors: JSON.stringify([userId]),
    createdAt: new Date(),
    updatedAt: new Date(),
    isFinalized: false,
  })

  // Update participant status
  const participant = [...ctx.db.chatParticipant.iter()]
    .find(p => p.chatId === chatId && p.identity === identity)
  
  if (participant) {
    ctx.db.chatParticipant.update(participant.id, {
      ...participant,
      isEditingDraft: true,
      activeDraftId: id,
      lastSeenAt: new Date(),
    })
  }
})

export const updateDraft = reducer({
  id: t.string(),
  content: t.string(),
  userId: t.string(),
  identity: t.string(),
  cursorPosition: t.uint32().default(0),
  selectionStart: t.uint32().optional(),
  selectionEnd: t.uint32().optional(),
}, (ctx, { id, content, userId, identity, cursorPosition, selectionStart, selectionEnd }) => {
  const draft = ctx.db.draftMessage.get(id)
  if (!draft) return

  // Add user to editors list
  const editors = JSON.parse(draft.editors || '[]')
  if (!editors.includes(userId)) {
    editors.push(userId)
  }

  ctx.db.draftMessage.update(id, {
    ...draft,
    content,
    editors: JSON.stringify(editors),
    updatedAt: new Date(),
  })

  // Update draft editor position
  const existingEditor = [...ctx.db.draftEditor.iter()]
    .find(e => e.draftId === id && e.identity === identity)
  
  if (existingEditor) {
    ctx.db.draftEditor.update(existingEditor.id, {
      ...existingEditor,
      cursorPosition,
      selectionStart,
      selectionEnd,
      lastActivityAt: new Date(),
    })
  } else {
    ctx.db.draftEditor.insert({
      id: crypto.randomUUID(),
      draftId: id,
      userId,
      identity,
      cursorPosition,
      selectionStart,
      selectionEnd,
      joinedAt: new Date(),
      lastActivityAt: new Date(),
    })
  }
})

export const joinDraftEditing = reducer({
  draftId: t.string(),
  userId: t.string(),
  identity: t.string(),
}, (ctx, { draftId, userId, identity }) => {
  const draft = ctx.db.draftMessage.get(draftId)
  if (!draft) return

  // Add user to editors
  const editors = JSON.parse(draft.editors || '[]')
  if (!editors.includes(userId)) {
    editors.push(userId)
  }

  ctx.db.draftMessage.update(draftId, {
    ...draft,
    editors: JSON.stringify(editors),
    activeEditor: userId,
    updatedAt: new Date(),
  })

  // Add to draft editors
  const existingEditor = [...ctx.db.draftEditor.iter()]
    .find(e => e.draftId === draftId && e.identity === identity)
  
  if (!existingEditor) {
    ctx.db.draftEditor.insert({
      id: crypto.randomUUID(),
      draftId,
      userId,
      identity,
      cursorPosition: draft.content.length,
      joinedAt: new Date(),
      lastActivityAt: new Date(),
    })
  }

  // Update participant
  const participant = [...ctx.db.chatParticipant.iter()]
    .find(p => p.chatId === draft.chatId && p.identity === identity)
  
  if (participant) {
    ctx.db.chatParticipant.update(participant.id, {
      ...participant,
      isEditingDraft: true,
      activeDraftId: draftId,
    })
  }
})

export const leaveDraftEditing = reducer({
  draftId: t.string(),
  identity: t.string(),
}, (ctx, { draftId, identity }) => {
  const draft = ctx.db.draftMessage.get(draftId)
  if (!draft) return

  // Remove user from editors
  const editors = JSON.parse(draft.editors || '[]')
  const userId = [...ctx.db.draftEditor.iter()]
    .find(e => e.draftId === draftId && e.identity === identity)?.userId
  
  const updatedEditors = editors.filter((id: string) => id !== userId)
  
  ctx.db.draftMessage.update(draftId, {
    ...draft,
    editors: JSON.stringify(updatedEditors),
    activeEditor: updatedEditors.length > 0 ? updatedEditors[0] : null,
  })

  // Remove from draft editors
  const editor = [...ctx.db.draftEditor.iter()]
    .find(e => e.draftId === draftId && e.identity === identity)
  
  if (editor) {
    ctx.db.draftEditor.delete(editor.id)
  }

  // Update participant
  const participant = [...ctx.db.chatParticipant.iter()]
    .find(p => p.chatId === draft.chatId && p.identity === identity)
  
  if (participant) {
    ctx.db.chatParticipant.update(participant.id, {
      ...participant,
      isEditingDraft: false,
      activeDraftId: null,
    })
  }
})

export const finalizeDraft = reducer({
  draftId: t.string(),
  messageId: t.string(),
  content: t.string(),
  role: t.string(),
  userId: t.string().optional(),
  identity: t.string().optional(),
}, (ctx, { draftId, messageId, content, role, userId, identity }) => {
  const draft = ctx.db.draftMessage.get(draftId)
  if (!draft) return

  // Mark draft as finalized
  ctx.db.draftMessage.update(draftId, {
    ...draft,
    isFinalized: true,
    finalizedMessageId: messageId,
    updatedAt: new Date(),
  })

  // Create the actual message
  ctx.db.message.insert({
    id: messageId,
    chatId: draft.chatId,
    role,
    content,
    userId,
    identity,
    createdAt: new Date(),
    isDraft: false,
    draftId,
    version: 1,
  })

  // Clear all draft editors
  const editors = [...ctx.db.draftEditor.iter()].filter(e => e.draftId === draftId)
  for (const editor of editors) {
    ctx.db.draftEditor.delete(editor.id)
    
    // Update participant
    const participant = [...ctx.db.chatParticipant.iter()]
      .find(p => p.chatId === draft.chatId && p.identity === editor.identity)
    
    if (participant) {
      ctx.db.chatParticipant.update(participant.id, {
        ...participant,
        isEditingDraft: false,
        activeDraftId: null,
      })
    }
  }

  // Update chat
  const chat = ctx.db.chat.get(draft.chatId)
  if (chat) {
    ctx.db.chat.update(draft.chatId, { ...chat, updatedAt: new Date() })
  }
})

export const deleteDraft = reducer({
  draftId: t.string(),
}, (ctx, { draftId }) => {
  const draft = ctx.db.draftMessage.get(draftId)
  if (!draft) return

  // Clear draft editors
  const editors = [...ctx.db.draftEditor.iter()].filter(e => e.draftId === draftId)
  for (const editor of editors) {
    ctx.db.draftEditor.delete(editor.id)
    
    const participant = [...ctx.db.chatParticipant.iter()]
      .find(p => p.chatId === draft.chatId && p.identity === editor.identity)
    
    if (participant) {
      ctx.db.chatParticipant.update(participant.id, {
        ...participant,
        isEditingDraft: false,
        activeDraftId: null,
      })
    }
  }

  ctx.db.draftMessage.delete(draftId)
})

export const setTyping = reducer({
  chatId: t.string(),
  identity: t.string(),
  isTyping: t.bool(),
}, (ctx, { chatId, identity, isTyping }) => {
  const participant = [...ctx.db.chatParticipant.iter()]
    .find(p => p.chatId === chatId && p.identity === identity)
  
  if (participant) {
    ctx.db.chatParticipant.update(participant.id, {
      ...participant,
      isTyping,
      lastSeenAt: new Date(),
    })
  }
})

export const joinChat = reducer({
  chatId: t.string(),
  userId: t.string(),
  identity: t.string(),
}, (ctx, { chatId, userId, identity }) => {
  const existing = [...ctx.db.chatParticipant.iter()]
    .find(p => p.chatId === chatId && p.identity === identity)
  
  if (!existing) {
    ctx.db.chatParticipant.insert({
      id: crypto.randomUUID(),
      chatId,
      userId,
      identity,
      joinedAt: new Date(),
      lastSeenAt: new Date(),
      isTyping: false,
      isEditingDraft: false,
    })
  }
})

export const leaveChat = reducer({
  chatId: t.string(),
  identity: t.string(),
}, (ctx, { chatId, identity }) => {
  const participant = [...ctx.db.chatParticipant.iter()]
    .find(p => p.chatId === chatId && p.identity === identity)
  
  if (participant) {
    // Clean up any drafts this user was editing
    const drafts = [...ctx.db.draftMessage.iter()]
      .filter(d => d.chatId === chatId && d.userId === participant.userId)
    
    for (const draft of drafts) {
      const editors = JSON.parse(draft.editors || '[]')
      if (editors.length <= 1) {
        // Delete draft if only this user was editing
        ctx.db.draftMessage.delete(draft.id)
      } else {
        // Remove user from editors
        ctx.db.draftMessage.update(draft.id, {
          ...draft,
          editors: JSON.stringify(editors.filter((id: string) => id !== participant.userId)),
        })
      }
    }

    ctx.db.chatParticipant.delete(participant.id)
  }
})

// ... (other reducers remain the same)
export const createProject = reducer({
  id: t.string(),
  name: t.string(),
  description: t.string().optional(),
  userId: t.string(),
}, (ctx, { id, name, description, userId }) => {
  ctx.db.project.insert({
    id,
    name,
    description,
    userId,
    createdAt: new Date(),
    updatedAt: new Date(),
  })
})

export const updateProject = reducer({
  id: t.string(),
  name: t.string().optional(),
  description: t.string().optional(),
}, (ctx, { id, name, description }) => {
  const project = ctx.db.project.get(id)
  if (project) {
    ctx.db.project.update(id, {
      ...project,
      ...(name && { name }),
      ...(description && { description }),
      updatedAt: new Date(),
    })
  }
})

export const deleteProject = reducer({
  id: t.string(),
}, (ctx, { id }) => {
  ctx.db.project.delete(id)
})

export const createAgent = reducer({
  id: t.string(),
  projectId: t.string(),
  name: t.string(),
  description: t.string().optional(),
  model: t.string(),
  provider: t.string(),
  systemPrompt: t.string().optional(),
  temperature: t.float64(),
  maxTokens: t.uint32(),
}, (ctx, data) => {
  ctx.db.agent.insert({
    ...data,
    createdAt: new Date(),
    updatedAt: new Date(),
  })
})

export const updateAgent = reducer({
  id: t.string(),
  name: t.string().optional(),
  description: t.string().optional(),
  model: t.string().optional(),
  provider: t.string().optional(),
  systemPrompt: t.string().optional(),
  temperature: t.float64().optional(),
  maxTokens: t.uint32().optional(),
}, (ctx, { id, ...updates }) => {
  const agent = ctx.db.agent.get(id)
  if (agent) {
    ctx.db.agent.update(id, {
      ...agent,
      ...updates,
      updatedAt: new Date(),
    })
  }
})

export const deleteAgent = reducer({
  id: t.string(),
}, (ctx, { id }) => {
  ctx.db.agent.delete(id)
})

export const createAgentTool = reducer({
  id: t.string(),
  agentId: t.string(),
  name: t.string(),
  description: t.string(),
  inputSchema: t.string(),
  outputSchema: t.string().optional(),
  serverImpl: t.string(),
  enabled: t.bool(),
}, (ctx, data) => {
  ctx.db.agentTool.insert({
    ...data,
    createdAt: new Date(),
  })
})

export const updateAgentTool = reducer({
  id: t.string(),
  name: t.string().optional(),
  description: t.string().optional(),
  inputSchema: t.string().optional(),
  outputSchema: t.string().optional(),
  serverImpl: t.string().optional(),
  enabled: t.bool().optional(),
}, (ctx, { id, ...updates }) => {
  const tool = ctx.db.agentTool.get(id)
  if (tool) {
    ctx.db.agentTool.update(id, { ...tool, ...updates })
  }
})

export const deleteAgentTool = reducer({
  id: t.string(),
}, (ctx, { id }) => {
  ctx.db.agentTool.delete(id)
})

export const recordMonitoringEvent = reducer({
  id: t.string(),
  userId: t.string(),
  projectId: t.string(),
  agentId: t.string(),
  chatId: t.string(),
  eventType: t.string(),
  tokensIn: t.uint32(),
  tokensOut: t.uint32(),
  latencyMs: t.uint32(),
  cost: t.float64(),
  error: t.string().optional(),
}, (ctx, data) => {
  ctx.db.monitoringEvent.insert({
    ...data,
    createdAt: new Date(),
  })
})

export default spacetimedb
