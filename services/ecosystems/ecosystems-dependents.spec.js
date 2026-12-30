import { expect } from 'chai'
import nock from 'nock'
import { cleanUpNockAfterEach, defaultContext } from '../test-helpers.js'
import services from './ecosystems-dependents.service.js'

const [EcosystemsDependents, EcosystemsDependentRepos] = services
const params = { registry: 'npmjs.org', packageName: '@babel/core' }
const path = '/api/v1/registries/npmjs.org/packages/%40babel%2Fcore'
const response = { dependent_packages_count: 0, dependent_repos_count: 1500 }

describe('ecosyste.ms dependents', function () {
  cleanUpNockAfterEach()

  it('requests a scoped package with the configured contact and displays zero dependents', async function () {
    const email = 'operator@example.com'
    const scope = nock('https://packages.ecosyste.ms')
      .matchHeader('User-Agent', agent => agent.endsWith(`(mailto:${email})`))
      .matchHeader('Accept', 'application/json')
      .get(path)
      .reply(200, response)

    expect(
      await EcosystemsDependents.invoke(
        defaultContext,
        { private: { ecosystems_contact_email: email } },
        params,
      ),
    ).to.include({ message: '0', color: 'orange' })
    scope.done()
  })

  it('uses the repository count for dependent repos', async function () {
    const scope = nock('https://packages.ecosyste.ms')
      .get(path)
      .reply(200, response)

    expect(
      await EcosystemsDependentRepos.invoke(defaultContext, {}, params),
    ).to.include({ message: '1.5k', color: 'brightgreen' })
    scope.done()
  })

  it('rejects a missing package count', async function () {
    const scope = nock('https://packages.ecosyste.ms')
      .get(path)
      .reply(200, { dependent_repos_count: 42 })

    expect(
      await EcosystemsDependents.invoke(defaultContext, {}, params),
    ).to.include({ isError: true, message: 'invalid response data' })
    scope.done()
  })
})
