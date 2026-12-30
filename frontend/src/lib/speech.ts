// Web Speech API: reading aloud (speechSynthesis) and dictation (SpeechRecognition).

import { useSyncExternalStore } from 'react'
import { music } from './music'

// Keep in step with Lang in backend/app/schemas.py.
export const LANGUAGES: Record<string, string> = {
  'vi-VN': 'Tiếng Việt',
  'en-US': 'Anh (Mỹ)',
  'en-GB': 'Anh (Anh)',
  'ja-JP': 'Tiếng Nhật',
  'ko-KR': 'Tiếng Hàn',
  'zh-CN': 'Tiếng Trung',
  'fr-FR': 'Tiếng Pháp',
  'de-DE': 'Tiếng Đức',
}

export const canSpeak = 'speechSynthesis' in window

// Some browsers load voices only after the first request for them.
if (canSpeak) speechSynthesis.getVoices()

function findVoice(lang: string) {
  const voices = speechSynthesis.getVoices()
  const normal = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-')
  return (
    voices.find((v) => normal(v) === lang) ??
    voices.find((v) => normal(v).split('-')[0] === lang.split('-')[0])
  )
}

let latest: SpeechSynthesisUtterance | null = null

let speaking = false
const listeners = new Set<() => void>()
function setSpeaking(next: boolean) {
  if (speaking === next) return
  speaking = next
  listeners.forEach((listener) => listener())
}
/** True while the device reads something aloud. */
export const useSpeaking = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => speaking,
  )

/** Reads text aloud. Returns a message when the device has no suitable voice. */
export function speak(text: string, lang: string, rate = 0.95): string | null {
  speechSynthesis.cancel()
  const voice = findVoice(lang)
  if (!voice && speechSynthesis.getVoices().length > 0) {
    return `Thiết bị này chưa có giọng đọc ${LANGUAGES[lang] ?? lang}. Hãy cài thêm trong phần cài đặt ngôn ngữ, hoặc dùng Edge.`
  }
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = lang
  if (voice) utterance.voice = voice
  utterance.rate = rate
  // Cancelling an older reading ends it late; only the newest may restore the music.
  latest = utterance
  const restore = () => {
    if (latest !== utterance) return
    music.duck(1)
    setSpeaking(false)
  }
  utterance.onstart = () => {
    if (latest !== utterance) return
    music.duck(0.2)
    setSpeaking(true)
  }
  utterance.onend = restore
  utterance.onerror = restore
  speechSynthesis.speak(utterance)
  return null
}

export function stopSpeaking() {
  if (canSpeak) speechSynthesis.cancel()
  setSpeaking(false)
}

interface Recognition {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: { results: ArrayLike<{ transcript: string }>[] }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  onspeechstart: (() => void) | null
  onspeechend: (() => void) | null
  start(): void
  abort(): void
  stop(): void
}

const speechWindow = window as unknown as Record<string, (new () => Recognition) | undefined>
const RecognitionClass = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition

export const canDictate = RecognitionClass !== undefined

const DICTATION_ERRORS: Record<string, string> = {
  'not-allowed': 'Trình duyệt đang chặn micro. Hãy cho phép micro cho trang này.',
  'service-not-allowed': 'Trình duyệt đang chặn micro. Hãy cho phép micro cho trang này.',
  'no-speech': 'Chưa nghe thấy gì. Hãy thử nói lại.',
  'audio-capture': 'Không tìm thấy micro.',
  network: 'Nhận giọng nói cần kết nối mạng.',
  'language-not-supported': 'Trình duyệt chưa nhận được giọng nói của ngôn ngữ này.',
}

/** Listens for one phrase. onText gets the best guess first, then other guesses. */
export function dictate(
  lang: string,
  handlers: {
    onText(text: string, guesses: string[]): void
    onError(message: string): void
    onEnd(): void
    /** Whether the browser hears someone talking right now. */
    onVoice?(heard: boolean): void
  },
): Recognition {
  const recognition = new RecognitionClass!()
  recognition.lang = lang
  recognition.interimResults = false
  recognition.maxAlternatives = 5
  recognition.onresult = (event) => {
    const guesses = Array.from(event.results[0], (guess) => guess.transcript)
    handlers.onText(guesses[0], guesses)
  }
  recognition.onerror = (event) => {
    if (event.error !== 'aborted') {
      handlers.onError(DICTATION_ERRORS[event.error] ?? 'Không nhận được giọng nói.')
    }
  }
  recognition.onspeechstart = () => handlers.onVoice?.(true)
  recognition.onspeechend = () => handlers.onVoice?.(false)
  recognition.onend = () => {
    music.duck(1)
    handlers.onEnd()
  }
  recognition.start()
  music.duck(0) // Keep the music out of the microphone.
  return recognition
}
