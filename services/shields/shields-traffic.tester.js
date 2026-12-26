import { createServiceTester } from '../tester.js'
import { noToken } from '../test-helpers.js'
import ShieldsTraffic from './shields-traffic.service.js'

export const t = await createServiceTester()
const noApiToken = noToken(ShieldsTraffic)
const count = /^\d+(?:\.\d+)?[KMBT]? \/ 30d$/

t.create('Requests')
  .skipWhen(noApiToken)
  .get('/requests.json')
  .expectBadge({ label: 'requests', message: count })

t.create('Data served')
  .skipWhen(noApiToken)
  .get('/data-served.json')
  .expectBadge({
    label: 'data served',
    message: /^\d+(?:\.\d+)? [kMGTPE]?B \/ 30d$/,
  })

t.create('Unique IPs')
  .skipWhen(noApiToken)
  .get('/unique-visitors.json')
  .expectBadge({ label: 'shields.io unique IPs', message: count })

t.create('Unknown metric')
  .get('/unknown.json')
  .expectBadge({ label: '404', message: 'badge not found' })
