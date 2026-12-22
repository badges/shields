import { isIntegerPercentage } from '../test-validators.js'
import { createServiceTester } from '../tester.js'
export const t = await createServiceTester()

t.create('code coverage API: job found')
  .get('.json?jobUrl=https://jenkins.mm12.xyz/jenkins/job/nmfu/job/master')
  .expectBadge({ label: 'coverage', message: isIntegerPercentage })

t.create('code coverage API: branch metric')
  .get(
    '.json?jobUrl=https://jenkins.mm12.xyz/jenkins/job/nmfu/job/master&metric=branch',
  )
  .expectBadge({ label: 'coverage', message: isIntegerPercentage })

t.create('code coverage API: only the requested metric is used')
  .get('.json?jobUrl=https://jenkins.example.com/job/foo&metric=branch')
  .intercept(nock =>
    nock('https://jenkins.example.com')
      .get('/job/foo/lastCompletedBuild/coverage/api/json')
      .query({ tree: 'projectStatistics[branch]' })
      .reply(200, { projectStatistics: { line: '92.37%', branch: '86.61%' } }),
  )
  .expectBadge({ label: 'coverage', message: '87%' })

t.create('code coverage API: metric not in the report')
  .get('.json?jobUrl=https://jenkins.example.com/job/foo&metric=instruction')
  .intercept(nock =>
    nock('https://jenkins.example.com')
      .get('/job/foo/lastCompletedBuild/coverage/api/json')
      .query(true)
      .reply(200, { projectStatistics: { line: '92.37%' } }),
  )
  .expectBadge({ label: 'coverage', message: 'metric not found' })

t.create('code coverage API: unknown metric')
  .get(
    '.json?jobUrl=https://jenkins.mm12.xyz/jenkins/job/nmfu/job/master&metric=loc',
  )
  .expectBadge({
    label: 'coverage',
    message: 'invalid query parameter: metric',
  })

t.create('code coverage API: job not found')
  .get('.json?jobUrl=https://jenkins.mm12.xyz/jenkins/job/does-not-exist')
  .expectBadge({ label: 'coverage', message: 'job or coverage not found' })
