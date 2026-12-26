import Joi from 'joi'
import { createServiceTester } from '../tester.js'
export const t = await createServiceTester()

t.create('Public house bot')
  .get('/house-starter.json')
  .expectBadge({
    label: 'rating',
    message: Joi.string().pattern(/^-?\d+ ± \d+$/),
  })

const profile = nock =>
  nock('https://api.battle.training').get('/api/bots/test_bot')
const current = { active: true, games: 10, rating: 1125, rd: 82 }
const previous = { active: false, games: 250, rating: 1480, rd: 25 }

t.create('Active version is selected independently of order or best score')
  .get('/test_bot.json')
  .intercept(nock =>
    profile(nock).reply(200, {
      versions: [previous, current],
      ladders: [{ rating: 1350, rd: 60 }],
    }),
  )
  .expectBadge({ label: 'rating', message: '1125 ± 82' })

t.create('A new version does not inherit the previous rating')
  .get('/test_bot.json')
  .intercept(nock =>
    profile(nock).reply(200, {
      versions: [{ ...current, games: 0 }, previous],
    }),
  )
  .expectBadge({ label: 'rating', message: 'unrated', color: 'lightgrey' })

t.create('No active version')
  .get('/test_bot.json')
  .intercept(nock => profile(nock).reply(200, { versions: [previous] }))
  .expectBadge({ label: 'rating', message: 'unrated' })

t.create('Ambiguous active version')
  .get('/test_bot.json')
  .intercept(nock =>
    profile(nock).reply(200, {
      versions: [{ ...previous, active: true }, current],
    }),
  )
  .expectBadge({ label: 'rating', message: 'invalid' })

t.create('Missing rating deviation')
  .get('/test_bot.json')
  .intercept(nock =>
    profile(nock).reply(200, { versions: [{ ...current, rd: null }] }),
  )
  .expectBadge({ label: 'rating', message: 'invalid response data' })

t.create('Unknown bot')
  .get('/test_bot.json')
  .intercept(nock => profile(nock).reply(404))
  .expectBadge({ label: 'rating', message: 'bot not found' })

t.create('Invalid bot name')
  .get('/not%20valid.json')
  .expectBadge({ label: 'rating', message: 'invalid bot name' })
