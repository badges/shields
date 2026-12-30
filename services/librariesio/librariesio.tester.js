import { ServiceTester } from '../tester.js'

export const t = new ServiceTester({
  id: 'librariesio',
  title: 'Libraries.io (retired)',
  pathPrefix: '/librariesio',
})

const retiredBadge = { label: 'libraries.io', message: 'retired badge' }

t.create('latest release dependencies')
  .get('/release/nuget/Newtonsoft.Json.json')
  .expectBadge(retiredBadge)

t.create('specific release dependencies')
  .get('/release/npm/@babel/core/7.0.0.json')
  .expectBadge(retiredBadge)

t.create('repository dependencies')
  .get('/github/pyvesb/notepad4e.json')
  .expectBadge(retiredBadge)

t.create('dependent packages')
  .get('/dependents/npm/got.json')
  .expectBadge(retiredBadge)

t.create('dependent repositories')
  .get('/dependent-repos/go/github.com/ipfs/kubo.json')
  .expectBadge(retiredBadge)

t.create('SourceRank')
  .get('/sourcerank/npm/@babel/core.json')
  .expectBadge(retiredBadge)
