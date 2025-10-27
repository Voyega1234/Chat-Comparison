"use client"

import { useEffect, useMemo, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { Conversation } from "@/lib/get-conversations"
import { Play, RotateCcw, User } from "lucide-react"

interface ConversationComparisonProps {
  conversations: Conversation[]
}

export function ConversationComparison({ conversations }: ConversationComparisonProps) {
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [adminVisibleCount, setAdminVisibleCount] = useState(0)
  const [botVisibleCount, setBotVisibleCount] = useState(0)
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([])

  if (!conversations.length) {
    return (
      <Card className="p-6 bg-card border-border shadow-sm">
        <p className="text-sm text-muted-foreground">No conversations available right now.</p>
      </Card>
    )
  }

  const safeIndex = Math.min(selectedIndex, conversations.length - 1)
  const conversation = conversations[safeIndex]

  const adminTimeline = useMemo(() => {
    const items: { key: string; role: "user" | "admin"; text: string }[] = []

    conversation.turns.forEach((turn, turnIndex) => {
      if (turn.question) {
        items.push({
          key: `admin-question-${turnIndex}`,
          role: "user",
          text: turn.question,
        })
      }

      if (turn.answer) {
        items.push({
          key: `admin-answer-${turnIndex}`,
          role: "admin",
          text: turn.answer,
        })
      }
    })

    return items
  }, [conversation.turns])

  const botTimeline = useMemo(() => {
    const items: { key: string; role: "user" | "bot"; text: string; delayMs: number }[] = []

    conversation.turns.forEach((turn, turnIndex) => {
      if (turn.question) {
        items.push({
          key: `bot-question-${turnIndex}`,
          role: "user",
          text: turn.question,
          delayMs: 500,
        })
      }

      turn.bot_messages.forEach((message, messageIndex) => {
        if (!message.message) {
          return
        }

        items.push({
          key: `bot-message-${turnIndex}-${messageIndex}`,
          role: "bot",
          text: message.message,
          delayMs: message.delayMs,
        })
      })
    })

    return items
  }, [conversation.turns])

  const clearTimers = () => {
    timersRef.current.forEach((timer) => {
      clearTimeout(timer)
    })
    timersRef.current = []
  }

  const handleStart = () => {
    if (!adminTimeline.length && !botTimeline.length) {
      return
    }

    clearTimers()
    setAdminVisibleCount(0)
    setBotVisibleCount(0)
    setIsPlaying(true)
  }

  const handleReset = () => {
    clearTimers()
    setIsPlaying(false)
    setAdminVisibleCount(0)
    setBotVisibleCount(0)
  }

  useEffect(() => {
    return () => {
      clearTimers()
    }
  }, [])

  useEffect(() => {
    if (!isPlaying) {
      return
    }

    const timers: Array<ReturnType<typeof setTimeout>> = []
    let adminDelay = 0
    adminTimeline.forEach((_, index) => {
      const stepDelay = index === 0 ? 500 : 900
      adminDelay += stepDelay
      timers.push(
        setTimeout(() => {
          setAdminVisibleCount(index + 1)
        }, adminDelay),
      )
    })

    let botDelay = 0
    botTimeline.forEach((item, index) => {
      const stepDelay = index === 0 ? item.delayMs : Math.max(item.delayMs, 400)
      botDelay += stepDelay
      timers.push(
        setTimeout(() => {
          setBotVisibleCount(index + 1)
        }, botDelay),
      )
    })

    const totalDuration = Math.max(adminDelay, botDelay)
    if (totalDuration > 0) {
      timers.push(
        setTimeout(() => {
          setIsPlaying(false)
        }, totalDuration + 500),
      )
    } else {
      setIsPlaying(false)
    }

    timersRef.current = timers

    return () => {
      timers.forEach((timer) => clearTimeout(timer))
    }
  }, [isPlaying, adminTimeline, botTimeline])

  const handleSelectConversation = (value: string) => {
    const parsedIndex = Number.parseInt(value, 10)

    if (Number.isNaN(parsedIndex)) {
      return
    }

    const boundedIndex = Math.min(Math.max(parsedIndex, 0), conversations.length - 1)

    setSelectedIndex(boundedIndex)
    handleReset()
  }

  const visibleAdminItems = adminTimeline.slice(0, adminVisibleCount)
  const visibleBotItems = botTimeline.slice(0, botVisibleCount)

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <Card className="p-4 bg-card border-border shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div className="flex-1 max-w-xs">
            <label className="text-xs font-medium text-foreground mb-1.5 block">Select Conversation</label>
            <Select value={safeIndex.toString()} onValueChange={handleSelectConversation}>
              <SelectTrigger className="w-full bg-background border-border h-9 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {conversations.map((conv, index) => (
                  <SelectItem key={`${conv.conversation_id}-${index}`} value={index.toString()}>
                    {conv.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-2">
            <Button
              onClick={handleStart}
              disabled={isPlaying}
              size="sm"
              className="gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-3 text-sm"
            >
              <Play className="w-3.5 h-3.5" />
              Start
            </Button>
            <Button
              onClick={handleReset}
              variant="outline"
              size="sm"
              className="gap-1.5 border-border bg-transparent h-9 px-3 text-sm"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Card className="flex flex-col h-[600px] overflow-hidden border-border shadow-sm">
          <div className="px-4 py-3 border-b border-border bg-card">
            <h3 className="font-medium text-sm text-foreground">Admin Response</h3>
          </div>

          <div className="flex-1 bg-background p-4 overflow-y-auto space-y-3">
            {visibleAdminItems.map((item) =>
              item.role === "user" ? (
                <div key={item.key} className="flex justify-start animate-in slide-in-from-left duration-500">
                  <div className="flex items-end gap-2 max-w-[70%]">
                    <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                      <User className="w-3.5 h-3.5 text-muted-foreground" />
                    </div>
                    <div className="bg-user-bg text-foreground rounded-[1.125rem] rounded-bl-sm px-3 py-2 shadow-sm">
                      <p className="whitespace-pre-wrap leading-relaxed text-sm">{item.text}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div key={item.key} className="flex justify-end animate-in slide-in-from-right duration-500">
                  <div className="flex items-end gap-2 max-w-[70%]">
                    <div className="bg-admin-bg text-white rounded-[1.125rem] rounded-br-sm px-3 py-2 shadow-sm">
                      <p className="whitespace-pre-wrap leading-relaxed text-sm">{item.text}</p>
                    </div>
                  </div>
                </div>
              ),
            )}

            {!visibleAdminItems.length && !isPlaying && (
              <p className="text-sm text-muted-foreground">Press Start to replay this conversation.</p>
            )}
          </div>
        </Card>

        <Card className="flex flex-col h-[600px] overflow-hidden border-border shadow-sm">
          <div className="px-4 py-3 border-b border-border bg-card">
            <h3 className="font-medium text-sm text-foreground">Bot Response</h3>
          </div>

          <div className="flex-1 bg-background p-4 overflow-y-auto space-y-3">
            {visibleBotItems.map((item) =>
              item.role === "user" ? (
                <div key={item.key} className="flex justify-start animate-in slide-in-from-left duration-500">
                  <div className="flex items-end gap-2 max-w-[70%]">
                    <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                      <User className="w-3.5 h-3.5 text-muted-foreground" />
                    </div>
                    <div className="bg-user-bg text-foreground rounded-[1.125rem] rounded-bl-sm px-3 py-2 shadow-sm">
                      <p className="whitespace-pre-wrap leading-relaxed text-sm">{item.text}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div key={item.key} className="flex justify-end animate-in slide-in-from-right duration-500">
                  <div className="flex items-end gap-2 max-w-[70%]">
                    <div className="bg-bot-bg text-white rounded-[1.125rem] rounded-br-sm px-3 py-2 shadow-sm">
                      <p className="whitespace-pre-wrap leading-relaxed text-sm">{item.text}</p>
                    </div>
                  </div>
                </div>
              ),
            )}

            {!visibleBotItems.length && !isPlaying && (
              <p className="text-sm text-muted-foreground">Press Start to replay the bot replies.</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
