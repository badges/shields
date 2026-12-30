import { getUserAgent } from '../../core/base-service/got-config.js'
import { BaseJsonService } from '../index.js'

export default class BaseEcosystemsService extends BaseJsonService {
  constructor(context, config) {
    super(context, config)
    this.contactEmail = config.private?.ecosystems_contact_email
  }

  async fetchPackage({ registry, packageName, schema }) {
    const options = this.contactEmail
      ? {
          headers: {
            ...this.constructor.headers,
            'User-Agent': `${getUserAgent()} (mailto:${this.contactEmail})`,
          },
        }
      : undefined

    return this._requestJson({
      schema,
      url: `https://packages.ecosyste.ms/api/v1/registries/${encodeURIComponent(registry)}/packages/${encodeURIComponent(packageName)}`,
      options,
      httpErrors: {
        404: 'package not found',
      },
    })
  }
}
