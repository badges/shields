import { isVPlusDottedVersionAtLeastOne } from '../test-validators.js'
import { createServiceTester } from '../tester.js'
export const t = await createServiceTester()

t.create('Version').get('/night-video-tuner.json').expectBadge({
  label: 'mozilla add-on',
  message: isVPlusDottedVersionAtLeastOne,
})

t.create('Version (not found)')
  .get('/not-a-real-plugin.json')
  .expectBadge({ label: 'mozilla add-on', message: 'not found' })

t.create('Thunderbird version')
  .get('/quickfolders-tabbed-folders.json?registry=thunderbird')
  .expectBadge({
    label: 'thunderbird add-on',
    message: isVPlusDottedVersionAtLeastOne,
  })

t.create('Unknown registry').get('/dustman.json?registry=unknown').expectBadge({
  label: 'mozilla add-on',
  message: 'invalid query parameter: registry',
})
