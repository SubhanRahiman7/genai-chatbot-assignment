"use client"

import { useState, useCallback, type MouseEvent as ReactMouseEvent } from "react"
import { MessageSquareDashed } from "lucide-react"
import { MessageList } from "./message-list"
import { Composer } from "./composer"
import { Button } from "@/components/ui/button"
import Image from "next/image"
import { DEFAULT_PERSONA_ID, PERSONAS } from "@/lib/personas"

// Data model for messages
export interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  createdAt: Date
  imageData?: string
}

// Generates a unique ID for messages
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

function personaPhotoSrc(personaId: string) {
  // Uses images you copied into `public/personas/`.
  switch (personaId) {
    case "anshuman-singh":
      return "/personas/anshuman.jpg"
    case "abhimanyu-saxena":
      return "/personas/abhimanyu.png"
    case "kshitij-mishra":
      return "/personas/kshitij.jpeg"
    default:
      return "/personas/anshuman.jpg"
  }
}

export function ChatShell() {
  const [messages, setMessages] = useState<Message[]>([])
  const [isStreaming, setIsStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [abortController, setAbortController] = useState<AbortController | null>(null)
  const [activePersonaId, setActivePersonaId] = useState(DEFAULT_PERSONA_ID)
  const isLoaded = true

  // TypeScript helper: PERSONAS is imported from a JS module.
  // Casting keeps strict mode happy while still using runtime lookups.
  const personaMap = PERSONAS as Record<string, any>
  // This is a client component, so we can safely mark the UI as loaded immediately.
  // `isLoaded` is used only to gate the empty state rendering.

  const activePersona = personaMap[activePersonaId]
  const suggestionChips: string[] = Array.isArray(activePersona?.suggestions)
    ? activePersona.suggestions
    : []

  const personasList: any[] = Object.values(personaMap)

  const handlePersonaParallaxMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    const wrapper = e.currentTarget
    const img = wrapper.querySelector("img") as HTMLImageElement | null
    if (!img) return

    const rect = wrapper.getBoundingClientRect()
    const relX = (e.clientX - rect.left) / rect.width - 0.5
    const relY = (e.clientY - rect.top) / rect.height - 0.5

    const dx = relX * 10 // px
    const dy = relY * 8 // px
    const scale = 1.08

    img.style.willChange = "transform"
    img.style.transition = "transform 70ms ease-out"
    img.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`
  }

  const handlePersonaParallaxLeave = (e: ReactMouseEvent<HTMLDivElement>) => {
    const wrapper = e.currentTarget
    const img = wrapper.querySelector("img") as HTMLImageElement | null
    if (!img) return

    img.style.transition = "transform 220ms ease-out"
    img.style.transform = "translate3d(0px, 0px, 0) scale(1)"
  }

  const onPersonaChange = useCallback(
    (personaId: string) => {
      if (!personaMap[personaId]) return
      if (personaId === activePersonaId) return

      if (abortController) abortController.abort()
      setIsStreaming(false)
      setAbortController(null)
      setError(null)
      setMessages([])
      setActivePersonaId(personaId)
    },
    [abortController, activePersonaId, personaMap],
  )

  // Send a message to the AI
  const sendMessage = useCallback(
    async (content: string, imageData?: string) => {
      if ((!content.trim() && !imageData) || isStreaming) return

      setError(null)

      const userMessage: Message = {
        id: generateId(),
        role: "user",
        content: content.trim() || "Describe this image",
        createdAt: new Date(),
        imageData,
      }

      const assistantMessage: Message = {
        id: generateId(),
        role: "assistant",
        content: "",
        createdAt: new Date(),
      }

      const newMessages = [...messages, userMessage, assistantMessage]
      setMessages(newMessages)
      setIsStreaming(true)

      const controller = new AbortController()
      setAbortController(controller)

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            personaId: activePersonaId,
            messages: [...messages, userMessage].map((m) => ({
              role: m.role,
              content: m.content,
            })),
          }),
          signal: controller.signal,
        })

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}))
          throw new Error(errData?.error || `HTTP error! status: ${response.status}`)
        }

        const data = await response.json().catch(() => ({}))
        const assistantText = (data && data.message ? String(data.message) : "").trim()

        if (!assistantText) {
          throw new Error(data?.error || "Empty response from AI service.")
        }

        setMessages((prev) =>
          prev.map((msg) => (msg.id === assistantMessage.id ? { ...msg, content: assistantText } : msg)),
        )
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMessage.id ? { ...msg, content: msg.content || "[Cancelled]" } : msg,
            ),
          )
        } else {
          console.error("Error sending message:", e)
          setError(e instanceof Error ? e.message : "An error occurred")
          setMessages((prev) => prev.filter((msg) => msg.id !== assistantMessage.id))
        }
      } finally {
        setIsStreaming(false)
        setAbortController(null)
      }
    },
    [messages, isStreaming, activePersonaId],
  )

  const retry = useCallback(() => {
    if (messages.length === 0) return
    const lastUserMessage = [...messages].reverse().find((m) => m.role === "user")
    if (lastUserMessage) {
      const index = messages.findIndex((m) => m.id === lastUserMessage.id)
      setMessages(messages.slice(0, index))
      setError(null)
      setTimeout(() => sendMessage(lastUserMessage.content, lastUserMessage.imageData), 100)
    }
  }, [messages, sendMessage])

  const stopStreaming = useCallback(() => {
    if (abortController) {
      abortController.abort()
    }
  }, [abortController])

  const clearChat = useCallback(() => {
    if (abortController) abortController.abort()
    setMessages([])
    setError(null)
  }, [abortController])

  return (
    <div
      className="relative h-dvh bg-stone-50"
      style={{
        boxShadow:
          "rgba(14, 63, 126, 0.04) 0px 0px 0px 1px, rgba(42, 51, 69, 0.04) 0px 1px 1px -0.5px, rgba(42, 51, 70, 0.04) 0px 3px 3px -1.5px, rgba(42, 51, 70, 0.04) 0px 6px 6px -3px, rgba(14, 63, 126, 0.04) 0px 12px 12px -6px, rgba(14, 63, 126, 0.04) 0px 24px 24px -12px",
      }}
    >
      <Button
        onClick={clearChat}
        variant="ghost"
        size="icon"
        className="absolute top-4 left-4 z-20 h-10 w-10 rounded-full bg-zinc-100 hover:bg-zinc-200 text-stone-600"
        aria-label="Reset chat"
      >
        <MessageSquareDashed className="w-5 h-5" />
      </Button>

      {/* Persona tiles (desktop): vertical on left */}
      <div className="absolute left-4 top-20 z-30 hidden sm:flex flex-col gap-3 pointer-events-auto">
        {personasList.map((p: any) => {
          const isActive = p.id === activePersonaId
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onPersonaChange(p.id)}
              disabled={isStreaming}
              className={[
                "relative w-44 transition-colors p-0 m-0 bg-transparent border-none shadow-none hover:bg-transparent active:bg-transparent",
              ].join(" ")}
              aria-label={`Switch persona to ${p.name}`}
            >
              <div className="flex flex-col items-center gap-2">
                <div
                  className="relative w-24 h-24 rounded-3xl overflow-hidden shadow-[0_4px_12px_rgba(0,0,0,0.12)]"
                  onMouseMove={handlePersonaParallaxMove}
                  onMouseLeave={handlePersonaParallaxLeave}
                >
                  <Image
                    src={personaPhotoSrc(p.id)}
                    alt={p.name}
                    fill
                    className={[
                      "object-cover transition-[filter] duration-300",
                      isActive ? "" : "grayscale saturate-0",
                    ].join(" ")}
                  />
                </div>
                <span
                  className="font-semibold leading-tight text-center text-[13px] whitespace-nowrap overflow-hidden text-ellipsis max-w-[172px] text-stone-900"
                >
                  {p.name}
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {/* Persona tiles (mobile): single row on top */}
      <div className="absolute left-1/2 -translate-x-1/2 top-20 z-30 flex sm:hidden flex-row gap-3 pointer-events-auto">
        {personasList.map((p: any) => {
          const isActive = p.id === activePersonaId
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onPersonaChange(p.id)}
              disabled={isStreaming}
              className={[
                "relative w-24 transition-colors p-0 m-0 bg-transparent border-none shadow-none hover:bg-transparent active:bg-transparent",
              ].join(" ")}
              aria-label={`Switch persona to ${p.name}`}
            >
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className="relative w-16 h-16 rounded-3xl overflow-hidden shadow-[0_4px_12px_rgba(0,0,0,0.12)]"
                  onMouseMove={handlePersonaParallaxMove}
                  onMouseLeave={handlePersonaParallaxLeave}
                >
                  <Image
                    src={personaPhotoSrc(p.id)}
                    alt={p.name}
                    fill
                    className={[
                      "object-cover transition-[filter] duration-300",
                      isActive ? "" : "grayscale saturate-0",
                    ].join(" ")}
                  />
                </div>
                <span
                  className="font-semibold leading-tight text-center text-[11px] whitespace-nowrap overflow-hidden text-ellipsis max-w-[92px] text-stone-900"
                >
                  {p.name}
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {suggestionChips.length > 0 && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-30 w-full max-w-2xl px-4">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {suggestionChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendMessage(chip)}
                disabled={isStreaming}
                className="shrink-0 inline-flex items-center rounded-full border border-stone-200 bg-white/80 px-3 py-1.5 text-sm text-stone-800 hover:bg-white transition-colors disabled:opacity-60"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      )}

      <MessageList
        messages={messages}
        isStreaming={isStreaming}
        error={error}
        onRetry={retry}
        isLoaded={isLoaded}
        personaName={activePersona?.name}
        personaId={activePersonaId}
      />

      <Composer
        onSend={sendMessage}
        onStop={stopStreaming}
        isStreaming={isStreaming}
        disabled={!!error}
      />
    </div>
  )
}
