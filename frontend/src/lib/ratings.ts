import type { Rating } from './api'

export const RATINGS: { value: Rating; label: string; color: string }[] = [
  { value: 'again', label: 'Quên', color: '#c23340' },
  { value: 'hard', label: 'Khó', color: '#a86608' },
  { value: 'good', label: 'Nhớ', color: '#2b7a58' },
  { value: 'easy', label: 'Dễ', color: '#2f66b0' },
]
