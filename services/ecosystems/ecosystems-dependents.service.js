import Joi from 'joi'
import { pathParams } from '../index.js'
import { metric } from '../text-formatters.js'
import { nonNegativeInteger } from '../validators.js'
import BaseEcosystemsService from './ecosystems-base.js'

const parameters = pathParams(
  {
    name: 'registry',
    example: 'npmjs.org',
    description:
      'Registry name from [ecosyste.ms](https://packages.ecosyste.ms/registries), e.g. npmjs.org or pypi.org.',
  },
  {
    name: 'packageName',
    example: 'got',
    description:
      'Full package name, including the scope or namespace if applicable (e.g. @babel/core).',
  },
)

const packageSchema = Joi.object({
  dependent_packages_count: nonNegativeInteger,
}).required()
const repoSchema = Joi.object({
  dependent_repos_count: nonNegativeInteger,
}).required()

function renderCount(count) {
  return {
    message: metric(count),
    color: count === 0 ? 'orange' : 'brightgreen',
  }
}

class EcosystemsDependents extends BaseEcosystemsService {
  static category = 'other'
  static route = {
    base: 'ecosystems/dependents',
    pattern: ':registry/:packageName+',
  }
  static openApi = {
    '/ecosystems/dependents/{registry}/{packageName}': {
      get: { summary: 'Dependent packages (via ecosyste.ms)', parameters },
    },
  }

  static _cacheLength = 900
  static defaultBadgeData = { label: 'dependents' }

  async handle({ registry, packageName }) {
    const { dependent_packages_count: count } = await this.fetchPackage({
      registry,
      packageName,
      schema: packageSchema,
    })
    return renderCount(count)
  }
}

class EcosystemsDependentRepos extends BaseEcosystemsService {
  static category = 'other'
  static route = {
    base: 'ecosystems/dependent-repos',
    pattern: ':registry/:packageName+',
  }
  static openApi = {
    '/ecosystems/dependent-repos/{registry}/{packageName}': {
      get: { summary: 'Dependent repositories (via ecosyste.ms)', parameters },
    },
  }

  static _cacheLength = 900
  static defaultBadgeData = { label: 'dependent repos' }

  async handle({ registry, packageName }) {
    const { dependent_repos_count: count } = await this.fetchPackage({
      registry,
      packageName,
      schema: repoSchema,
    })
    return renderCount(count)
  }
}

export default [EcosystemsDependents, EcosystemsDependentRepos]
