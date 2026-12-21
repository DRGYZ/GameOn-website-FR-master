const assert = require('node:assert/strict')
const path = require('node:path')
const engine = process.argv[2] ?? 'chromium'
assert(['chromium', 'firefox', 'webkit'].includes(engine), 'Unknown browser engine')
const browserType = require('playwright-core')[engine]

const origin = 'http://localhost'
const root = path.resolve(__dirname, '..')

async function check(page) {
  await page.goto(origin + "/?source=test")
  const skip = page.locator('.skip-link')
  await skip.waitFor({ state: 'attached' })
  // WebKit on Windows omits anchors from the default Tab sequence.
  if (engine === 'webkit') await skip.focus()
  else await page.keyboard.press('Tab')
  await page.locator('.skip-link:focus').waitFor()
  await page.keyboard.press('Enter')
  await page.locator('main:focus').waitFor()
  const spacing = await page.addStyleTag({ content:
    'html{font-size:150%!important} *{letter-spacing:.12em!important;line-height:1.5!important;word-spacing:.16em!important}' })
  await page.waitForFunction(() => getComputedStyle(document.documentElement).fontSize === '24px')
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await spacing.evaluate(el => el.remove())
  const play = page.locator('#reaction')
  await play.focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('Space')
  assert.match(await page.locator('#reaction-status').innerText(), /Trop tôt/)
  await play.click()
  const bounds = await play.boundingBox()
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
  await page.mouse.down()
  await page.locator('#reaction[data-phase=ready]').waitFor()
  await page.mouse.up()
  assert.match(await page.locator('#reaction-status').innerText(), /Trop tôt/)
  assert.equal(await page.locator('#reaction-scores li').count(), 0)
  await page.locator('[data-location="New York"]').click()
  await page.emulateMedia({ forcedColors: 'active' })
  const thickness = await page.locator('.city-option label').evaluateAll(labels =>
    labels.map(label => parseFloat(getComputedStyle(label, '::before').borderTopWidth)))
  assert(thickness[0] > thickness[1])
  await page.emulateMedia({ forcedColors: 'none' })
  await page.mouse.click(2, 2)
  assert(await page.locator('dialog').isVisible())
  await page.locator('#location1').press('ArrowRight')
  assert.match(await page.locator('#stop-summary').innerText(), /San Francisco.*Fort Mason.*Duo/)
  await page.locator('#location2').press('ArrowLeft')
  const submit = page.locator('input[type=submit]')
  await submit.click()
  assert(await page.locator('#first').evaluate(el => el.matches(':focus')))
  assert.equal(await page.locator('.issue-links button').count(), 6)
  await page.locator('#first').fill('Ada')
  await page.locator('#fill-example').click()
  assert.equal(await page.locator('#email').inputValue(), 'camille.laurent@example.org')
  assert.equal(await page.locator('.issue-links button').count(), 1)
  assert(await page.locator('#checkbox1').evaluate(el => !el.checked && el.matches(':focus')))
  assert(!(await page.locator('#checkbox2').isChecked()))
  await page.mouse.click(2, 2)
  assert(await page.locator('dialog').isVisible())
  assert.equal(await page.locator('#first').inputValue(), 'Ada')
  await page.locator('label[for=checkbox1]').click()
  await submit.click()
  assert.equal(await page.locator('.dialog-body').evaluate(el => el.scrollTop), 0)
  assert.match(await page.locator('#ticket-venue').innerText(), /Pier 57/)
  await page.locator('#edit-pass').click()
  await page.locator('label[for=location5]').click()
  await submit.click()
  assert.match(await page.locator('#ticket-venue').innerText(), /Seaport/)
  assert.match(await page.locator('#ticket-stage').innerText(), /05/)
  await page.locator('.stage-link summary').click()
  const url = page.locator('#stage-url')
  await url.click()
  assert.equal(await url.inputValue(), origin + '/#etape-boston')
  await page.waitForFunction(() => {
    const field = document.querySelector('#stage-url')
    return field.selectionStart === 0 && field.selectionEnd === field.value.length
  })
  await page.emulateMedia({ media: 'print' })
  assert(await page.locator('#ticket-name').isVisible())
  assert(await page.locator('.success-badge').isVisible())
  assert(await url.isHidden())
  assert(await page.locator('#ticket-qty').isHidden())
  assert(await page.locator('#email').isHidden())
  assert(await page.locator('.hero-section').isHidden())
  await page.emulateMedia({ media: 'screen' })
  await page.locator('#hide-name').check()
  await page.emulateMedia({ media: 'print' })
  assert(await page.locator('#ticket-name').isHidden())
  assert(await page.locator('#ticket-venue').isVisible())
  await page.emulateMedia({ media: 'screen' })
  assert(await page.locator('#ticket-name').isVisible())
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('#ticket-name').textContent)

  await page.locator('.stop-card').first().click()
  await page.locator('#fill-example').click()
  const date = page.locator('#birthdate')
  const limit = await date.getAttribute('max')
  assert.equal(limit, await page.evaluate(() => {
    const now = new Date()
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-')
  }))
  await date.fill('2099-12-31')
  await page.locator('#last').fill('E\u0301')
  const count = page.locator('#quantity')
  await count.fill('1.5')
  await page.locator('label[for=checkbox1]').click()
  await submit.click()
  assert.equal(await page.locator('.issue-links button').count(), 3)
  await page.getByRole('button', { name: 'Naissance' }).click()
  assert(await date.evaluate(el => el.matches(':focus')))
  assert.match(await page.locator('#birthdate-error').innerText(), /futur/)
  assert.match(await page.locator('#quantity-error').innerText(), /entier/)
  if (await date.evaluate(el => el.type === 'text')) {
    await date.fill('2025-02-29')
    assert.match(await page.locator('#birthdate-error').innerText(), /date valide/)
  }
  await date.fill('2000-02-29')
  await page.locator('#last').fill('Dufour')
  for (const invalid of ['-1', '100']) {
    await count.fill(invalid)
    assert.match(await page.locator('#quantity-error').innerText(), /0 et 99/)
  }
  await count.fill('99')
  await submit.click()
  assert.equal(await page.locator('#ticket-qty').innerText(), '99')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('#ticket-name').textContent)

  const stops = await page.locator('.stop-card').all()
  assert.equal(stops.length, 6)
  for (const stop of stops) {
    await stop.click()
    assert.equal(await url.inputValue(), '')
    assert.equal(await page.locator('#email').inputValue(), '')
    await page.locator('#fill-example').click()
    await page.locator('label[for=checkbox1]').click()
    await submit.click()
    assert.equal(await page.locator('#ticket-city').innerText(), await stop.locator('.stop-card__city').textContent())
    assert.equal(await page.locator('#ticket-venue').innerText(), await stop.locator('.stop-card__meta').first().innerText())
    assert.equal(await page.locator('#ticket-format').innerText(), await stop.locator('.stop-card__meta').last().innerText())
    const link = await url.inputValue()
    assert.equal(link, origin + '/#' + await stop.getAttribute('id'))
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('#ticket-name').textContent)
    await page.goto(link)
    await page.locator('.stop-card:target').waitFor()
    assert(await page.locator('dialog').isHidden())
    assert.equal(await page.locator('#nav-links [aria-current]').getAttribute('href'), '#evenement')
  }
}

async function run() {
  const browser = await browserType.launch({
    executablePath: engine === 'chromium' ? process.env.CHROMIUM_PATH : undefined,
  })
  try {
    for (const width of [320, 1366]) {
      const page = await browser.newPage({ viewport: { width, height: 820 }, reducedMotion: 'reduce' })
      page.setDefaultTimeout(5000)
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      // Serve only the checkout. The test never depends on remote services.
      await page.route('**/*', route => {
        const url = new URL(route.request().url())
        if (url.origin !== origin) return route.abort()
        const relative = decodeURIComponent(url.pathname)
        const file = path.resolve(root, '.' + relative, relative.endsWith('/') ? 'index.html' : '')
        if (!file.startsWith(root + path.sep)) return route.abort()
        return route.fulfill({ path: file })
      })
      await check(page)
      assert.deepEqual(errors, [])
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.close()
      console.log(engine, width + 'px OK')
    }
  } finally {
    await browser.close()
  }
}

run().catch(error => {
  console.error(error)
  process.exitCode = 1
})
