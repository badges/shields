import { expect } from 'chai'
import nock from 'nock'
import { cleanUpNockAfterEach, defaultContext } from '../test-helpers.js'
import { InvalidResponse } from '../index.js'
import BowerLicense from './bower-license.service.js'
import BowerVersion from './bower-version.service.js'

const packagesPath = '/api/v1/registries/bower.io/packages'
const packageName = 'bootstrap'
const response = {
  latest_release_number: '2.0.0-beta',
  normalized_licenses: ['MIT'],
}

describe('Bower services', function () {
  cleanUpNockAfterEach()

  it('uses the version supplied by the provider, even if it is a prerelease', function () {
    expect(BowerVersion.transform(response)).to.equal('2.0.0-beta')
  })

  it('throws a no releases error when the provider returns no release', function () {
    expect(() => BowerVersion.transform({ latest_release_number: null }))
      .to.throw(InvalidResponse)
      .with.property('prettyMessage', 'no releases')
  })

  it('sends the configured contact in the User-Agent and accepts the legacy query', async function () {
    const email = 'operator@example.com'
    const scope = nock('https://packages.ecosyste.ms')
      .matchHeader('User-Agent', agent => agent.endsWith(`(mailto:${email})`))
      .matchHeader('Accept', 'application/json')
      .get(`${packagesPath}/${packageName}`)
      .reply(200, response)

    expect(
      await BowerVersion.invoke(
        defaultContext,
        { private: { ecosystems_contact_email: email } },
        { packageName },
        { include_prereleases: '' },
      ),
    ).to.have.property('message', 'v2.0.0-beta')

    scope.done()
  })

  it('renders the license without a contact configured', async function () {
    const scope = nock('https://packages.ecosyste.ms')
      .matchHeader('User-Agent', agent => !agent.includes('mailto:'))
      .get(`${packagesPath}/${packageName}`)
      .reply(200, response)

    expect(
      await BowerLicense.invoke(defaultContext, {}, { packageName }),
    ).to.have.property('message', 'MIT')

    scope.done()
  })

  it('keeps the missing license message for an empty list', async function () {
    const scope = nock('https://packages.ecosyste.ms')
      .get(`${packagesPath}/${packageName}`)
      .reply(200, { ...response, normalized_licenses: [] })

    expect(
      await BowerLicense.invoke(defaultContext, {}, { packageName }),
    ).to.have.property('message', 'missing')

    scope.done()
  })

  it('keeps the package not found message', async function () {
    const packageName = 'not-a-package'
    const scope = nock('https://packages.ecosyste.ms')
      .get(`${packagesPath}/${packageName}`)
      .reply(404)

    expect(
      await BowerVersion.invoke(defaultContext, {}, { packageName }),
    ).to.have.property('message', 'package not found')

    scope.done()
  })
})
