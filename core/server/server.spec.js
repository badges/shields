import path from 'path'
import { fileURLToPath } from 'url'
import { execFileSync } from 'node:child_process'
import { expect } from 'chai'
import isSvg from 'is-svg'
import config from 'config'
import nock from 'nock'
import sinon from 'sinon'
import got from '../got-test-client.js'
import Server, { sortServicesByRoute } from './server.js'
import { createTestServer } from './in-process-server-test-helpers.js'

describe('The server', function () {
  describe('running', function () {
    let server, baseUrl
    before('Start the server', async function () {
      // Fixes https://github.com/badges/shields/issues/2611
      this.timeout(10000)
      server = await createTestServer({
        public: {
          documentRoot: path.resolve(
            path.dirname(fileURLToPath(import.meta.url)),
            'test-public',
          ),
        },
      })
      baseUrl = server.baseUrl
      await server.start()
    })
    after('Shut down the server', async function () {
      if (server) {
        await server.stop()
      }
      server = undefined
    })

    it('should allow strings for port', async function () {
      // fixes #4391 - This allows the app to be run using iisnode, which uses a named pipe for the port.
      const pipeServer = await createTestServer({
        public: {
          bind: {
            port: '\\\\.\\pipe\\9c137306-7c4d-461e-b7cf-5213a3939ad6',
          },
        },
      })
      expect(pipeServer).to.not.be.undefined
    })

    it('should produce colorscheme badges', async function () {
      const { statusCode, body } = await got(`${baseUrl}:fruit-apple-green.svg`)
      expect(statusCode).to.equal(200)
      expect(body)
        .to.satisfy(isSvg)
        .and.to.include('fruit')
        .and.to.include('apple')
    })

    it('should serve front-end with default maxAge', async function () {
      const { headers } = await got(`${baseUrl}/`)
      expect(headers['cache-control']).to.equal('max-age=300, s-maxage=300')
    })

    it('should serve static badges without logo with maxAge=432000', async function () {
      const { headers } = await got(`${baseUrl}badge/foo-bar-blue`)
      expect(headers['cache-control']).to.equal(
        'max-age=432000, s-maxage=432000',
      )
    })

    it('should serve badges with with logo with maxAge=86400', async function () {
      const { headers } = await got(
        `${baseUrl}badge/foo-bar-blue?logo=javascript`,
      )
      expect(headers['cache-control']).to.equal('max-age=86400, s-maxage=86400')
    })

    it('should return cors header for the request', async function () {
      const { statusCode, headers } = await got(
        `${baseUrl}badge/foo-bar-blue.svg`,
      )
      expect(statusCode).to.equal(200)
      expect(headers['access-control-allow-origin']).to.equal('*')
      expect(headers['cross-origin-resource-policy']).to.equal('cross-origin')
    })

    it('should redirect colorscheme PNG badges as configured', async function () {
      const { statusCode, headers } = await got(
        `${baseUrl}:fruit-apple-green.png`,
        {
          followRedirect: false,
        },
      )
      expect(statusCode).to.equal(301)
      expect(headers.location).to.equal(
        'http://raster.example.test/:fruit-apple-green.png',
      )
    })

    it('should redirect modern PNG badges as configured', async function () {
      const { statusCode, headers } = await got(
        `${baseUrl}badge/foo-bar-blue.png`,
        {
          followRedirect: false,
        },
      )
      expect(statusCode).to.equal(301)
      expect(headers.location).to.equal(
        'http://raster.example.test/badge/foo-bar-blue.png',
      )
    })

    it('should not redirect for PNG requests in /img', async function () {
      const { statusCode } = await got(`${baseUrl}img/frontend-image.png`)
      expect(statusCode).to.equal(200)
    })

    it('should produce SVG badges with expected headers', async function () {
      const { statusCode, headers } = await got(
        `${baseUrl}:fruit-apple-green.svg`,
      )
      expect(statusCode).to.equal(200)
      expect(headers['content-type']).to.equal('image/svg+xml;charset=utf-8')
      expect(headers['content-length']).to.equal('1275')
    })

    it('correctly calculates the content-length header for multi-byte unicode characters', async function () {
      const { headers } = await got(`${baseUrl}:fruit-apple🍏-green.json`)
      expect(headers['content-length']).to.equal('100')
    })

    it('should produce JSON badges with expected headers', async function () {
      const { statusCode, body, headers } = await got(
        `${baseUrl}:fruit-apple-green.json`,
      )
      expect(statusCode).to.equal(200)
      expect(headers['content-type']).to.equal('application/json')
      expect(headers['access-control-allow-origin']).to.equal('*')
      expect(headers['cross-origin-resource-policy']).to.equal('cross-origin')
      expect(headers['content-length']).to.equal('92')
      expect(() => JSON.parse(body)).not.to.throw()
    })

    describe('Content Security Policy', function () {
      it('should disable javascript when serving SVG content (no extension)', async function () {
        const { headers } = await got(`${baseUrl}:fruit-apple-green`)
        expect(headers['content-security-policy']).to.equal(
          "script-src 'none';",
        )
      })

      it('should disable javascript when serving SVG content (with extension)', async function () {
        const { headers } = await got(`${baseUrl}:fruit-apple-green.svg`)
        expect(headers['content-security-policy']).to.equal(
          "script-src 'none';",
        )
      })

      it('should not send content security headers when serving JSON content', async function () {
        const { headers } = await got(`${baseUrl}:fruit-apple-green.json`)
        expect(headers).not.to.have.property('content-security-policy')
      })
    })

    it('should preserve label case', async function () {
      const { statusCode, body } = await got(`${baseUrl}:fRuiT-apple-green.svg`)
      expect(statusCode).to.equal(200)
      expect(body).to.satisfy(isSvg).and.to.include('fRuiT')
    })

    // https://github.com/badges/shields/pull/1319
    it('should not crash with a numeric logo', async function () {
      const { statusCode, body } = await got(
        `${baseUrl}:fruit-apple-green.svg?logo=1`,
      )
      expect(statusCode).to.equal(200)
      expect(body)
        .to.satisfy(isSvg)
        .and.to.include('fruit')
        .and.to.include('apple')
    })

    it('should not crash with a numeric link', async function () {
      const { statusCode, body } = await got(
        `${baseUrl}:fruit-apple-green.svg?link=1`,
      )
      expect(statusCode).to.equal(200)
      expect(body)
        .to.satisfy(isSvg)
        .and.to.include('fruit')
        .and.to.include('apple')
    })

    it('should not crash with a boolean link', async function () {
      const { statusCode, body } = await got(
        `${baseUrl}:fruit-apple-green.svg?link=true`,
      )
      expect(statusCode).to.equal(200)
      expect(body)
        .to.satisfy(isSvg)
        .and.to.include('fruit')
        .and.to.include('apple')
    })

    it('should return the 404 badge for unknown badges', async function () {
      const { statusCode, body } = await got(
        `${baseUrl}this/is/not/a/badge.svg`,
        {
          throwHttpErrors: false,
        },
      )
      expect(statusCode).to.equal(200)
      expect(body)
        .to.satisfy(isSvg)
        .and.to.include('404')
        .and.to.include('badge not found')
    })

    it('should return the 404 badge page for random links', async function () {
      const { statusCode, body } = await got(
        `${baseUrl}this/is/most/definitely/not/a/badge.js`,
        {
          throwHttpErrors: false,
        },
      )
      expect(statusCode).to.equal(200)
      expect(body)
        .to.satisfy(isSvg)
        .and.to.include('404')
        .and.to.include('badge not found')
    })

    it('should redirect the root as configured', async function () {
      const { statusCode, headers } = await got(baseUrl, {
        followRedirect: false,
      })

      expect(statusCode).to.equal(302)
      // This value is set in `config/test.yml`
      expect(headers.location).to.equal('http://frontend.example.test')
    })

    it('should return the 404 page with empty response for favicon.icon', async function () {
      const { statusCode, body, headers } = await got(`${baseUrl}favicon.ico`, {
        throwHttpErrors: false,
      })
      expect(statusCode).to.equal(404)
      expect(body).to.equal('')
      expect(headers['cache-control']).to.equal(
        'public, max-age=31536000, s-maxage=31536000, immutable',
      )
    })

    it('should return the 410 badge for obsolete formats', async function () {
      const { statusCode, body } = await got(
        `${baseUrl}badge/foo-bar-blue.jpg`,
        {
          throwHttpErrors: false,
        },
      )
      expect(statusCode).to.equal(200)
      expect(body)
        .to.satisfy(isSvg)
        .and.to.include('410')
        .and.to.include('jpg no longer available')
    })
  })

  context('`requireCloudflare` is enabled', function () {
    let server
    afterEach(async function () {
      if (server) {
        server.stop()
      }
    })

    it('should reject requests from localhost with an empty 200 response', async function () {
      this.timeout(10000)
      server = await createTestServer({ public: { requireCloudflare: true } })
      await server.start()

      const { statusCode, body } = await got(
        `${server.baseUrl}badge/foo-bar-blue.svg`,
      )

      expect(statusCode).to.be.equal(200)
      expect(body).to.equal('')
    })
  })

  describe('`requestTimeoutSeconds` setting', function () {
    let server

    beforeEach(async function () {
      this.timeout(10000)

      // configure server to time out requests that take >2 seconds
      server = await createTestServer({ public: { requestTimeoutSeconds: 2 } })
      await server.start()

      // /fast returns a 200 OK after a 1 second delay
      server.camp.route(/^\/fast$/, (data, match, end, ask) => {
        setTimeout(() => {
          ask.res.statusCode = 200
          ask.res.end()
        }, 1000)
      })

      // /slow returns a 200 OK after a 3 second delay
      server.camp.route(/^\/slow$/, (data, match, end, ask) => {
        setTimeout(() => {
          ask.res.statusCode = 200
          ask.res.end()
        }, 3000)
      })
    })

    afterEach(async function () {
      if (server) {
        server.stop()
      }
      server = undefined
    })

    it('should time out slow requests', async function () {
      this.timeout(10000)
      const { statusCode, body } = await got(`${server.baseUrl}slow`, {
        throwHttpErrors: false,
      })
      expect(statusCode).to.be.equal(408)
      expect(body).to.equal('Request Timeout')
    })

    it('should not time out fast requests', async function () {
      this.timeout(10000)
      const { statusCode, body } = await got(`${server.baseUrl}fast`)
      expect(statusCode).to.be.equal(200)
      expect(body).to.equal('')
    })
  })

  describe('configuration', function () {
    let server
    afterEach(async function () {
      if (server) {
        server.stop()
      }
    })

    it('should allow to enable prometheus metrics', async function () {
      // Fixes https://github.com/badges/shields/issues/2611
      this.timeout(10000)
      server = await createTestServer({
        public: {
          metrics: { prometheus: { enabled: true, endpointEnabled: true } },
        },
      })
      await server.start()

      const { statusCode } = await got(`${server.baseUrl}metrics`)

      expect(statusCode).to.be.equal(200)
    })

    it('should allow to disable prometheus metrics', async function () {
      // Fixes https://github.com/badges/shields/issues/2611
      this.timeout(10000)
      server = await createTestServer({
        public: {
          metrics: { prometheus: { enabled: true, endpointEnabled: false } },
        },
      })
      await server.start()

      const { statusCode } = await got(`${server.baseUrl}metrics`, {
        throwHttpErrors: false,
      })

      expect(statusCode).to.be.equal(404)
    })
  })

  describe('`dynamicAndEndpointBadgesEnabled` setting', function () {
    let server
    const expectJsonBadge = (body, expected) =>
      expect(JSON.parse(body)).to.include(expected)
    afterEach(async function () {
      if (server) {
        await server.stop()
      }
      nock.cleanAll()
    })
    it('should only disable Dynamic and Endpoint badge routes', async function () {
      const upstream = nock('https://example.test')
        .persist()
        .get(/.*/)
        .reply(200)

      server = await createTestServer({
        public: { dynamicAndEndpointBadgesEnabled: false },
      })
      await server.start()
      const openEndedPaths = [
        ...['json', 'regex', 'toml', 'xml', 'yaml'].map(
          format =>
            `badge/dynamic/${format}.json?url=https%3A%2F%2Fexample.test%2Fdynamic&query=%24.secret`,
        ),
        'endpoint.json?url=https%3A%2F%2Fexample.test%2Fendpoint',
      ]
      const reroutedEndpointPaths = [
        'badge/endpoint.json?url=https%3A%2F%2Fexample.test%2Fendpoint',
      ]
      const openEndedResponses = await Promise.all(
        openEndedPaths.map(path => got(`${server.baseUrl}${path}`)),
      )
      const reroutedEndpointResponses = await Promise.all(
        reroutedEndpointPaths.map(path => got(`${server.baseUrl}${path}`)),
      )

      openEndedResponses.forEach(({ body }) =>
        expectJsonBadge(body, {
          label: '404',
          message: 'badge not found',
        }),
      )
      reroutedEndpointResponses.forEach(({ body }) =>
        expectJsonBadge(body, {
          label: 'static',
          message: 'invalid badge content',
        }),
      )
      expect(upstream.isDone()).to.equal(false)

      const { body } = await got(`${server.baseUrl}badge/foo-bar-blue.json`)
      expectJsonBadge(body, { label: 'foo', message: 'bar' })
    })

    it('should keep Dynamic and Endpoint badge routes enabled by default', async function () {
      nock('https://example.test')
        .get('/dynamic')
        .reply(200, { secret: 'internal-data' })
        .get('/endpoint')
        .reply(200, {
          schemaVersion: 1,
          label: 'private',
          message: 'internal-data',
        })

      server = await createTestServer()
      await server.start()

      const [dynamicResponse, endpointResponse, retiredEndpointResponse] =
        await Promise.all([
          got(
            `${server.baseUrl}badge/dynamic/json.json?url=https%3A%2F%2Fexample.test%2Fdynamic&query=%24.secret`,
          ),
          got(
            `${server.baseUrl}endpoint.json?url=https%3A%2F%2Fexample.test%2Fendpoint`,
          ),
          got(`${server.baseUrl}badge/endpoint.json`),
        ])

      expect(
        [dynamicResponse, endpointResponse, retiredEndpointResponse].map(
          ({ body }) => JSON.parse(body).message,
        ),
      ).to.deep.equal([
        'internal-data',
        'internal-data',
        'https://github.com/badges/shields/pull/11583',
      ])

      const remainingDynamicResponses = await Promise.all(
        ['regex', 'toml', 'xml', 'yaml'].map(format =>
          got(`${server.baseUrl}badge/dynamic/${format}.json`),
        ),
      )
      remainingDynamicResponses.forEach(({ body }) => {
        expect(JSON.parse(body).message).not.to.equal('badge not found')
      })
    })
  })

  describe('configuration validation', function () {
    it('should reject invalid dynamicAndEndpointBadgesEnabled values', function () {
      const customConfig = config.util.toObject()
      customConfig.public.dynamicAndEndpointBadgesEnabled = 'not-a-boolean'

      expect(() => new Server(customConfig)).to.throw(
        '"dynamicAndEndpointBadgesEnabled" must be a boolean',
      )
    })

    it('should parse dynamicAndEndpointBadgesEnabled environment values as booleans', function () {
      this.timeout(5000)
      const script = `
        import config from 'config'
        import Server from './core/server/server.js'
        const server = new Server(config.util.toObject())
        const value = server.config.public.dynamicAndEndpointBadgesEnabled
        console.log(\`validated:\${typeof value}:\${value}\`)
      `
      const readEnvironmentValue = value =>
        execFileSync(
          process.execPath,
          ['--input-type=module', '--eval', script],
          {
            encoding: 'utf8',
            env: {
              ...process.env,
              NODE_CONFIG_ENV: 'test',
              DYNAMIC_AND_ENDPOINT_BADGES_ENABLED: value,
            },
          },
        )
          .trim()
          .split('\n')
          .at(-1)

      expect(['true', 'false'].map(readEnvironmentValue)).to.deep.equal([
        'validated:boolean:true',
        'validated:boolean:false',
      ])
    })

    it('should not require an ecosyste.ms contact email', function () {
      const customConfig = config.util.toObject()
      delete customConfig.private.ecosystems_contact_email

      expect(() => new Server(customConfig)).to.not.throw()
    })

    it('should read the ecosyste.ms contact email from the environment', function () {
      this.timeout(5000)
      const email = 'operator@example.com'
      const script = `
        import config from 'config'
        import Server from './core/server/server.js'
        const server = new Server(config.util.toObject())
        console.log(server.config.private.ecosystems_contact_email)
      `
      const result = execFileSync(
        process.execPath,
        ['--input-type=module', '--eval', script],
        {
          encoding: 'utf8',
          env: {
            ...process.env,
            NODE_CONFIG_ENV: 'test',
            ECOSYSTEMS_CONTACT_EMAIL: email,
          },
        },
      )

      expect(result.trim().split('\n').at(-1)).to.equal(email)
    })

    it('should reject an invalid ecosyste.ms contact email', function () {
      const customConfig = config.util.toObject()
      customConfig.private.ecosystems_contact_email = 'not-an-email'

      expect(() => new Server(customConfig)).to.throw(
        'Private configuration is invalid. Check these paths: ecosystems_contact_email',
      )
    })

    describe('influx', function () {
      let customConfig
      beforeEach(function () {
        customConfig = config.util.toObject()
        customConfig.public.metrics.influx = {
          enabled: true,
          url: 'http://localhost:8081/telegraf',
          timeoutMilliseconds: 1000,
          intervalSeconds: 2,
          instanceIdFrom: 'random',
          instanceIdEnvVarName: 'INSTANCE_ID',
          hostnameAliases: { 'metrics-hostname': 'metrics-hostname-alias' },
          envLabel: 'test-env',
        }
        customConfig.private = {
          influx_username: 'telegraf',
          influx_password: 'telegrafpass',
        }
      })

      it('should not require influx configuration', function () {
        delete customConfig.public.metrics.influx
        expect(() => new Server(config.util.toObject())).to.not.throw()
      })

      it('should require url when influx configuration is enabled', function () {
        delete customConfig.public.metrics.influx.url
        expect(() => new Server(customConfig)).to.throw(
          '"metrics.influx.url" is required',
        )
      })

      it('should not require url when influx configuration is disabled', function () {
        customConfig.public.metrics.influx.enabled = false
        delete customConfig.public.metrics.influx.url
        expect(() => new Server(customConfig)).to.not.throw()
      })

      it('should require timeoutMilliseconds when influx configuration is enabled', function () {
        delete customConfig.public.metrics.influx.timeoutMilliseconds
        expect(() => new Server(customConfig)).to.throw(
          '"metrics.influx.timeoutMilliseconds" is required',
        )
      })

      it('should require intervalSeconds when influx configuration is enabled', function () {
        delete customConfig.public.metrics.influx.intervalSeconds
        expect(() => new Server(customConfig)).to.throw(
          '"metrics.influx.intervalSeconds" is required',
        )
      })

      it('should require instanceIdFrom when influx configuration is enabled', function () {
        delete customConfig.public.metrics.influx.instanceIdFrom
        expect(() => new Server(customConfig)).to.throw(
          '"metrics.influx.instanceIdFrom" is required',
        )
      })

      it('should require instanceIdEnvVarName when instanceIdFrom is env-var', function () {
        customConfig.public.metrics.influx.instanceIdFrom = 'env-var'
        delete customConfig.public.metrics.influx.instanceIdEnvVarName
        expect(() => new Server(customConfig)).to.throw(
          '"metrics.influx.instanceIdEnvVarName" is required',
        )
      })

      it('should allow instanceIdFrom = hostname', function () {
        customConfig.public.metrics.influx.instanceIdFrom = 'hostname'
        expect(() => new Server(customConfig)).to.not.throw()
      })

      it('should allow instanceIdFrom = env-var', function () {
        customConfig.public.metrics.influx.instanceIdFrom = 'env-var'
        expect(() => new Server(customConfig)).to.not.throw()
      })

      it('should allow instanceIdFrom = random', function () {
        customConfig.public.metrics.influx.instanceIdFrom = 'random'
        expect(() => new Server(customConfig)).to.not.throw()
      })

      it('should require envLabel when influx configuration is enabled', function () {
        delete customConfig.public.metrics.influx.envLabel
        expect(() => new Server(customConfig)).to.throw(
          '"metrics.influx.envLabel" is required',
        )
      })

      it('should not require hostnameAliases', function () {
        delete customConfig.public.metrics.influx.hostnameAliases
        expect(() => new Server(customConfig)).to.not.throw()
      })

      it('should allow empty hostnameAliases', function () {
        customConfig.public.metrics.influx.hostnameAliases = {}
        expect(() => new Server(customConfig)).to.not.throw()
      })

      it('should require username when influx configuration is enabled', function () {
        delete customConfig.private.influx_username
        expect(() => new Server(customConfig)).to.throw(
          'Private configuration is invalid. Check these paths: influx_username',
        )
      })

      it('should require password when influx configuration is enabled', function () {
        delete customConfig.private.influx_password
        expect(() => new Server(customConfig)).to.throw(
          'Private configuration is invalid. Check these paths: influx_password',
        )
      })

      it('should allow other private keys', function () {
        customConfig.private.gh_token = 'my-token'
        expect(() => new Server(customConfig)).to.not.throw()
      })
    })
  })

  describe('running with metrics enabled', function () {
    let server, baseUrl, scope, clock
    const metricsPushIntervalSeconds = 1
    before('Start the server', async function () {
      // Fixes https://github.com/badges/shields/issues/2611
      this.timeout(10000)
      process.env.INSTANCE_ID = 'test-instance'
      server = await createTestServer({
        public: {
          metrics: {
            prometheus: { enabled: true },
            influx: {
              enabled: true,
              url: 'http://localhost:1112/metrics',
              instanceIdFrom: 'env-var',
              instanceIdEnvVarName: 'INSTANCE_ID',
              envLabel: 'localhost-env',
              intervalSeconds: metricsPushIntervalSeconds,
            },
          },
        },
        private: {
          influx_username: 'influx-username',
          influx_password: 'influx-password',
        },
      })
      clock = sinon.useFakeTimers({ toFake: ['setInterval'] })
      baseUrl = server.baseUrl
      await server.start()
    })
    after('Shut down the server', async function () {
      if (server) {
        await server.stop()
      }
      server = undefined
      nock.cleanAll()
      delete process.env.INSTANCE_ID
      clock.restore()
    })

    it('should push custom metrics', async function () {
      const { promise: sentReq, resolve: markSentReq } = Promise.withResolvers()
      scope = nock('http://localhost:1112', {
        reqheaders: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      })
        .post(
          '/metrics',
          /prometheus,application=shields,category=static,env=localhost-env,family=static-badge,instance=test-instance,service=static_badge service_requests_total=1\n/,
        )
        .basicAuth({ user: 'influx-username', pass: 'influx-password' })
        .reply(200, () => {
          markSentReq()
          return ''
        })

      await got(`${baseUrl}badge/fruit-apple-green.svg`)
      await clock.tickAsync(1000 * metricsPushIntervalSeconds)
      await sentReq

      expect(scope.isDone()).to.be.equal(
        true,
        `pending mocks: ${scope.pendingMocks()}`,
      )
    })
  })
})

