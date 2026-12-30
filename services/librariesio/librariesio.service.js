import { retiredService } from '../index.js'

const label = 'libraries.io'
const dateAdded = new Date('2026-12-30')
const packagePattern = ':platform/:packageName+'

export default [
  retiredService({
    category: 'dependencies',
    route: {
      base: 'librariesio/release',
      pattern: ':platform/:packageNameAndVersion+',
    },
    label,
    dateAdded,
  }),
  retiredService({
    category: 'dependencies',
    route: { base: 'librariesio/github', pattern: ':user/:repo' },
    label,
    dateAdded,
  }),
  retiredService({
    category: 'other',
    route: { base: 'librariesio/dependents', pattern: packagePattern },
    label,
    dateAdded,
  }),
  retiredService({
    category: 'other',
    route: { base: 'librariesio/dependent-repos', pattern: packagePattern },
    label,
    dateAdded,
  }),
  retiredService({
    category: 'rating',
    route: { base: 'librariesio/sourcerank', pattern: packagePattern },
    label,
    dateAdded,
  }),
]
