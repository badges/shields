import { expect } from 'chai'
import nock from 'nock'
import { cleanUpNockAfterEach, defaultContext } from '../test-helpers.js'
import NpmBase from './npm-base.js'

class DummyNpmService extends NpmBase {
  static route = { base: 'fake-base' }

  async handle(namedParams, queryParams) {
    const { license } = await this.fetchPackageData(
      this.constructor.unpackParams(namedParams, queryParams),
    )
    return { message: license }
  }
}

describe('NpmBase', function () {
  cleanUpNockAfterEach()

  const token = 'abc123'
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

  describe('auth', function () {
    it('sends the auth information as configured', async function () {
      const scope = nock('https://registry.npmjs.org', {
        reqheaders: { Accept: '*/*', Authorization: `Bearer ${token}` },
      })
        .get('/npm/latest')
        .reply(200, { license: 'MIT' })

      expect(
        await DummyNpmService.invoke(defaultContext, config, {
          packageName: 'npm',
        }),
      ).to.have.property('message', 'MIT')

      scope.done()
    })
  })

  describe('fetchPackageData', function () {
    it('ignores inherited dist tags', async function () {
      const scope = nock('https://registry.npmjs.org')
        .get('/npm')
        .reply(200, { 'dist-tags': {}, versions: {} })

      const badge = await DummyNpmService.invoke(defaultContext, config, {
        packageName: 'npm',
        tag: 'constructor',
      })
      expect(badge.message).to.equal('tag not found')
      scope.done()
    })
  })
})
