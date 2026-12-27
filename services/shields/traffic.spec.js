import { expect, use } from 'chai'
import chaiAsPromised from 'chai-as-promised'
import sinon from 'sinon'
import { Inaccessible } from '../index.js'
import { formatBytes, formatCount, TrafficCache } from './traffic.js'

use(chaiAsPromised)

describe('Shields traffic formatting', function () {
  it('rounds thousands and truncates millions and billions to three significant digits', function () {
    for (const [value, expected] of [
      [0, '0'],
      [999, '999'],
      [1000, '1k'],
      [1500, '2k'],
      [1_000_000, '1 million'],
      [1_239_999, '1.23 million'],
      [12_399_999, '12.3 million'],
      [999_999_999, '999 million'],
      [1_000_000_000, '1 billion'],
      [1_500_000_000, '1.5 billion'],
      [9_999_999_999, '9.99 billion'],
    ]) {
      expect(formatCount(value)).to.equal(expected)
    }
  })

  it('uses decimal byte units and keeps up to two decimal places for TB', function () {
    for (const [bytes, expected] of [
      [0, '0 B'],
      [999, '999 B'],
      [1500, '2 KB'],
      [1_500_000, '2 MB'],
      [1_500_000_000, '2 GB'],
      [1_000_000_000_000, '1 TB'],
      [1_500_000_000_000, '1.5 TB'],
      [1_256_000_000_000, '1.26 TB'],
      [1_500_000_000_000_000, '2 PB'],
    ]) {
      expect(formatBytes(bytes)).to.equal(expected)
    }
  })
})

describe('Shields traffic cache', function () {
  let cache, clock, fetchTraffic

  beforeEach(function () {
    clock = sinon.useFakeTimers({
      now: Date.parse('2026-01-01T23:59:30Z'),
      toFake: ['Date'],
    })
    cache = new TrafficCache()
    fetchTraffic = sinon.stub().resolves({ requests: 42 })
  })

  afterEach(function () {
    clock.restore()
  })

  it('shares one request for the previous 30 complete UTC days', async function () {
    const results = await Promise.all([
      cache.get(fetchTraffic),
      cache.get(fetchTraffic),
    ])
    expect(
      fetchTraffic.calledOnceWithExactly({
        start: '2025-12-02T00:00:00Z',
        end: '2026-01-01T00:00:00Z',
        startDate: '2025-12-02',
        endDate: '2026-01-01',
      }),
    ).to.be.true
    expect(results[0]).to.deep.equal({
      data: { requests: 42 },
      cacheSeconds: 30,
    })
    expect(results[1]).to.deep.equal(results[0])
    clock.tick(1000)
    expect((await cache.get(fetchTraffic)).cacheSeconds).to.equal(29)
    expect(fetchTraffic.calledOnce).to.be.true
    clock.tick(29000)
    expect((await cache.get(fetchTraffic)).cacheSeconds).to.equal(86400)
    expect(fetchTraffic.secondCall.args[0].endDate).to.equal('2026-01-02')
  })

  it('serves yesterday’s data during a failure and retries after five minutes', async function () {
    await cache.get(fetchTraffic)
    clock.tick(30000)
    fetchTraffic.onSecondCall().rejects(new Inaccessible())
    expect(await cache.get(fetchTraffic)).to.deep.equal({
      data: { requests: 42 },
      cacheSeconds: 300,
    })
    clock.tick(299000)
    expect((await cache.get(fetchTraffic)).cacheSeconds).to.equal(1)
    expect(fetchTraffic.calledTwice).to.be.true
    clock.tick(1000)
    fetchTraffic.resolves({ requests: 43 })
    expect((await cache.get(fetchTraffic)).data.requests).to.equal(43)
  })

  it('expires stale data after one day and backs off even without usable data', async function () {
    await cache.get(fetchTraffic)
    clock.tick(30000 + 86400000)
    fetchTraffic.rejects(new Inaccessible())
    for (let i = 0; i < 2; i++) {
      await expect(cache.get(fetchTraffic)).to.be.rejectedWith(Inaccessible)
    }
    expect(fetchTraffic.calledTwice).to.be.true
  })
})
