import { expect } from 'chai'
import nock from 'nock'
import { cleanUpNockAfterEach, defaultContext } from '../test-helpers.js'
// use NPM Version as an example implementation of NpmBase for this test
import NpmVersion from './npm-version.service.js'
import { NpmLastUpdateWithTag } from './npm-last-update.service.js'

describe('npm', function () {
  cleanUpNockAfterEach()

  it('ignores inherited dist tags when looking up the last update', async function () {
    const scope = nock('https://registry.npmjs.org')
      .get('/npm')
      .reply(200, { 'dist-tags': {}, time: {} })

    const badge = await NpmLastUpdateWithTag.invoke(
      defaultContext,
      { private: {}, public: { services: { npm: { authorizedOrigins: [] } } } },
      { packageName: 'npm', tag: 'constructor' },
    )
    expect(badge.message).to.equal('tag not found')
    scope.done()
  })

  describe('auth', function () {
    it('sends the auth information as configured', async function () {
      const token = 'abc123'

      const scope = nock('https://registry.npmjs.org', {
        reqheaders: { Accept: '*/*', Authorization: `Bearer ${token}` },
      })
        .get('/-/package/npm/dist-tags')
        .reply(200, { latest: '0.1.0' })

      const config = {
        public: {
          services: {
            npm: {
              authorizedOrigins: ['https://registry.npmjs.org'],
            },
          },
        },
        private: {
          npm_token: token,
        },
      }

      expect(
        await NpmVersion.invoke(defaultContext, config, { packageName: 'npm' }),
      ).to.deep.equal({
        color: 'orange',
        label: 'npm',
        message: 'v0.1.0',
      })

      scope.done()
    })
  })
})
