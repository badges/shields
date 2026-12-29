import Joi from 'joi'
import { metric } from '../text-formatters.js'
import { nonNegativeInteger } from '../validators.js'
import {
  BaseJsonService,
  InvalidParameter,
  InvalidResponse,
  pathParams,
} from '../index.js'

const webfingerSchema = Joi.object({
  links: Joi.array()
    .items(
      Joi.object({
        rel: Joi.string().required(),
        type: Joi.string(),
        // Some links (e.g. ostatus subscribe) only have a `template`
        // and no `href`, so it must be optional.
        href: Joi.string().uri().allow(null),
      }).unknown(true),
    )
    .required(),
}).required()

const actorSchema = Joi.object({
  followers: Joi.string().uri().required(),
})
  .unknown(true)
  .required()

const followersSchema = Joi.object({
  totalItems: nonNegativeInteger.required(),
})
  .unknown(true)
  .required()

const activityJsonType = 'application/activity+json'

export default class ActivityPub extends BaseJsonService {
  static category = 'social'

  static route = {
    base: 'activitypub',
    pattern: ':webfinger',
  }

  static openApi = {
    '/activitypub/{webfinger}': {
      get: {
        summary: 'ActivityPub',
        description:
          'ActivityPub is the social protocol that powers the Fediverse.',
        parameters: pathParams({
          name: 'webfinger',
          description: 'The account to query, in the format user@domain.',
          example: 'user@example.social',
        }),
      },
    },
  }

  static defaultBadgeData = { label: 'Followers', namedLogo: 'activitypub' }

  static render({ webfinger, followers }) {
    return {
      label: `Follow ${webfinger}`,
      message: metric(followers),
      style: 'social',
      color: 'gray',
    }
  }

  async webfingerLookup({ webfinger }) {
    // The webfinger may be passed with a leading @, e.g. '@user@server',
    // which is stripped before querying the server.
    // A valid webfinger is in the format 'user@server'.
    const account = webfinger.replace(/^@/, '')
    const splitAlias = account.split('@')
    if (splitAlias.length !== 2) {
      throw new InvalidParameter({
        prettyMessage: 'invalid account',
      })
    }

    const host = splitAlias[1]

    const data = await this._requestJson({
      url: `https://${host}/.well-known/webfinger?resource=acct%3A${encodeURIComponent(account)}`,
      schema: webfingerSchema,
      httpErrors: {
        404: 'account not found',
      },
    })

    const actorLink = data.links.find(
      link => link.rel === 'self' && link.type === activityJsonType,
    )

    if (!actorLink) {
      throw new InvalidResponse({
        prettyMessage: 'actor not found',
      })
    }

    return actorLink.href
  }

  async actorFetch({ webfinger }) {
    const actorId = await this.webfingerLookup({ webfinger })

    const data = await this._requestJson({
      url: actorId,
      schema: actorSchema,
      options: {
        headers: { Accept: activityJsonType },
      },
      httpErrors: {
        404: 'account not found',
      },
    })

    return data.followers
  }

  async followersCount({ followers }) {
    const data = await this._requestJson({
      url: followers,
      schema: followersSchema,
      options: {
        headers: { Accept: activityJsonType },
      },
      httpErrors: {
        404: 'followers not found',
      },
    })

    return data.totalItems
  }

  async handle({ webfinger }) {
    const followersUrl = await this.actorFetch({ webfinger })
    const followers = await this.followersCount({ followers: followersUrl })
    return this.constructor.render({ webfinger, followers })
  }
}
