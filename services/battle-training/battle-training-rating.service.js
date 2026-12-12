import Joi from 'joi'
import {
  BaseJsonService,
  InvalidParameter,
  InvalidResponse,
  pathParams,
} from '../index.js'
import { anyInteger, nonNegativeInteger } from '../validators.js'

const schema = Joi.object({
  versions: Joi.array()
    .items(
      Joi.object({
        active: Joi.boolean().strict().required(),
        games: nonNegativeInteger,
        rating: anyInteger,
        rd: nonNegativeInteger,
      }),
    )
    .required(),
}).required()

export default class BattleTrainingRating extends BaseJsonService {
  static category = 'rating'
  static route = {
    base: 'battle-training/rating',
    pattern: ':bot',
  }

  static openApi = {
    '/battle-training/rating/{bot}': {
      get: {
        summary: 'battle.training bot rating',
        description:
          'Shows the active version’s rating and rating deviation (± RD) from the public bot profile. A bot with no active version or no ranked sets displays “unrated”.',
        parameters: pathParams({
          name: 'bot',
          example: 'house-starter',
          description: 'Bot name from the profile URL',
        }),
      },
    },
  }

  static defaultBadgeData = { label: 'rating', color: 'info' }

  static render({ versions }) {
    const active = versions.filter(version => version.active)
    if (active.length > 1) {
      throw new InvalidResponse()
    }

    if (!active.length || active[0].games === 0) {
      return { message: 'unrated', color: 'lightgrey' }
    }

    const { rating, rd } = active[0]
    return { message: `${rating} ± ${rd}` }
  }

  async handle({ bot }) {
    if (!/^[a-zA-Z0-9_-]+$/.test(bot)) {
      throw new InvalidParameter({ prettyMessage: 'invalid bot name' })
    }

    // The public ladder is capped. A profile also covers bots outside the list.
    const profile = await this._requestJson({
      schema,
      url: `https://api.battle.training/api/bots/${bot}`,
      httpErrors: { 404: 'bot not found' },
    })
    return this.constructor.render(profile)
  }
}
