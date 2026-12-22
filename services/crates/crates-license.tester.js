import { createServiceTester } from '../tester.js'
export const t = await createServiceTester()

t.create('license')
  .get('/libc.json')
  .expectBadge({ label: 'license', message: 'MIT OR Apache-2.0' })

t.create('license (prerelease newer than the latest stable version)')
  .get('/libc.json')
  .intercept(nock =>
    nock('https://crates.io')
      .get('/api/v1/crates/libc?include=default_version,downloads')
      .reply(200, {
        crate: {
          downloads: 42,
          recent_downloads: 42,
          max_stable_version: '0.2.192',
          max_version: '1.0.0-alpha.5',
        },
        versions: [
          {
            downloads: 42,
            license: 'MIT OR Apache-2.0',
            num: '0.2.192',
            crate_size: 42,
          },
        ],
      }),
  )
  .expectBadge({ label: 'license', message: 'MIT OR Apache-2.0' })

t.create('license (with version)')
  .get('/libc/0.2.44.json')
  .expectBadge({ label: 'license', message: 'MIT OR Apache-2.0' })

t.create('license (not found)')
  .get('/not-a-real-package.json')
  .expectBadge({ label: 'license', message: 'not found' })

// https://github.com/badges/shields/issues/7073
t.create('license (null licenses in history)')
  .get('/stun.json')
  .expectBadge({ label: 'license', message: 'MIT/Apache-2.0' })

t.create('license (version with null license)')
  .get('/stun/0.0.1.json')
  .expectBadge({ label: 'license', message: 'invalid null license' })