describe('Route sorting logic', function () {
  it('should sort routes with more static parts first', function () {
    const routes = [
      { name: 'static', route: { base: '', pattern: '/badge/:content' } },
      { name: 'dynamic', route: { base: '/badge/dynamic/xml', pattern: '' } },
    ]
    const sorted = routes.sort(sortServicesByRoute)
    expect(sorted[0].name).to.equal('dynamic')
    expect(sorted[1].name).to.equal('static')
  })

  it('should sort lexicographically when static part count is equal', function () {
    const routes = [
      { name: 'zebra', route: { base: '/api', pattern: 'zebra/:id' } },
      { name: 'apple', route: { base: '/api', pattern: 'apple/:id' } },
    ]
    const sorted = routes.sort(sortServicesByRoute)
    expect(sorted[0].name).to.equal('apple')
    expect(sorted[1].name).to.equal('zebra')
  })

  it('should handle routes with empty base and pattern', function () {
    const routes = [
      { name: 'empty', route: { base: '', pattern: '' } },
      { name: 'full', route: { base: '/api', pattern: 'full/path' } },
    ]
    const sorted = routes.sort(sortServicesByRoute)
    expect(sorted[0].name).to.equal('full')
    expect(sorted[1].name).to.equal('empty')
  })

  it('should prioritize more static parts over lexicographic order', function () {
    const routes = [
      { name: 'apple', route: { base: '/a', pattern: 'a/:id' } },
      { name: 'zebra', route: { base: '/z', pattern: 'z/z/z' } },
    ]
    const sorted = routes.sort(sortServicesByRoute)
    expect(sorted[0].name).to.equal('zebra')
    expect(sorted[1].name).to.equal('apple')
  })

  it('should handle complex route patterns with colons', function () {
    const routes = [
      {
        name: 'multi-param',
        route: { base: '/fun', pattern: ':user/:repo/status' },
      },
      { name: 'single-param', route: { base: '/fun', pattern: ':param' } },
      {
        name: 'no-param',
        route: { base: '/fun', pattern: 'static/full/path' },
      },
    ]
    const sorted = routes.sort(sortServicesByRoute)
    expect(sorted[0].name).to.equal('no-param')
    expect(sorted[1].name).to.equal('multi-param')
    expect(sorted[2].name).to.equal('single-param')
  })
})
