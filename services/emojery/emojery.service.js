import Joi from 'joi'
import { nonNegativeInteger } from '../validators.js'
import { metric } from '../text-formatters.js'
import {
  BaseJsonService,
  Inaccessible,
  NotFound,
  pathParams,
} from '../index.js'

// Errors come back with a 200 status, `isError: true` and the reason in `message`.
const schema = Joi.alternatives(
  Joi.object({ total: nonNegativeInteger }).required(),
  Joi.object({
    isError: Joi.boolean().valid(true).required(),
    message: Joi.string().required(),
  }).required(),
)

export default class EmojeryReactions extends BaseJsonService {
  static category = 'social'

  static route = {
    base: 'emojery/reactions',
    pattern: ':site/:target+',
  }

  static openApi = {
    '/emojery/reactions/{site}/{target}': {
      get: {
        summary: 'Emojery Reactions',
        description:
          '[Emojery](https://emojery.app) is an open-source browser extension that adds emoji reactions to pages on sites such as GitHub and YouTube. This badge shows the total number of reactions on one page.',
        parameters: pathParams(
          {
            name: 'site',
            example: 'github',
          },
          {
            name: 'target',
            example: 'khasky/emojery',
            description:
              'Identifier of the page on that site, e.g. `user/repo` for GitHub or the video id for YouTube. The [badge builder](https://emojery.app/badge) derives it from a page URL.',
          },
        ),
      },
    },
  }

  static defaultBadgeData = { label: 'reactions' }

  static render({ total }) {
    return { message: metric(total), color: 'blue' }
  }

  async fetch({ site, target }) {
    return this._requestJson({
      schema,
      url: `https://api.emojery.app/badge/${site}/${target}.json`,
    })
  }

  static transform(json) {
    if (json.isError) {
      if (json.message === 'n/a') {
        throw new NotFound({ prettyMessage: 'target not found' })
      }
      throw new Inaccessible({ prettyMessage: json.message })
    }
    return { total: json.total }
  }

  async handle({ site, target }) {
    const json = await this.fetch({ site, target })
    const { total } = this.constructor.transform(json)
    return this.constructor.render({ total })
  }
}
