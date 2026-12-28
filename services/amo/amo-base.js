import Joi from 'joi'
import { nonNegativeInteger } from '../validators.js'
import { BaseJsonService, pathParam, queryParam } from '../index.js'

const registries = {
  firefox: 'https://addons.mozilla.org/api/v4',
  thunderbird: 'https://addons.thunderbird.net/api/v3',
}

const queryParamSchema = Joi.object({
  registry: Joi.string()
    .valid(...Object.keys(registries))
    .default('firefox'),
}).required()

const parameters = [
  pathParam({ name: 'addonId', example: 'dustman' }),
  queryParam({
    name: 'registry',
    example: 'firefox',
    schema: { type: 'string', enum: Object.keys(registries) },
    description: 'The add-on registry to query. Defaults to Firefox.',
  }),
]

const description = `Use an add-on slug from [Firefox Add-ons](https://addons.mozilla.org)
or set \`registry=thunderbird\` for [Thunderbird Add-ons](https://addons.thunderbird.net)
(for example, \`quickfolders-tabbed-folders\`).`

const schema = Joi.object({
  average_daily_users: nonNegativeInteger,
  current_version: Joi.object({
    version: Joi.string().required(),
  }).required(),
  ratings: Joi.object({
    average: Joi.number().required(),
  }).required(),
  weekly_downloads: nonNegativeInteger,
}).required()

class BaseAmoService extends BaseJsonService {
  static defaultBadgeData = { label: 'mozilla add-on' }

  async fetch({ addonId, registry }) {
    return this._requestJson({
      schema,
      url: `${registries[registry]}/addons/addon/${addonId}/`,
    })
  }
}

export { BaseAmoService, description, parameters, queryParamSchema }
