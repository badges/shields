import { expect } from 'chai'
import nock from 'nock'
import { cleanUpNockAfterEach, defaultContext } from '../test-helpers.js'
import GreasyForkVersion from './greasyfork-version.service.js'

describe('GreasyForkVersion upstream lookup', function () {
  cleanUpNockAfterEach()

  const path = '/scripts/123.json'
  const accept = 'application/json'
  const params = { scriptId: '123' }
  const response = {
    daily_installs: 1,
    total_installs: 10,
    good_ratings: 2,
    ok_ratings: 0,
    bad_ratings: 0,
    version: '1.2.3',
    license: 'MIT',
  }

  it('requests JSON directly from the Greasy Fork API', async function () {
    nock.disableNetConnect()
    const primary = nock('https://api.greasyfork.org')
      .get(path)
      .matchHeader('accept', accept)
      .reply(200, response)

    expect(
      await GreasyForkVersion.invoke(defaultContext, {}, params),
    ).to.have.property('message', 'v1.2.3')
    primary.done()
  })

  it('tries Sleazy Fork after a Greasy Fork 404', async function () {
    nock.disableNetConnect()
    const primary = nock('https://api.greasyfork.org').get(path).reply(404)
    const fallback = nock('https://api.sleazyfork.org')
      .get(path)
      .matchHeader('accept', accept)
      .reply(200, response)

    expect(
      await GreasyForkVersion.invoke(defaultContext, {}, params),
    ).to.have.property('message', 'v1.2.3')
    primary.done()
    fallback.done()
  })

  it('renders not found when neither upstream has the script', async function () {
    nock.disableNetConnect()
    const primary = nock('https://api.greasyfork.org').get(path).reply(404)
    const fallback = nock('https://api.sleazyfork.org').get(path).reply(404)

    expect(
      await GreasyForkVersion.invoke(defaultContext, {}, params),
    ).to.have.property('message', 'not found')
    primary.done()
    fallback.done()
  })
})
