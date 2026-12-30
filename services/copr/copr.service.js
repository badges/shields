import Joi from 'joi'
import { renderBuildStatusBadge } from '../build-status.js'
import { BaseJsonService, NotFound, pathParams, queryParam } from '../index.js'
import { optionalUrl } from '../validators.js'

const stateStatusMap = {
  succeeded: 'passing',
  failed: 'failing',
  canceled: 'cancelled',
  skipped: 'skipped',
  importing: 'building',
  pending: 'building',
  starting: 'building',
  running: 'building',
  waiting: 'building',
  forked: 'passing',
}

const schema = Joi.object({
  builds: Joi.object({
    latest: Joi.object({
      state: Joi.string().required(),
    }).required(),
  }).required(),
}).required()

const queryParamSchema = Joi.object({
  baseUrl: optionalUrl,
}).required()

const description = `
Shows the latest build status for a package on
a Copr instance, for example [Fedora Copr](https://copr.fedorainfracloud.org/).

For group projects, prefix the owner with \`@\` (for example \`@copr\`).
`

export default class Copr extends BaseJsonService {
  static category = 'build'

  static route = {
    base: 'copr/build',
    pattern: ':owner/:project/:package',
    queryParamSchema,
  }

  static openApi = {
    '/copr/build/{owner}/{project}/{package}': {
      get: {
        summary: 'Copr Build',
        description,
        parameters: [
          ...pathParams(
            {
              name: 'owner',
              example: 'msuchy',
            },
            {
              name: 'project',
              example: 'nanoblogger',
            },
            {
              name: 'package',
              example: 'nanoblogger',
            },
          ),
          queryParam({
            name: 'baseUrl',
            example: 'https://copr.fedorainfracloud.org',
          }),
        ],
      },
    },
  }

  static defaultBadgeData = { label: 'build' }

  static render({ status }) {
    return renderBuildStatusBadge({ status })
  }

  async fetch({ baseUrl, owner, project, package: packageName }) {
    return this._requestJson({
      schema,
      url: `${baseUrl}/api_3/package`,
      options: {
        searchParams: {
          ownername: owner,
          projectname: project,
          packagename: packageName,
          with_latest_build: 'True',
        },
      },
      httpErrors: {
        404: 'project or package not found',
      },
    })
  }

  transform({ builds }) {
    const { state } = builds.latest
    if (!Object.hasOwn(stateStatusMap, state)) {
      throw new NotFound({ prettyMessage: 'unknown build state' })
    }
    return { status: stateStatusMap[state] }
  }

  async handle(
    { owner, project, package: packageName },
    { baseUrl = 'https://copr.fedorainfracloud.org' },
  ) {
    const json = await this.fetch({
      baseUrl,
      owner,
      project,
      package: packageName,
    })
    const { status } = this.transform(json)
    return this.constructor.render({ status })
  }
}
