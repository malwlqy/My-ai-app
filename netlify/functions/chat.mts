import type { Config } from '@netlify/functions'
import { GoogleGenAI } from '@google/genai'

const MODEL = 'gemini-3.8-flash'

type HistoryItem = { role: 'user' | 'assistant'; text: string }

export default async (req: Request) => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method Not Allowed' }, { status: 405 })
  }

  let body: { message?: unknown; systemPrompt?: unknown; history?: unknown }
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const message = body.message
  if (!message || typeof message !== 'string') {
    return Response.json({ error: 'Message is required' }, { status: 400 })
  }
  const systemPrompt = typeof body.systemPrompt === 'string' ? body.systemPrompt.slice(0, 4000) : ''
  const history = (Array.isArray(body.history) ? body.history.slice(-10) : []) as HistoryItem[]

  const contents = history
    .filter((m) => m && typeof m.text === 'string' && (m.role === 'user' || m.role === 'assistant'))
    .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.text }] }))

  const last = contents[contents.length - 1]
  if (!last || last.role !== 'user' || last.parts[0].text !== message) {
    contents.push({ role: 'user', parts: [{ text: message }] })
  }

  try {
    const ai = new GoogleGenAI({})
    const response = await ai.models.generateContent({
      model: MODEL,
      contents,
      ...(systemPrompt ? { config: { systemInstruction: systemPrompt } } : {}),
    })
    return Response.json({ reply: response.text || 'تعذر الحصول على رد.' })
  } catch (err) {
    console.error('chat error', err)
    return Response.json({ error: 'Server error' }, { status: 500 })
  }
}

export const config: Config = {
  path: '/api/chat',
}
