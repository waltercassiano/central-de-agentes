import Dexie from 'dexie';

export const db = new Dexie('AgentCentralDB');

db.version(1).stores({
  chatHistory: '++id, conversationId, role, name, turnSeq, timestamp',
  tasks: 'id, status, assignee, createdAt',
  mcpServers: '++id, name, url, status'
});

db.version(2)
  .stores({
    chatHistory: '++id, conversationId, role, name, turnSeq, timestamp',
    tasks: 'id, status, assignee, createdAt',
    mcpServers: '++id, name, url, status',
    assets: '++id, taskId, name, mimeType, createdAt',
  })
  .upgrade((tx) =>
    tx
      .table('tasks')
      .toCollection()
      .modify((task) => {
        if (task.status === 'waiting_admin') {
          task.status = 'waiting';
        }
      })
  );

db.version(3).stores({
  chatHistory: '++id, conversationId, role, name, turnSeq, timestamp',
  tasks: 'id, status, assignee, routineId, createdAt',
  mcpServers: '++id, name, url, status',
  assets: '++id, taskId, name, mimeType, createdAt',
  routines: 'id, enabled, nextRunAt, createdAt',
});
