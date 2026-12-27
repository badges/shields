import log from '../../core/server/log.js'
import {
  BaseGraphqlService,
  ImproperlyConfigured,
  InvalidResponse,
  pathParams,
} from '../index.js'
import {
  exampleTraffic,
  formatBytes,
  formatCount,
  query,
  schema,
  TrafficCache,
  transformJson,
} from './traffic.js'

export default class ShieldsTraffic extends BaseGraphqlService {
  static category = 'other'
  static route = { base: 'shields/traffic', pattern: ':metric' }
  static routeEnum = ['requests', 'data-served', 'unique-visitors']

  static auth = {
    passKey: 'cloudflare_api_token',
    authorizedOrigins: ['https://api.cloudflare.com'],
  }

  static openApi = {
    '/shields/traffic/{metric}': {
      get: {
        summary: 'Shields.io Traffic',
        description: `Monthly traffic estimates from Cloudflare cover the last 30 complete UTC days.
Requests and data served cover img.shields.io, including CDN cache hits.
Cloudflare estimates unique visitors by counting distinct IP addresses across the entire shields.io zone. This count can include bots and proxies.`,
        parameters: pathParams({
          name: 'metric',
          example: 'requests',
          schema: { type: 'string', enum: this.getEnum('metric') },
        }),
      },
    },
  }

  static defaultBadgeData = { label: 'traffic', color: 'blue' }

  static register(context, config) {
    if (!config.private.cloudflare_api_token) {
      log.log(
        'Shields traffic badges are using mock data because no Cloudflare token is configured.',
      )
    }
    super.register(context, { ...config, trafficCache: new TrafficCache() })
  }

  static render({ metric, data }) {
    if (metric === 'data-served') {
      return {
        label: 'data served',
        message: `${formatBytes(data.dataServed)}/month`,
      }
    }
    if (metric === 'unique-visitors') {
      return {
        label: 'unique visitors',
        message: `${formatCount(data.uniqueVisitors)}/month`,
      }
    }
    return {
      label: 'requests',
      message: `${formatCount(data.requests)}/month`,
    }
  }

  constructor(context, config) {
    super(context, config)
    this.cache = config.trafficCache ?? new TrafficCache()
    this.accountTag = config.private.cloudflare_account_id
    this.zoneTag = config.private.cloudflare_zone_id
    // Attach the token after BaseService has traced the request options.
    this._requestFetcher = (url, options, systemErrors) => {
      const authenticated = this.authHelper.withBearerAuthHeader({
        url,
        options,
      })
      return context.requestFetcher(url, authenticated.options, systemErrors)
    }
  }

  async fetch(range) {
    const { traffic, visitors } = await this._requestGraphql({
      url: 'https://api.cloudflare.com/client/v4/graphql',
      query,
      schema,
      variables: {
        accountTag: this.accountTag,
        zoneTag: this.zoneTag,
        ...range,
      },
      options: {
        headers: { 'content-type': 'application/json' },
        timeout: { request: 5000 },
        followRedirect: false,
      },
      transformJson,
      transformErrors: () => new InvalidResponse(),
    })
    return {
      requests: traffic[0]?.count ?? 0,
      dataServed: traffic[0]?.sum.edgeResponseBytes ?? 0,
      uniqueVisitors: visitors[0]?.uniq.uniques ?? 0,
    }
  }

  async handle({ metric }) {
    if (!this.authHelper.isConfigured) {
      const badge = this.constructor.render({ metric, data: exampleTraffic })
      return { ...badge, cacheSeconds: 0 }
    }
    if (!this.accountTag || !this.zoneTag) {
      throw new ImproperlyConfigured({
        prettyMessage: 'credentials have not been configured',
      })
    }
    const { data, cacheSeconds } = await this.cache.get(range =>
      this.fetch(range),
    )
    return { ...this.constructor.render({ metric, data }), cacheSeconds }
  }
}
