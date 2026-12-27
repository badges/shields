import { expect } from 'chai'
import nock from 'nock'
import { cleanUpNockAfterEach, defaultContext } from '../test-helpers.js'
import { GalaxyToolshedVersion } from './galaxytoolshed-version.service.js'

describe('BaseGalaxyToolshedService', function () {
  cleanUpNockAfterEach()

  it('uses the newest installable revision, which is the last one in the list', async function () {
    const scope = nock('https://toolshed.g2.bx.psu.edu/api/repositories')
      .get('/get_ordered_installable_revisions')
      .query({ name: 'sra_tools', owner: 'iuc' })
      .reply(200, ['oldest', 'middle', 'newest'])
      .get('/get_repository_revision_install_info')
      .query({ name: 'sra_tools', owner: 'iuc', changeset_revision: 'newest' })
      .reply(200, [
        { create_time: '2026-01-02T03:04:05', times_downloaded: 42 },
        { changeset_revision: 'newest', valid_tools: [] },
        {},
      ])

    expect(
      await GalaxyToolshedVersion.invoke(
        defaultContext,
        {},
        { repository: 'sra_tools', owner: 'iuc' },
      ),
    ).to.deep.include({ message: 'newest' })

    scope.done()
  })
})
