import { expect } from 'chai'
import nock from 'nock'
import { cleanUpNockAfterEach, defaultContext } from '../test-helpers.js'
import GitLabRelease from './gitlab-release.service.js'

describe('GitLabRelease', function () {
  describe('pagination', function () {
    async function invoke(totalPages, { sort = 'semver', empty = false } = {}) {
      const requests = []
      async function requestFetcher(url, { searchParams }) {
        requests.push(searchParams)
        const version = `v${searchParams.page}.0.0`
        const data = empty ? [] : [{ name: version, tag_name: version }]
        return {
          res: { statusCode: 200, headers: { 'x-total-pages': totalPages } },
          buffer: Buffer.from(JSON.stringify(data)),
        }
      }

      const badge = await GitLabRelease.invoke(
        { requestFetcher },
        {
          public: { services: { gitlab: { authorizedOrigins: [] } } },
          private: {},
        },
        { project: 'foo/bar' },
        { gitlab_url: 'https://gitlab.example.com', sort },
      )
      return { badge, requests }
    }

    it('renders the highest version from the first 10 pages when more are available', async function () {
      const { badge, requests } = await invoke('11')
      expect(requests).to.have.lengthOf(10)
      expect(badge.message).to.equal('v10.0.0')
    })

    for (const pages of [undefined, '0', '-1', '1.5', '2x', '1e1']) {
      it(`stops after the first page for X-Total-Pages: ${pages}`, async function () {
        const { badge, requests } = await invoke(pages)
        expect(requests).to.have.lengthOf(1)
        expect(badge).to.include({
          isError: true,
          message: 'invalid page count',
        })
      })
    }

    it('accepts a single page when sorting by semver', async function () {
      const { badge, requests } = await invoke('1')
      expect(requests).to.have.lengthOf(1)
      expect(badge.message).to.equal('v1.0.0')
    })

    it('includes the last page at the limit when sorting by semver', async function () {
      const { badge, requests } = await invoke('10')
      expect(requests).to.deep.equal(
        Array.from({ length: 10 }, (_, i) => ({
          page: i + 1,
          per_page: 100,
          order_by: 'created_at',
        })),
      )
      expect(badge.message).to.equal('v10.0.0')
    })

    it('ignores the page count when sorting by date', async function () {
      const { badge, requests } = await invoke('11', { sort: 'date' })
      expect(requests).to.have.lengthOf(1)
      expect(badge.message).to.equal('v1.0.0')
    })

    it('handles an empty project with zero pages', async function () {
      const { badge, requests } = await invoke('0', { empty: true })
      expect(requests).to.have.lengthOf(1)
      expect(badge.message).to.equal('no releases found')
    })
  })

  describe('auth', function () {
    cleanUpNockAfterEach()

    const fakeToken = 'abc123'
    const config = {
      public: {
        services: {
          gitlab: {
            authorizedOrigins: ['https://gitlab.com'],
          },
        },
      },
      private: {
        gitlab_token: fakeToken,
      },
    }

    it('sends the auth information as configured', async function () {
      const scope = nock('https://gitlab.com/')
        .get('/api/v4/projects/foo%2Fbar/releases')
        .query({ page: 1, per_page: 1, order_by: 'created_at' })
        // This ensures that the expected credentials are actually being sent with the HTTP request.
        // Without this the request wouldn't match and the test would fail.
        .matchHeader('Authorization', `Bearer ${fakeToken}`)
        .reply(200, [{ name: '1.9', tag_name: '1.9' }])

      expect(
        await GitLabRelease.invoke(
          defaultContext,
          config,
          { project: 'foo/bar' },
          {},
        ),
      ).to.deep.equal({
        label: undefined,
        message: 'v1.9',
        color: 'blue',
      })

      scope.done()
    })
  })
})
