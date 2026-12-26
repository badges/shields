import { pathParam, queryParam } from '../index.js'
import NpmBase, {
  packageNameDescription,
  queryParamSchema,
} from './npm-base.js'

export default class NpmEngine extends NpmBase {
  static category = 'platform-support'

  static route = {
    base: 'npm/engine',
    pattern: ':scope(@[^/]+)?/:packageName/:engine',
    queryParamSchema,
  }

  static openApi = {
    '/npm/engine/{packageName}/{engine}': {
      get: {
        summary: 'NPM Engine Version',
        description:
          'Shows the version range declared in the latest package.json engines field. This badge does not check compatibility with a specific release.',
        parameters: [
          pathParam({
            name: 'packageName',
            example: '@angular/cli',
            description: packageNameDescription,
          }),
          pathParam({
            name: 'engine',
            example: 'npm',
            description: 'A key in engines, such as npm, bun or deno.',
          }),
          queryParam({
            name: 'registry_uri',
            example: 'https://registry.npmjs.com',
          }),
        ],
      },
    },
  }

  static defaultBadgeData = { label: 'engine' }

  static render({ engine, engines }) {
    if (!engines || !Object.hasOwn(engines, engine)) {
      return { label: engine, message: 'not specified', color: 'lightgrey' }
    }
    return { label: engine, message: engines[engine], color: 'blue' }
  }

  async handle(namedParams, queryParams) {
    const params = this.constructor.unpackParams(namedParams, queryParams)
    const { engines } = await this.fetchPackageData(params)
    return this.constructor.render({ engine: namedParams.engine, engines })
  }
}
