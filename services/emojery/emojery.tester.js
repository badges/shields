import { isMetric } from '../test-validators.js'
import { createServiceTester } from '../tester.js'

export const t = await createServiceTester()

t.create('Reactions (target with a slash)')
  .get('/github/khasky/emojery.json')
  .expectBadge({ label: 'reactions', message: isMetric })

t.create('Reactions (large total)')
  .get('/youtube/dQw4w9WgXcQ.json')
  .intercept(nock =>
    nock('https://api.emojery.app')
      .get('/badge/youtube/dQw4w9WgXcQ.json')
      .reply(200, { message: '1.2k', total: 1234 }),
  )
  .expectBadge({ label: 'reactions', message: '1.2k', color: 'blue' })

t.create('Reactions (unknown site)')
  .get('/not-a-site/abc.json')
  .expectBadge({ label: 'reactions', message: 'target not found' })

t.create('Reactions (counter unavailable)')
  .get('/github/khasky/emojery.json')
  .intercept(nock =>
    nock('https://api.emojery.app')
      .get('/badge/github/khasky/emojery.json')
      .reply(200, { message: 'busy', isError: true }),
  )
  .expectBadge({ label: 'reactions', message: 'busy' })
