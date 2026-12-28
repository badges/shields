import { renderDownloadsBadge } from '../downloads.js'
import {
  BaseAmoService,
  parameters,
  queryParamSchema,
  description,
} from './amo-base.js'

export default class AmoUsers extends BaseAmoService {
  static category = 'downloads'
  static route = { base: 'amo/users', pattern: ':addonId', queryParamSchema }

  static openApi = {
    '/amo/users/{addonId}': {
      get: {
        summary: 'Mozilla Add-on Users',
        description,
        parameters,
      },
    },
  }

  static _cacheLength = 21600

  static defaultBadgeData = { label: 'users' }

  static render({ users: downloads }) {
    return renderDownloadsBadge({ downloads, colorOverride: 'blue' })
  }

  async handle({ addonId }, { registry }) {
    const data = await this.fetch({ addonId, registry })
    return this.constructor.render({ users: data.average_daily_users })
  }
}
