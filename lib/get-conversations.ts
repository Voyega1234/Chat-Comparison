import Papa from 'papaparse'

const CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vSROAC-qQCU9szVhM1XP-JqCce3U-KXPpiuXTi64f6YwXscKbGT7nHYUe864m44kjqOs98ZjXCDNBQ_/pub?gid=1151404569&single=true&output=csv'

type RawConversationRow = {
  conversation_id?: string
  question_time_first?: string
  answer_time_first?: string
  question?: string
  answers?: string
  bot_anwers?: string
}

const MIN_DELAY_MS = 350
const MAX_DELAY_MS = 1500

export type BotMessage = {
  message: string
  delayMs: number
}

export type ConversationTurn = {
  question: string
  answer: string
  bot_messages: BotMessage[]
}

export type Conversation = {
  conversation_id: string
  question_time_first: string
  answer_time_first: string
  name: string
  turns: ConversationTurn[]
}

export async function getConversations(): Promise<Conversation[]> {
  const response = await fetch(CSV_URL, { cache: 'no-store' })

  if (!response.ok) {
    throw new Error(`Failed to load conversations (${response.status})`)
  }

  const csvText = await response.text()
  const parsed = Papa.parse<RawConversationRow>(csvText, {
    header: true,
    skipEmptyLines: true,
  })

  if (parsed.errors.length) {
    console.error('Errors while parsing conversation CSV', parsed.errors)
  }

  const groups = new Map<string, RawConversationRow[]>()

  parsed.data.forEach((row) => {
    const conversationId = row.conversation_id?.trim()
    if (!conversationId) {
      return
    }

    const existing = groups.get(conversationId)
    if (existing) {
      existing.push(row)
    } else {
      groups.set(conversationId, [row])
    }
  })

  const conversations: Conversation[] = []

  groups.forEach((rows, conversationId) => {
    const cleanedRows = rows.map((row) => ({
      question_time_first: row.question_time_first?.trim() ?? '',
      answer_time_first: row.answer_time_first?.trim() ?? '',
      question: row.question?.trim() ?? '',
      answers: row.answers?.trim() ?? '',
      bot_messages: parseBotMessages(row.bot_anwers),
    }))

    const question_time_first = earliestValue(
      cleanedRows.map((row) => row.question_time_first),
    )
    const answer_time_first = earliestValue(
      cleanedRows.map((row) => row.answer_time_first),
    )

    const turns = cleanedRows
      .map((row) => ({
        question: row.question,
        answer: row.answers,
        bot_messages: row.bot_messages,
      }))
      .filter(
        (turn) =>
          turn.question ||
          turn.answer ||
          (turn.bot_messages && turn.bot_messages.length > 0),
      )

    conversations.push({
      conversation_id: conversationId,
      question_time_first,
      answer_time_first,
      name: conversationId,
      turns,
    })
  })

  // Generate alphabetical customer names (A to Z) instead of using conversation_id
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  conversations.forEach((conversation, index) => {
    const letterIndex = index % alphabet.length
    const letter = alphabet[letterIndex]
    conversation.name = `Customer ${letter}`
  })

  return conversations
}

function parseBotMessages(rawValue?: string): BotMessage[] {
  if (!rawValue) {
    return []
  }

  const trimmed = rawValue.trim()

  try {
    const parsed = JSON.parse(trimmed) as
      | Array<{ message?: string; delay?: string | number } | string>
      | undefined

    if (!Array.isArray(parsed)) {
      return []
    }

    return parsed
      .map((entry) => {
        if (typeof entry === 'string') {
          return {
            message: entry.trim(),
            delayMs: clampDelay(800),
          }
        }

        const message = entry.message?.trim() ?? ''
        const delayMs = toDelayMs(entry.delay)

        if (!message) {
          return null
        }

        return {
          message,
          delayMs,
        }
      })
      .filter((item): item is BotMessage => Boolean(item && item.message))
  } catch {
    return trimmed
      ? [
          {
            message: trimmed,
            delayMs: clampDelay(800),
          },
        ]
      : []
  }
}

function earliestValue(values: string[]) {
  const filtered = values.filter(Boolean)
  if (!filtered.length) {
    return ''
  }

  return filtered.reduce((earliest, current) =>
    current < earliest ? current : earliest,
  )
}

function toDelayMs(value: string | number | undefined) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return clampDelay(Math.round(value * 1000))
  }

  if (typeof value === 'string') {
    const numeric = Number.parseFloat(value)
    if (!Number.isNaN(numeric)) {
      return clampDelay(Math.round(numeric * 1000))
    }
  }

  return clampDelay(800)
}

function clampDelay(value: number) {
  if (!Number.isFinite(value)) {
    return MIN_DELAY_MS
  }

  return Math.min(Math.max(value, MIN_DELAY_MS), MAX_DELAY_MS)
}
