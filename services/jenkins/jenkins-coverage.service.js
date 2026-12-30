import Joi from 'joi'
import { NotFound, queryParams } from '../index.js'
import { coveragePercentage } from '../color-formatters.js'
import JenkinsBase from './jenkins-base.js'
import {
  buildTreeParamQueryString,
  buildUrl,
  queryParamSchema as jobQueryParamSchema,
} from './jenkins-common.js'

const metricEnum = [
  'line',
  'branch',
  'instruction',
  'method',
  'class',
  'file',
  'package',
  'module',
]

const queryParamSchema = jobQueryParamSchema.keys({
  metric: Joi.string()
    .valid(...metricEnum)
    .default('line'),
})

// A report only has the metrics which the coverage tool provides
const schemaCoverage = Joi.object({
  projectStatistics: Joi.object()
    .pattern(Joi.valid(...metricEnum), Joi.string().pattern(/\d+\.\d+%/))
    .required(),
}).required()

const description =
  'We support coverage metrics from the <a href="https://github.com/jenkinsci/coverage-plugin">Jenkins Coverage Plugin</a>.'

export default class JenkinsCoverage extends JenkinsBase {
  static category = 'coverage'

  static route = {
    base: 'jenkins/coverage',
    pattern: '',
    queryParamSchema,
  }

  static openApi = {
    '/jenkins/coverage': {
      get: {
        summary: 'Jenkins Coverage',
        description,
        parameters: queryParams(
          {
            name: 'jobUrl',
            example: 'https://jenkins.mm12.xyz/jenkins/job/nmfu/job/master',
            required: true,
          },
          {
            name: 'metric',
            example: 'line',
            description: 'Coverage metric to display. Defaults to `line`.',
            schema: { type: 'string', enum: metricEnum },
          },
        ),
      },
    },
  }

  static defaultBadgeData = { label: 'coverage' }

  static render({ coverage }) {
    return {
      message: `${coverage.toFixed(0)}%`,
      color: coveragePercentage(coverage),
    }
  }

  async handle(_routeParams, { jobUrl, metric }) {
    const json = await this.fetch({
      url: buildUrl({ jobUrl, plugin: 'coverage' }),
      schema: schemaCoverage,
      searchParams: buildTreeParamQueryString(`projectStatistics[${metric}]`),
      httpErrors: {
        404: 'job or coverage not found',
      },
    })
    const coverage = json.projectStatistics[metric]
    if (coverage === undefined) {
      throw new NotFound({ prettyMessage: 'metric not found' })
    }

    return this.constructor.render({ coverage: Number.parseFloat(coverage) })
  }
}
