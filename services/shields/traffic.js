import gql from 'graphql-tag'
import Joi from 'joi'
import { Inaccessible, InvalidResponse, NotFound } from '../index.js'
import { nonNegativeInteger } from '../validators.js'

const day = 24 * 60 * 60 * 1000
const retryDelay = 5 * 60 * 1000

export const exampleTraffic = {
  requests: 2_430_000_000,
  dataServed: 4_870_000_000_000,
  uniqueVisitors: 12_400_000,
}

// Match Simple Icons CDN's monthly traffic badges.
const significantDigits = new Intl.NumberFormat('en', {
  maximumSignificantDigits: 3,
  roundingMode: 'trunc',
  useGrouping: false,
})

export function formatCount(value) {
  if (value >= 1_000_000_000) {
    return `${significantDigits.format(value / 1_000_000_000)} billion`
  }
  if (value >= 1_000_000) {
    return `${significantDigits.format(value / 1_000_000)} million`
  }
  return value >= 1000 ? `${Math.round(value / 1000)}k` : String(value)
}

const byteUnits = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']

export function formatBytes(bytes) {
  if (bytes < 1000) {
    return `${bytes} B`
  }
  const index = byteUnits.findLastIndex((_, i) => bytes >= 1000 ** i)
  const unit = byteUnits[index]
  const value = bytes / 1000 ** index
  return `${Number(value.toFixed(unit === 'TB' ? 2 : 0))} ${unit}`
}

// The unique IP rollup covers the whole zone. Do not sum daily uniques.
export const query = gql`
  query ShieldsTraffic(
    $accountTag: string
    $zoneTag: string
    $start: Time
    $end: Time
    $startDate: Date
    $endDate: Date
  ) {
    viewer {
      accounts(filter: { accountTag: $accountTag }) {
        traffic: httpRequestsAdaptiveGroups(
          limit: 1
          filter: {
            zoneTag: $zoneTag
            clientRequestHTTPHost: "img.shields.io"
            requestSource: "eyeball"
            datetime_geq: $start
            datetime_lt: $end
          }
        ) {
          count
          sum {
            edgeResponseBytes
          }
        }
      }
      zones(filter: { zoneTag: $zoneTag }) {
        visitors: httpRequests1dGroups(
          limit: 1
          filter: { date_geq: $startDate, date_lt: $endDate }
        ) {
          uniq {
            uniques
          }
        }
      }
    }
  }
`

const traffic = Joi.object({
  count: nonNegativeInteger,
  sum: Joi.object({ edgeResponseBytes: nonNegativeInteger }).required(),
})
const visitors = Joi.object({
  uniq: Joi.object({ uniques: nonNegativeInteger }).required(),
})

export const schema = Joi.object({
  traffic: Joi.array().items(traffic).max(1).required(),
  visitors: Joi.array().items(visitors).max(1).required(),
}).required()

export function transformJson(json) {
  const viewer = json?.data?.viewer
  return {
    errors: json?.errors?.length === 0 ? null : json?.errors,
    traffic: viewer?.accounts?.[0]?.traffic,
    visitors: viewer?.zones?.[0]?.visitors,
  }
}

function dateRange(midnight) {
  const startDate = new Date(midnight - 30 * day).toISOString().slice(0, 10)
  const endDate = new Date(midnight).toISOString().slice(0, 10)
  return {
    startDate,
    endDate,
    start: `${startDate}T00:00:00Z`,
    end: `${endDate}T00:00:00Z`,
  }
}

// One cache per server registration, shared by all three routes and formats.
export class TrafficCache {
  refreshAt = 0

  async get(fetchTraffic) {
    const now = Date.now()
    const midnight = Math.floor(now / day) * day
    if (now >= this.refreshAt) {
      this.pending ??= this.refresh(fetchTraffic, midnight)
      try {
        await this.pending
      } finally {
        this.pending = undefined
      }
    }
    if (!this.data || this.asOf < midnight - day) {
      throw new Inaccessible({ prettyMessage: 'unavailable', cacheSeconds: 0 })
    }
    return {
      data: this.data,
      cacheSeconds: Math.max(
        0,
        Math.floor((this.refreshAt - Date.now()) / 1000),
      ),
    }
  }

  async refresh(fetchTraffic, midnight) {
    try {
      this.data = await fetchTraffic(dateRange(midnight))
      this.asOf = midnight
      this.refreshAt = midnight + day
    } catch (error) {
      if (!(
        error instanceof Inaccessible ||
        error instanceof InvalidResponse ||
        error instanceof NotFound
      )) {
        throw error
      }
      // Keep yesterday's snapshot through a temporary outage, at most one day.
      this.refreshAt = Math.min(Date.now() + retryDelay, midnight + day)
    }
  }
}
