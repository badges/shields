import Joi from 'joi'
import { getUserAgent } from '../../core/base-service/got-config.js'
import { BaseJsonService } from '../index.js'

const schema = Joi.object()
  .keys({
    normalized_licenses: Joi.array()
      .items(
        // normalized_licenses may be [] if the package does not declare a license
        Joi.string(),
      )
      .required(),

    // Keys can be NULL for bower because bower
    // has no registry to enforce any release exists
    latest_release_number: Joi.string().allow(null),
  })
  .required()

export default class BaseBowerService extends BaseJsonService {
  constructor(context, config) {
    super(context, config)
    this.contactEmail = config.private?.ecosystems_contact_email
  }

  async fetch({ packageName }) {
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
      url: `https://packages.ecosyste.ms/api/v1/registries/bower.io/packages/${encodeURIComponent(packageName)}`,
      options,
      httpErrors: {
        404: 'package not found',
      },
    })
  }
}
