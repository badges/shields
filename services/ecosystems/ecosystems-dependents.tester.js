import { isMetric } from '../test-validators.js'
import { ServiceTester } from '../tester.js'

export const t = new ServiceTester({
  id: 'EcosystemsDependents',
  title: 'ecosyste.ms dependents',
  pathPrefix: '/ecosystems',
})

t.create('dependent packages on npm')
  .timeout(10000)
  .get('/dependents/npmjs.org/got.json')
  .expectBadge({ label: 'dependents', message: isMetric })

t.create('dependent packages for a scoped npm package')
  .timeout(10000)
  .get('/dependents/npmjs.org/@babel/core.json')
  .expectBadge({ label: 'dependents', message: isMetric })

t.create('dependent repositories on PyPI')
  .timeout(10000)
  .get('/dependent-repos/pypi.org/django.json')
  .expectBadge({ label: 'dependent repos', message: isMetric })

t.create('dependent repositories for a namespaced Docker image')
  .timeout(10000)
  .get('/dependent-repos/hub.docker.com/library/debian.json')
  .expectBadge({ label: 'dependent repos', message: isMetric })

t.create('unknown package')
  .timeout(10000)
  .get('/dependents/npmjs.org/shields-does-not-exist-12320.json')
  .expectBadge({ label: 'dependents', message: 'package not found' })
