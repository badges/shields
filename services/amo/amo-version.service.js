import { renderVersionBadge } from '../version.js'
import {
  BaseAmoService,
  parameters,
  queryParamSchema,
  description,
} from './amo-base.js'

export default class AmoVersion extends BaseAmoService {
  static category = 'version'
  static route = { base: 'amo/v', pattern: ':addonId', queryParamSchema }

  static openApi = {
    '/amo/v/{addonId}': {
      get: {
        summary: 'Mozilla Add-on Version',
        description,
        parameters,
      },
    },
  }

  async handle({ addonId }, { registry }) {
    const data = await this.fetch({ addonId, registry })
    return renderVersionBadge({
      version: data.current_version.version,
      defaultLabel:
        registry === 'thunderbird'
          ? 'thunderbird add-on'
          : this.constructor.defaultBadgeData.label,
    })
  }
}
