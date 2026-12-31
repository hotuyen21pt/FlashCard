// The animals that can keep the user company. Cat.tsx draws them all in the same poses.

export type Ears = 'pointed' | 'floppy' | 'long' | 'round' | 'small' | 'none'
export type Tail = 'long' | 'bushy' | 'puff' | 'none'

export interface Animal {
  id: string
  name: string
  ears: Ears
  tail: Tail
  /** The colours of the cat follow the theme, so it has none here. */
  fur?: string
  /** Where it differs from the head. */
  body?: string
  belly?: string
  /** Ears that hang, stripes and patches. */
  mark?: string
  /** A thin line around pale animals. */
  edge?: string
  /** Higher or lower than the voice of the cat. */
  voice: number
}

/** The first one is there until the user chooses. */
export const ANIMALS: Animal[] = [
  { id: 'cat', name: 'Mèo', ears: 'pointed', tail: 'long', voice: 1 },
  {
    id: 'dog',
    name: 'Chó',
    ears: 'floppy',
    tail: 'long',
    fur: '#e2b983',
    belly: '#fdf3e1',
    mark: '#8f5f3a',
    voice: 0.45,
  },
  {
    id: 'rabbit',
    name: 'Thỏ',
    ears: 'long',
    tail: 'puff',
    fur: '#f6eee8',
    belly: '#f7c9cf',
    edge: '#cbb9ae',
    voice: 1.5,
  },
  {
    id: 'panda',
    name: 'Gấu trúc',
    ears: 'round',
    tail: 'puff',
    fur: '#fbfaf6',
    body: '#33343a',
    belly: '#fbfaf6',
    mark: '#33343a',
    edge: '#b9b8b2',
    voice: 0.6,
  },
  {
    id: 'fox',
    name: 'Cáo',
    ears: 'pointed',
    tail: 'bushy',
    fur: '#dd7238',
    belly: '#fff6ea',
    mark: '#fff6ea',
    voice: 1.2,
  },
  {
    id: 'bear',
    name: 'Gấu',
    ears: 'round',
    tail: 'puff',
    fur: '#9a6a45',
    belly: '#e6c8a3',
    mark: '#9a6a45',
    voice: 0.4,
  },
  {
    id: 'penguin',
    name: 'Cánh cụt',
    ears: 'none',
    tail: 'none',
    fur: '#3b4a63',
    belly: '#ffffff',
    mark: '#2b374d',
    voice: 0.8,
  },
  {
    id: 'hamster',
    name: 'Chuột',
    ears: 'small',
    tail: 'puff',
    fur: '#eab676',
    belly: '#fff4e3',
    mark: '#f3a7a0',
    voice: 1.8,
  },
  {
    id: 'frog',
    name: 'Ếch',
    ears: 'none',
    tail: 'none',
    fur: '#74b562',
    belly: '#e6f3c8',
    voice: 0.5,
  },
  {
    id: 'chick',
    name: 'Gà con',
    ears: 'none',
    tail: 'none',
    fur: '#ffd65c',
    belly: '#fff0b8',
    mark: '#f0b93a',
    edge: '#dca52b',
    voice: 2,
  },
]
export const animalOf = (id: string) => ANIMALS.find((animal) => animal.id === id) ?? ANIMALS[0]
