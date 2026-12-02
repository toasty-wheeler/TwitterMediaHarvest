import { DEFAULT_ACCENT, pickAccent, textColorOn } from './accentColor'

describe('pickAccent', () => {
  it.each([
    {
      name: 'first colourful candidate',
      colors: ['rgb(249, 24, 128)', 'rgb(29, 155, 240)'],
      expected: 'rgb(249, 24, 128)',
    },
    {
      name: 'skips greys, black and white',
      colors: [
        'rgb(231, 233, 234)',
        'rgb(0, 0, 0)',
        'rgb(255, 255, 255)',
        'rgb(255, 212, 0)',
      ],
      expected: 'rgb(255, 212, 0)',
    },
    {
      name: 'skips transparent and unparseable values',
      colors: ['rgba(0, 0, 0, 0)', '', 'inherit', 'rgb(120, 86, 255)'],
      expected: 'rgb(120, 86, 255)',
    },
    {
      name: 'falls back to X blue',
      colors: ['rgb(15, 20, 25)'],
      expected: DEFAULT_ACCENT,
    },
  ])('picks the $name', ({ colors, expected }) => {
    expect(pickAccent(colors)).toBe(expected)
  })
})

describe('textColorOn', () => {
  it.each([
    { name: 'yellow', accent: 'rgb(255, 212, 0)', expected: 'rgb(15, 20, 25)' },
    {
      name: 'blue',
      accent: 'rgb(29, 155, 240)',
      expected: 'rgb(255, 255, 255)',
    },
    {
      name: 'purple',
      accent: 'rgb(120, 86, 255)',
      expected: 'rgb(255, 255, 255)',
    },
  ])('keeps text readable on $name', ({ accent, expected }) => {
    expect(textColorOn(accent)).toBe(expected)
  })
})
