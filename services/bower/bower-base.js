import Joi from 'joi'
import BaseEcosystemsService from '../ecosystems/ecosystems-base.js'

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

export default class BaseBowerService extends BaseEcosystemsService {
  async fetch({ packageName }) {
    return this.fetchPackage({ registry: 'bower.io', packageName, schema })
  }
}
