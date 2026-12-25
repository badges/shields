import { semverRange } from '../validators.js'
import { createServiceTester } from '../tester.js'
export const t = await createServiceTester()

t.create('gets the Node range from the npm package')
  .get('/npm/node.json')
  .expectBadge({ label: 'node', message: semverRange, color: 'blue' })

t.create('selects the requested engine without comparing it to Node releases')
  .intercept(nock =>
    nock('https://registry.npmjs.org')
      .get('/example/latest')
      .reply(200, { engines: { node: '>=20', bun: '^1.2.0' } }),
  )
  .get('/example/bun.json')
  .expectBadge({ label: 'bun', message: '^1.2.0', color: 'blue' })

t.create('reads the latest version of a scoped package on a custom registry')
  .intercept(nock =>
    nock('https://registry.npmjs.com')
      .get('/@example%2Fwidget')
      .reply(200, {
        'dist-tags': { latest: '1.0.0' },
        versions: { '1.0.0': { engines: { deno: '>=2' } } },
      }),
  )
  .get('/@example/widget/deno.json?registry_uri=https://registry.npmjs.com')
  .expectBadge({ label: 'deno', message: '>=2', color: 'blue' })

t.create('handles packages with no engines field')
  .intercept(nock =>
    nock('https://registry.npmjs.org').get('/example/latest').reply(200, {}),
  )
  .get('/example/npm.json')
  .expectBadge({ label: 'npm', message: 'not specified', color: 'lightgrey' })

t.create('does not treat inherited properties as declared engines')
  .intercept(nock =>
    nock('https://registry.npmjs.org')
      .get('/example/latest')
      .reply(200, { engines: { node: '>=20' } }),
  )
  .get('/example/constructor.json')
  .expectBadge({
    label: 'constructor',
    message: 'not specified',
    color: 'lightgrey',
  })
