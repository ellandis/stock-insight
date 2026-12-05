import { Router } from 'express';
import { ApiError } from '../lib/errors.js';
import { rateLimit } from '../lib/rateLimit.js';
import { runAgent } from '../agent/agent.js';

const MAX_MESSAGES = 20;
const MAX_CHARS = 2000;

// Checks the chat history sent from the browser.
export function parseMessages(body) {
  const messages = body?.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new ApiError(400, 'messages must be a non-empty array');
  }
  const recent = messages.slice(-MAX_MESSAGES);
  for (const m of recent) {
    if (!['user', 'assistant'].includes(m?.role) || typeof m.content !== 'string' || !m.content.trim()) {
      throw new ApiError(400, 'Each message needs a role (user or assistant) and text content');
    }
    if (m.content.length > MAX_CHARS) throw new ApiError(400, `Messages are limited to ${MAX_CHARS} characters`);
  }
  if (recent.at(-1).role !== 'user') throw new ApiError(400, 'The last message must be from the user');
  return recent.map(({ role, content }) => ({ role, content: content.trim() }));
}

export function agentRouter({ llm, declarations, handlers, limit = { max: 10, windowMs: 60_000 } }) {
  const r = Router();

  // POST /api/agent  { messages: [{ role: 'user' | 'assistant', content }] }
  r.post('/agent', rateLimit(limit), async (req, res) => {
    if (!llm) throw new ApiError(503, 'Assistant is not configured. Add GEMINI_API_KEY to server/.env');
    const messages = parseMessages(req.body);
    res.json(await runAgent({ llm, declarations, handlers, messages }));
  });

  return r;
}
