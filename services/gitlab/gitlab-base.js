import { BaseJsonService, InvalidResponse } from '../index.js'

// Custom GitLab instances control the page count. Bound work per badge.
const maxPages = 10

export default class GitLabBase extends BaseJsonService {
  static auth = {
    passKey: 'gitlab_token',
    serviceKey: 'gitlab',
  }

  async fetch({ url, options, schema, httpErrors }) {
    return this._requestJson(
      this.authHelper.withBearerAuthHeader({
        schema,
        url,
        options,
        httpErrors,
      }),
    )
  }

  async fetchPage({ page, requestParams, schema }) {
    const { options } = requestParams
    const { res, buffer } = await this._request(
      this.authHelper.withBearerAuthHeader({
        ...requestParams,
        options: {
          ...options,
          searchParams: { ...options.searchParams, page },
        },
      }),
    )

    const json = this._parseJson(buffer)
    const data = this.constructor._validate(json, schema)
    return { res, data }
  }

  async fetchPaginatedArrayData({
    url,
    options,
    schema,
    httpErrors,
    firstPageOnly = false,
  }) {
    const requestParams = {
      url,
      options: {
        headers: { Accept: 'application/json' },
        ...options,
        searchParams: {
          per_page: firstPageOnly ? 1 : 100,
          ...options?.searchParams,
        },
      },
      httpErrors,
    }

    const {
      res: { headers },
      data,
    } = await this.fetchPage({ page: 1, requestParams, schema })
    if (firstPageOnly || data.length === 0) {
      return data
    }

    const pageCount = headers['x-total-pages']
    if (typeof pageCount !== 'string' || !/^[1-9]\d*$/.test(pageCount)) {
      throw new InvalidResponse({ prettyMessage: 'invalid page count' })
    }
    const totalPages = Math.min(Number(pageCount), maxPages)

    const pages = [data]
    for (let page = 2; page <= totalPages; page++) {
      const result = await this.fetchPage({ page, requestParams, schema })
      pages.push(result.data)
    }
    return pages.flat()
  }
}
