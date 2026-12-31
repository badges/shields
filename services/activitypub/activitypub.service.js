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
const profilePageRelSuffix = 'webfinger.net/rel/profile-page'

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

  static render({ webfinger, followers, url }) {
    return {
      label: `Follow ${webfinger}`,
      // Empty when the count is unavailable, rendering a count-less badge.
      message: followers === '' ? '' : metric(followers),
      style: 'social',
      color: 'gray',
      link: [url],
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

    // Link the badge to the human-friendly profile page when present,
    // otherwise to the actor document URL.
    const profileLink = data.links.find(
      link =>
        link.rel?.endsWith(profilePageRelSuffix) &&
        link.href &&
        link.type !== activityJsonType,
    )

    return {
      actorUrl: actorLink.href,
      profileUrl: profileLink?.href ?? actorLink.href,
    }
  }

  async fetchFollowersUrl({ actorId }) {
    try {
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
    } catch (error) {
      // Some servers (e.g. mastodon.social) require signed requests for
      // the actor document but still serve the followers collection.
      // Fall back to the standard collection location.
      if (
        error.name === 'InvalidResponse' &&
        error.response?.statusCode === 401
      ) {
        return `${actorId.replace(/\/$/, '')}/followers`
      }
      throw error
    }
  }

  async fetchFollowersCount({ actorUrl }) {
    const followersUrl = await this.fetchFollowersUrl({ actorId: actorUrl })

    const data = await this._requestJson({
      url: followersUrl,
      schema: followersSchema,
      options: {
        headers: { Accept: activityJsonType },
      },
      httpErrors: {
        404: 'followers not found',
        401: 'followers inaccessible',
      },
    })

    return data.totalItems
  }

  async handle({ webfinger }) {
    const { actorUrl, profileUrl } = await this.webfingerLookup({ webfinger })

    let followers
    try {
      followers = await this.fetchFollowersCount({ actorUrl })
    } catch (error) {
      // The account is valid but the count could not be fetched, e.g. the
      // server blocks collection requests. Render without the count.
      followers = ''
    }

    return this.constructor.render({ webfinger, followers, url: profileUrl })
  }
}
