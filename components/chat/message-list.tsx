"use client"

import { useEffect, useRef, useState } from "react"
import { MessageBubble } from "./message-bubble"
import type { Message } from "./chat-shell"
import { TypingIndicator } from "./typing-indicator"
import { AlertCircle, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AnimatedOrb } from "./animated-orb"

interface MessageListProps {
  messages: Message[]
  isStreaming: boolean
  error: string | null
  onRetry: () => void
  isLoaded: boolean // Added isLoaded prop to know when localStorage is loaded
  personaName?: string
  personaId?: string
}

const LAUNCH_SOUND_URL = "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/launch-SUi0itAGHr1wtvdDYYG5bzFLsIYHtP.mp3"

export function MessageList({
  messages,
  isStreaming,
  error,
  onRetry,
  isLoaded,
  personaName,
  personaId,
}: MessageListProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const [autoScroll, setAutoScroll] = useState(true)
  const rafRef = useRef<number | null>(null)
  const [hasAnimated, setHasAnimated] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const lastScrollRef = useRef<number>(0)
  const hasPlayedIntroRef = useRef(false) // Track if intro has played

  useEffect(() => {
    if (!isLoaded) return // Wait for localStorage to load

    // Only animate if no messages were loaded (fresh start)
    if (messages.length === 0 && !hasPlayedIntroRef.current) {
      setHasAnimated(true)
      hasPlayedIntroRef.current = true

      audioRef.current = new Audio(LAUNCH_SOUND_URL)
      audioRef.current.volume = 0.5
      audioRef.current.play().catch(() => {
        // Ignore autoplay errors - browser may block without user interaction
      })
    } else if (messages.length > 0) {
      // Skip animation if messages exist
      window.setTimeout(() => setHasAnimated(false), 0)
      hasPlayedIntroRef.current = true
    }

    return () => {
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current = null
      }
    }
  }, [isLoaded, messages.length])

  useEffect(() => {
    if (!containerRef.current) return
    // Immediate scroll to bottom when messages change
    const container = containerRef.current
    container.scrollTop = container.scrollHeight
    setAutoScroll(true)
  }, [messages.length])

  useEffect(() => {
    if (!isStreaming || !autoScroll || !containerRef.current) {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      return
    }

    const container = containerRef.current
    lastScrollRef.current = container.scrollTop

    const smoothScroll = () => {
      if (!container) return

      const { scrollHeight, clientHeight } = container
      const targetScroll = scrollHeight - clientHeight
      const currentScroll = lastScrollRef.current
      const diff = targetScroll - currentScroll

      if (diff > 0.5) {
        const newScroll = currentScroll + diff * 0.03
        lastScrollRef.current = newScroll
        container.scrollTop = newScroll
      }

      rafRef.current = requestAnimationFrame(smoothScroll)
    }

    // Start immediately
    rafRef.current = requestAnimationFrame(smoothScroll)

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [isStreaming, autoScroll])

  // Detect if user scrolls up to disable auto-scroll
  const handleScroll = () => {
    if (!containerRef.current || isStreaming) return

    const { scrollTop, scrollHeight, clientHeight } = containerRef.current
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 150
    setAutoScroll(isAtBottom)
  }

  const lastMessage = messages[messages.length - 1]
  const showTypingIndicator =
    isStreaming &&
    (messages.length === 0 ||
      lastMessage?.role === "user" ||
      (lastMessage?.role === "assistant" && lastMessage?.content === ""))

  // For the empty-state greeting:
  // We keep the currently displayed persona id so text doesn't swap immediately on persona change.
  const [displayPersonaId, setDisplayPersonaId] = useState<string | undefined>(personaId)
  const [textSwapState, setTextSwapState] = useState<"idle" | "out" | "in">("in")

  useEffect(() => {
    if (!isLoaded) return
    if (messages.length !== 0) return
    if (error) return
    if (isStreaming) return
    if (!personaId) return

    if (personaId === displayPersonaId) return

    // If this is the initial sync from "undefined", just show it.
    if (!displayPersonaId) {
      window.setTimeout(() => {
        setDisplayPersonaId(personaId)
        setTextSwapState("in")
      }, 0)
      return
    }

    // Animate the old greeting out, then swap persona text.
    window.setTimeout(() => setTextSwapState("out"), 0)
    const timeout = window.setTimeout(() => {
      setDisplayPersonaId(personaId)
      setTextSwapState("in")
    }, 130)

    return () => window.clearTimeout(timeout)
  }, [personaId, displayPersonaId, isLoaded, messages.length, error, isStreaming])

  useEffect(() => {
    if (textSwapState !== "in") return
    const timeout = window.setTimeout(() => setTextSwapState("idle"), 220)
    return () => window.clearTimeout(timeout)
  }, [textSwapState])

  const greetingTitleClasses =
    "text-lg font-medium text-gray-500 transition-all duration-200 ease-out"
  const greetingSubtitleClasses =
    "text-sm mt-1 text-gray-400 transition-all duration-250 ease-out"

  const titleSwapStyle =
    textSwapState === "out"
      ? { opacity: 0, transform: "translateY(6px)", filter: "blur(3px)" }
      : { opacity: 1, transform: "translateY(0px)", filter: "blur(0px)" }

  const subtitleSwapStyle =
    textSwapState === "out"
      ? { opacity: 0, transform: "translateY(6px)", filter: "blur(3px)" }
      : { opacity: 1, transform: "translateY(0px)", filter: "blur(0px)", transitionDelay: "70ms" }

  if (!isLoaded) {
    return (
      <div className="absolute inset-0 flex items-center justify-center">
        <AnimatedOrb size={64} />
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="absolute inset-0 overflow-y-auto pt-32 pb-32 space-y-4 border-none pl-48 pr-6"
      role="log"
      aria-label="Chat messages"
      aria-live="polite"
    >
      {/* Empty state */}
      {messages.length === 0 && !error && !isStreaming && (
        <div className="flex flex-col items-center justify-center h-full text-center text-stone-400">
          <div className={`mb-4 ${hasAnimated ? "orb-intro" : ""}`}>
            <AnimatedOrb size={128} />
          </div>
          {(() => {
            const p = displayPersonaId || ""
            const name = personaName || "your persona"

            const copyMap = {
              "anshuman-singh": {
                title: `Hi, I am ${name}.`,
                subtitle:
                  "Let's build your DSA mastery and land that dream tech role through consistent, structured practice.",
              },
              "abhimanyu-saxena": {
                title: `Hi, I am ${name}.`,
                subtitle:
                  "Let’s design a focused, realistic DSA and interview-prep plan that fits your schedule and gets you closer to your target roles.",
              },
              "kshitij-mishra": {
                title: `Hi, I am ${name}.`,
                subtitle:
                  "I’m an AI coach inspired by Kshitij Mishra’s public teaching style, here to help you stay consistent with DSA and web development using structured, long-term plans.",
              },
            } as Record<string, { title: string; subtitle: string }>

            const selected = copyMap[p] || {
              title: `Hi, I am ${name}.`,
              subtitle: "Tell me your goal and constraints, and I’ll help you move forward.",
            }

            return (
              <>
                <p className={greetingTitleClasses} style={titleSwapStyle}>
                  {selected.title}
                </p>
                <p className={greetingSubtitleClasses} style={subtitleSwapStyle}>
                  {selected.subtitle}
                </p>
              </>
            )
          })()}
        </div>
      )}

      {/* Messages */}
      {messages
        .filter((message) => {
          // Hide empty assistant messages during streaming - they'll be shown as typing indicator instead
          if (isStreaming && message.role === "assistant" && message === lastMessage && message.content === "") {
            return false
          }
          return true
        })
        .map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            isStreaming={isStreaming && message.role === "assistant" && message === lastMessage}
            personaName={personaName}
            personaId={personaId}
          />
        ))}

      {showTypingIndicator && (
        <TypingIndicator personaId={personaId} personaName={personaName} />
      )}

      {/* Error state */}
      {error && (
        <div
          className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl"
          role="alert"
          style={{
            boxShadow:
              "rgba(14, 63, 126, 0.04) 0px 0px 0px 1px, rgba(42, 51, 69, 0.04) 0px 1px 1px -0.5px, rgba(42, 51, 70, 0.04) 0px 3px 3px -1.5px, rgba(42, 51, 70, 0.04) 0px 6px 6px -3px, rgba(14, 63, 126, 0.04) 0px 12px 12px -6px, rgba(14, 63, 126, 0.04) 0px 24px 24px -12px",
          }}
        >
          <AlertCircle className="w-5 h-5 text-red-500 shrink-0" aria-hidden="true" />
          <div className="flex-1">
            <p className="text-sm font-medium text-red-800">Something went wrong</p>
            <p className="text-xs text-red-600 mt-0.5">{error}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onRetry}
            className="text-red-600 hover:text-red-700 hover:bg-red-100 transition-colors"
            aria-label="Retry sending message"
          >
            <RefreshCw className="w-4 h-4 mr-1" aria-hidden="true" />
            Retry
          </Button>
        </div>
      )}

      {/* Scroll anchor */}
      <div ref={bottomRef} aria-hidden="true" className="h-20" />
    </div>
  )
}
