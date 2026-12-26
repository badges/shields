import { expect } from 'chai'
import nock from 'nock'
import sinon from 'sinon'
import got from '../../core/got-test-client.js'
import { createTestServer } from '../../core/server/in-process-server-test-helpers.js'
import ShieldsTraffic from './shields-traffic.service.js'

const credentials = {
  cloudflare_account_id: 'test-account',
  cloudflare_zone_id: 'test-zone',
  cloudflare_api_token: 'test-token',
}

function response(traffic, visitors) {
  return {
    data: { viewer: { accounts: [{ traffic }], zones: [{ visitors }] } },
    errors: [],
  }
}

describe('Shields traffic badges', function () {
  it('serves all three metrics and formats from one authenticated query', async function () {
    this.timeout(10000)
    const server = await createTestServer({
      public: { bind: { port: 0 } },
      private: credentials,
    })
    nock.disableNetConnect()
    nock.enableNetConnect('localhost')
    const cloudflare = nock('https://api.cloudflare.com')
      .matchHeader('authorization', 'Bearer test-token')
      .matchHeader('content-type', 'application/json')
      .post(
        '/client/v4/graphql',
        ({ query, variables }) =>
          variables.accountTag === 'test-account' &&
          variables.zoneTag === 'test-zone' &&
          query.includes('clientRequestHTTPHost: "img.shields.io"') &&
          query.includes('requestSource: "eyeball"') &&
          query.includes('httpRequestsAdaptiveGroups') &&
          query.includes('httpRequests1dGroups'),
      )
      .reply(
        200,
        response(
          [
            {
              count: '2430000000',
              sum: { edgeResponseBytes: 4_870_000_000_000 },
            },
          ],
          [{ uniq: { uniques: 12_400_000 } }],
        ),
      )
    try {
      await server.start()
      const base = `${server.baseUrl}shields/traffic`
      const [requests, bytes, visitors] = await Promise.all([
        got(`${base}/requests.json`).json(),
        got(`${base}/data-served.svg`).text(),
        got(`${base}/unique-visitors`).text(),
      ])
      expect(requests).to.include({
        label: 'requests',
        message: '2.43B / 30d',
        color: 'blue',
      })
      expect(bytes).to.include('data served: 4.9 TB / 30d')
      expect(visitors).to.include('shields.io unique IPs: 12.4M / 30d')
      expect(
        await got(`${base}/requests.json?label=hits&color=green`).json(),
      ).to.include({ label: 'hits', color: 'green', message: '2.43B / 30d' })
      cloudflare.done()
    } finally {
      nock.cleanAll()
      nock.enableNetConnect()
      await server.stop()
    }
  })

  async function invoke(payload, statusCode = 200, secrets = credentials) {
    const requestFetcher = sinon.stub().resolves({
      res: { statusCode },
      buffer: Buffer.from(JSON.stringify(payload)),
    })
    const badge = await ShieldsTraffic.invoke(
      { requestFetcher },
      { private: secrets },
      { metric: 'requests' },
    )
    return { badge, requestFetcher }
  }

  it('does not make a request with missing or partial credentials', async function () {
    for (const secrets of [{}, { cloudflare_api_token: 'test-token' }]) {
      const { badge, requestFetcher } = await invoke({}, 200, secrets)
      expect(requestFetcher.called).to.be.false
      expect(badge.isError).to.be.true
    }
  })

  it('treats empty groups as zero traffic', async function () {
    const { badge } = await invoke(response([], []))
    expect(badge.message).to.equal('0 / 30d')
  })

  it('never reports invalid data, GraphQL errors or failed authentication as zero', async function () {
    for (const [payload, status] of [
      [{}, 200],
      [response([{ count: -1, sum: { edgeResponseBytes: 1 } }], []), 200],
      [{ ...response([], []), errors: [{ message: 'private details' }] }, 200],
      [{}, 403],
    ]) {
      const { badge } = await invoke(payload, status)
      expect(badge).to.include({
        message: 'unavailable',
        isError: true,
        cacheSeconds: 0,
      })
    }
  })
})
