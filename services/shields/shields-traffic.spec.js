import { expect } from 'chai'
import nock from 'nock'
import sinon from 'sinon'
import got from '../../core/got-test-client.js'
import { createTestServer } from '../../core/server/in-process-server-test-helpers.js'
import ShieldsTraffic from './shields-traffic.service.js'
import { exampleTraffic } from './traffic.js'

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
              count: String(exampleTraffic.requests),
              sum: { edgeResponseBytes: exampleTraffic.dataServed },
            },
          ],
          [{ uniq: { uniques: exampleTraffic.uniqueVisitors } }],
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
        message: '2.43 billion/month',
        color: 'blue',
      })
      expect(bytes).to.include('data served: 4.87 TB/month')
      expect(visitors).to.include('shields.io unique IPs: 12.4 million/month')
      expect(
        await got(`${base}/requests.json?label=hits&color=green`).json(),
      ).to.include({
        label: 'hits',
        color: 'green',
        message: '2.43 billion/month',
      })
      cloudflare.done()
    } finally {
      nock.cleanAll()
      nock.enableNetConnect()
      await server.stop()
    }
  })

  async function invoke(
    payload,
    statusCode = 200,
    { secrets = credentials, metric = 'requests' } = {},
  ) {
    const requestFetcher = sinon.stub().resolves({
      res: { statusCode },
      buffer: Buffer.from(JSON.stringify(payload)),
    })
    const badge = await ShieldsTraffic.invoke(
      { requestFetcher },
      { private: secrets },
      { metric },
    )
    return { badge, requestFetcher }
  }

  it('renders all three example metrics in the usual format without a token or a network request', async function () {
    for (const [metric, label, message] of [
      ['requests', 'requests', '2.43 billion/month'],
      ['data-served', 'data served', '4.87 TB/month'],
      ['unique-visitors', 'shields.io unique IPs', '12.4 million/month'],
    ]) {
      const { badge, requestFetcher } = await invoke({}, 200, {
        secrets: {},
        metric,
      })
      expect(requestFetcher.called).to.be.false
      expect(badge).to.include({ label, message, cacheSeconds: 0 })
    }
  })

  it('reports a missing account or zone ID when a token is configured', async function () {
    for (const key of ['cloudflare_account_id', 'cloudflare_zone_id']) {
      const { badge, requestFetcher } = await invoke({}, 200, {
        secrets: { ...credentials, [key]: undefined },
      })
      expect(requestFetcher.called).to.be.false
      expect(badge).to.include({
        isError: true,
        message: 'credentials have not been configured',
      })
    }
  })

  it('treats empty groups as zero traffic', async function () {
    const { badge } = await invoke(response([], []))
    expect(badge.message).to.equal('0/month')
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
