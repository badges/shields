import { isMetric } from '../test-validators.js'
import { createServiceTester } from '../tester.js'
export const t = await createServiceTester()

const webfingerResponse = {
  subject: 'acct:alice@example.social',
  links: [
    {
      rel: 'http://webfinger.net/rel/profile-page',
      type: 'text/html',
      href: 'https://example.social/@alice',
    },
    {
      rel: 'self',
      type: 'application/activity+json',
      href: 'https://example.social/users/alice',
    },
  ],
}

const actorResponse = {
  '@context': 'https://www.w3.org/ns/activitystreams',
  id: 'https://example.social/users/alice',
  type: 'Person',
  followers: 'https://example.social/users/alice/followers',
}

const followersResponse = {
  '@context': 'https://www.w3.org/ns/activitystreams',
  id: 'https://example.social/users/alice/followers',
  type: 'OrderedCollection',
  totalItems: 42,
}

const interceptDefaultResponse = nock =>
  nock('https://example.social')
    .get('/.well-known/webfinger')
    .query({ resource: 'acct:alice@example.social' })
    .reply(200, webfingerResponse)
    .get('/users/alice')
    .matchHeader('accept', 'application/activity+json')
    .reply(200, actorResponse)
    .get('/users/alice/followers')
    .matchHeader('accept', 'application/activity+json')
    .reply(200, followersResponse)

t.create('followers count')
  .get('/alice@example.social.json')
  .intercept(interceptDefaultResponse)
  .expectBadge({
    label: 'Follow alice@example.social',
    message: '42',
    color: 'grey',
  })

t.create('followers count with leading @')
  .get('/@alice@example.social.json')
  .intercept(interceptDefaultResponse)
  .expectBadge({
    label: 'Follow @alice@example.social',
    message: '42',
    color: 'grey',
  })

t.create('unknown account (webfinger 404)')
  .get('/alice@example.social.json')
  .intercept(nock =>
    nock('https://example.social')
      .get('/.well-known/webfinger')
      .query({ resource: 'acct:alice@example.social' })
      .reply(404),
  )
  .expectBadge({
    label: 'followers',
    message: 'account not found',
    color: 'red',
  })

t.create('unknown account (actor 404)')
  .get('/alice@example.social.json')
  .intercept(nock =>
    nock('https://example.social')
      .get('/.well-known/webfinger')
      .query({ resource: 'acct:alice@example.social' })
      .reply(200, webfingerResponse)
      .get('/users/alice')
      .reply(404),
  )
  .expectBadge({
    label: 'followers',
    message: 'account not found',
    color: 'red',
  })

t.create('followers collection not found')
  .get('/alice@example.social.json')
  .intercept(nock =>
    nock('https://example.social')
      .get('/.well-known/webfinger')
      .query({ resource: 'acct:alice@example.social' })
      .reply(200, webfingerResponse)
      .get('/users/alice')
      .matchHeader('accept', 'application/activity+json')
      .reply(200, actorResponse)
      .get('/users/alice/followers')
      .matchHeader('accept', 'application/activity+json')
      .reply(404),
  )
  .expectBadge({
    label: 'followers',
    message: 'followers not found',
    color: 'red',
  })

t.create('webfinger response without activitypub actor link')
  .get('/alice@example.social.json')
  .intercept(nock =>
    nock('https://example.social')
      .get('/.well-known/webfinger')
      .query({ resource: 'acct:alice@example.social' })
      .reply(200, {
        subject: 'acct:alice@example.social',
        links: [
          {
            rel: 'http://webfinger.net/rel/profile-page',
            type: 'text/html',
            href: 'https://example.social/@alice',
          },
        ],
      }),
  )
  .expectBadge({
    label: 'followers',
    message: 'actor not found',
    color: 'lightgrey',
  })

t.create('webfinger response with link without href')
  .get('/alice@example.social.json')
  .intercept(nock =>
    nock('https://example.social')
      .get('/.well-known/webfinger')
      .query({ resource: 'acct:alice@example.social' })
      .reply(200, {
        subject: 'acct:alice@example.social',
        links: [
          {
            rel: 'http://ostatus.org/schema/1.0/subscribe',
            template: 'https://example.social/authorize_interaction?uri={uri}',
          },
          {
            rel: 'self',
            type: 'application/activity+json',
            href: 'https://example.social/users/alice',
          },
        ],
      })
      .get('/users/alice')
      .matchHeader('accept', 'application/activity+json')
      .reply(200, actorResponse)
      .get('/users/alice/followers')
      .matchHeader('accept', 'application/activity+json')
      .reply(200, followersResponse),
  )
  .expectBadge({
    label: 'Follow alice@example.social',
    message: '42',
    color: 'grey',
  })

t.create('actor without followers collection url')
  .get('/alice@example.social.json')
  .intercept(nock =>
    nock('https://example.social')
      .get('/.well-known/webfinger')
      .query({ resource: 'acct:alice@example.social' })
      .reply(200, webfingerResponse)
      .get('/users/alice')
      .matchHeader('accept', 'application/activity+json')
      .reply(200, { '@context': 'https://www.w3.org/ns/activitystreams' }),
  )
  .expectBadge({
    label: 'followers',
    message: 'invalid response data',
    color: 'lightgrey',
  })

t.create('followers collection without totalItems')
  .get('/alice@example.social.json')
  .intercept(nock =>
    nock('https://example.social')
      .get('/.well-known/webfinger')
      .query({ resource: 'acct:alice@example.social' })
      .reply(200, webfingerResponse)
      .get('/users/alice')
      .matchHeader('accept', 'application/activity+json')
      .reply(200, actorResponse)
      .get('/users/alice/followers')
      .matchHeader('accept', 'application/activity+json')
      .reply(200, {
        '@context': 'https://www.w3.org/ns/activitystreams',
        id: 'https://example.social/users/alice/followers',
        type: 'OrderedCollection',
      }),
  )
  .expectBadge({
    label: 'followers',
    message: 'invalid response data',
    color: 'lightgrey',
  })

t.create('invalid account (no domain)').get('/alice.json').expectBadge({
  label: 'followers',
  message: 'invalid account',
  color: 'red',
})

t.create('test on real fediverse account for API compliance')
  .get('/kbinEarth@kbin.earth.json')
  .expectBadge({
    label: 'Follow kbinEarth@kbin.earth',
    message: isMetric,
    color: 'grey',
  })
