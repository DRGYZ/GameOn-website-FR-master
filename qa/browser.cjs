const assert = require('node:assert/strict')
const path = require('node:path')
const engine = process.argv[2] ?? 'chromium'
const motion = process.argv.includes('--motion')
assert(['chromium', 'firefox', 'webkit'].includes(engine), 'Unknown browser engine')
const browserType = require('playwright-core')[engine]

const origin = 'http://localhost'
const root = path.resolve(__dirname, '..')

// Chromium emits readable page dictionaries. Check pagination without
// writing files or adding a PDF parser to the project.
async function checkPaper(page, label) {
  if (engine !== 'chromium' || page.viewportSize().width !== 320) return
  await page.evaluate(() => document.fonts.ready)
  for (const format of ['A4', 'Letter']) {
    const pdf = await page.pdf({
      format, margin: { top: '12mm', bottom: '12mm', left: '12mm', right: '12mm' },
    })
    const count = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length
    assert.equal(count, 1, label + ' on ' + format)
    console.log(format, label, count)
  }
}

async function audit(page, state) {
  if (!process.argv.includes('--axe')) return
  if (!await page.evaluate(() => Boolean(window.axe))) {
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
  }
  const issues = await page.evaluate(async () => {
    const { violations } = await window.axe.run()
    return violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => [node.target, node.failureSummary]) }))
  })
  console.log(engine, page.viewportSize().width, state, 'axe', issues.length)
  assert.deepEqual(issues, [])
}

async function checkPosterFonts(page) {
  let release
  const pending = new Promise(resolve => { release = resolve })
  const hold = async route => {
    await pending
    await route.fallback()
  }
  await page.route('**/*.woff2', hold)
  const poster = page.locator('#tour-share .poster')
  const heading = page.locator('.hero-headline')
  let pendingHeight
  try {
    await page.goto(origin, { waitUntil: 'domcontentloaded' })
    await page.locator('#tour-share summary').click()
    await poster.waitFor()
    await page.locator('#tour-city').selectOption('Boston')
    assert.equal(await poster.getAttribute('download'), 'gameon-etape-boston.png')
    pendingHeight = await heading.evaluate(el => el.offsetHeight)
  } finally {
    release()
  }
  await page.evaluate(() => document.fonts.ready)
  await page.unroute('**/*.woff2', hold)
  // Browser privacy settings may prevent access to system fonts.
  const comparable = await page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d')
    const width = font => {
      ctx.font = '48px ' + font
      return ctx.measureText('MARATHON NATIONAL DE').width
    }
    return width('Impact, sans-serif') < width('sans-serif') * 0.9 ||
      Array.from(document.fonts).some(face => face.family.includes('Poster Sans') && face.status === 'loaded')
  })
  if (comparable) assert(Math.abs(await heading.evaluate(el => el.offsetHeight) - pendingHeight) < 3,
    'The heading must keep its two lines when the poster font arrives')
  const recovered = await poster.getAttribute('href')
  // Compare against a new document so a cached fallback cannot pass.
  await page.goto(origin + '/?fresh')
  await page.evaluate(() => document.fonts.ready)
  await page.locator('#tour-share summary').click()
  await poster.waitFor()
  await page.locator('#tour-city').selectOption('New York')
  await page.locator('#tour-city').selectOption('Boston')
  assert(recovered === await poster.getAttribute('href'), 'Late fonts must give the same Boston poster as a fresh render')
}

// Exercise the real oscillator and gain envelope without a speaker or a
// recording. Only the live context lifecycle is substituted.
async function enableOfflineSound(page, sound) {
  const available = await page.evaluate(() => Boolean(window.AudioContext && window.OfflineAudioContext))
  if (!available) return null
  const render = await page.evaluateHandle(() => {
    const original = window.AudioContext
    const context = new OfflineAudioContext(1, 7200, 48000)
    window.AudioContext = class {
      state = 'running'
      currentTime = 0
      destination = context.destination
      async resume() {}
      async close() {}
      createOscillator() { return context.createOscillator() }
      createGain() { return context.createGain() }
    }
    return async () => {
      window.AudioContext = original
      const samples = (await context.startRendering()).getChannelData(0)
      let cycles = 0
      let peak = 0
      for (let i = 0; i < samples.length; i++) {
        if (samples[i] > 0 && samples[i - 1] <= 0) cycles++
        peak = Math.max(peak, Math.abs(samples[i]))
      }
      return { cycles, peak, silentTail: samples.subarray(4800).every(value => value === 0) }
    }
  })
  await sound.check()
  return async () => {
    const { cycles, peak, silentTail } = await render.evaluate(fn => fn())
    await render.dispose()
    assert.equal(cycles, 66)
    assert(peak > 0.075 && peak <= 0.081)
    assert(silentTail)
    assert(await sound.isChecked())
    await sound.uncheck()
  }
}

async function check(page) {
  await checkStartup(page)
  const questions = page.locator('#nav-links [href="#questions"]')
  await checkFeatureRecovery(page, questions)
  const publicLink = page.locator('#tour-url')
  const poster = page.locator('#tour-share .poster')
  await checkProgramme(page, { questions, publicLink, poster })
  const play = page.locator('#reaction')
  await checkDuel(page, play)
  const submit = page.locator('input[type=submit]')
  const showArcade = page.locator('#show-arcade')
  const ticketArcade = page.locator('#ticket-arcade')
  const url = page.locator('#stage-url')
  const pass = { play, submit, showArcade, ticketArcade, url }
  await checkPassEditing(page, pass)
  await checkPassChallenge(page, pass)
  await checkPassPrivacy(page, publicLink)
  await checkSharedStages(page, { publicLink, poster, submit, url })
}

async function checkStartup(page) {
  if (page.viewportSize().width === 320) await checkPosterFonts(page)
  let requests = 0
  const intercept = route => ++requests < 3 ? route.fulfill({ status: 503 }) : route.fallback()
  await page.route('**/poster.js', intercept)
  await page.goto(origin)
  assert.equal(requests, 0)
  await page.locator('#tour-share summary').click()
  const retryPng = page.locator('#tour-share .png-retry')
  await retryPng.waitFor()
  await page.locator('#tour-city').selectOption('Boston')
  assert.equal(await page.locator('#tour-url').inputValue(), origin + '/#etape-boston')
  await retryPng.press('Enter')
  await page.locator('#tour-share .png-retry:focus:not([aria-disabled])').waitFor()
  await retryPng.press('Enter')
  await page.locator('#tour-share .poster[download="gameon-etape-boston.png"]:focus').waitFor()
  assert.equal(await page.locator('.png-retry').count(), 0)
  assert.equal(requests, 3)
  await page.unroute('**/poster.js', intercept)
  // Hold one request open until the independent interaction succeeds.
  let release
  const pending = new Promise(resolve => { release = resolve })
  await page.route('**/modal.js', async route => {
    await pending
    await route.fallback()
  }, { times: 1 })
  try {
    await page.goto(origin, { waitUntil: 'domcontentloaded' })
    await page.locator('#reaction:enabled').waitFor()
    assert.equal(await page.locator('.stop-card:disabled').count(), 6)
    const earlyMenu = page.locator('.topnav .icon')
    if (await earlyMenu.isVisible()) await earlyMenu.click()
    assert.equal(await page.locator('#nav-links a:visible').count(), 5)
    await page.locator('#nav-links a').last().focus()
    if (page.viewportSize().width === 320) {
      await page.getByText(/Pass en cours de chargement/).waitFor({ timeout: 7000 })
      assert(await page.locator('#reaction').isEnabled())
    }
  } finally {
    release()
  }
  await page.locator('.btn-signup:enabled').waitFor()
  assert(await page.locator('#nav-links a:focus').isVisible())
  assert.match(await page.locator('#signup-demo').innerText(), /sans envoi/)
}

async function checkFeatureRecovery(page, questions) {
  await page.route('**/modal.js', route => route.fulfill({ status: 503 }))
  await page.goto(origin + '/?direct#etape-boston')
  assert.equal(await page.locator('#nav-links [aria-current=location]').getAttribute('href'), '#evenement')
  assert(await page.locator('#stage-notice').isHidden())
  assert.match(await page.locator('.btn-signup').innerText(), /Boston/i)
  assert.equal(await page.locator('.stop-card:disabled').count(), 6)
  assert(await page.locator('#reaction').isEnabled())
  assert.match(await page.locator('#signup-demo').innerText(), /indisponible/)
  assert.equal(await page.locator('.hero-stage__cities a').count(), 6)
  assert(await page.locator('#print-tour').isVisible())
  await page.locator('#tour-share summary').click()
  assert.equal(await page.locator('#tour-url').inputValue(), origin + '/#etape-boston')
  assert(await page.locator('#tour-share .copy-stage').isVisible())
  assert(await page.locator('#tour-pass').isHidden())
  await page.locator('#tour-share .poster[download="gameon-etape-boston.png"]').waitFor()

  if (await questions.isHidden()) await page.locator('.topnav .icon').click()
  await questions.click()
  assert(page.url().endsWith('#questions'))
  await page.locator('#nav-links [href="#questions"][aria-current=location]').waitFor({ state: 'attached' })
  await page.goto(origin + '/?direct#etape-%ZZ')
  await page.locator('#stage-notice').waitFor()
  const challenge = page.locator('#nav-links [href="#arcade"]')
  if (await challenge.isHidden()) await page.locator('.topnav .icon').click()
  await challenge.click()
  await page.locator('#arcade:focus').waitFor()
  await page.locator('#stage-notice').waitFor({ state: 'hidden' })
  assert.equal(await challenge.getAttribute('aria-current'), 'location')
  const retryPass = page.getByRole('button', { name: 'Réessayer · Pass' })
  await retryPass.press('Enter')
  await page.getByText('Pass indisponible.').waitFor()
  await page.unroute('**/modal.js')
  const reaction = await page.locator('#reaction').elementHandle()
  await retryPass.press('Enter')
  await page.locator('.btn-signup:focus').waitFor()
  assert(await reaction.evaluate(el => el.isConnected))
  assert.equal(await page.locator('.stop-card:enabled').count(), 6)
  assert.match(await page.locator('#signup-demo').innerText(), /sans envoi/)
  // The reverse outage must not prevent a visitor creating the pass.
  await page.route('**/programme.js', route => route.fulfill({ status: 503 }))
  await page.goto(origin + '/?pass-only#etape-boston')
  assert(await page.locator('#tour-share').isHidden())
  const retryProgramme = page.getByRole('button', { name: 'Réessayer · Partage des étapes' })
  await retryProgramme.waitFor()
  assert(await page.locator('#print-tour').isVisible())
  await page.unroute('**/programme.js')
  await page.locator('.btn-signup').click()
  await page.locator('#fill-example').click()
  await page.locator('label[for=checkbox1]').click()
  await page.locator('input[type=submit]').click()
  await page.locator('#print-pass').waitFor()
  assert.equal(await page.locator('#stage-url').inputValue(), origin + '/#etape-boston')
  await page.keyboard.press('Escape')
  await retryProgramme.press('Enter')
  await page.locator('#tour-share summary:focus').waitFor()
  await page.keyboard.press('Enter')
  await page.locator('#tour-share .poster[download="gameon-etape-boston.png"]').waitFor()
  assert.equal(await page.locator('#tour-city option').count(), 6)
  assert.equal(await page.locator('.hero-stage__cities a').count(), 6)
  assert.equal(await page.locator('#tour-url').inputValue(), origin + '/#etape-boston')
  assert.equal(await page.locator('.copy-stage').count(), 2)
  await page.route('**/bg_img.webp', route => route.abort(), { times: 1 })
  await page.route('**/warmup.js', route => route.fulfill({ status: 503 }))
  await page.reload()
  assert.equal(await page.locator('.hero-stage__cities a:visible').count(), 6)
  assert(await page.locator('#reaction').isDisabled())
  assert.equal(await page.locator('.stop-card:enabled').count(), 6)
  assert.match(await page.locator('#reaction-status').innerText(), /indisponible/)
  // Exercise an element that really transitions, then restore the run's preference.
  const transition = () => page.locator('.btn-signup').first().evaluate(el =>
    getComputedStyle(el).transitionDuration.split(',').some(time => parseFloat(time) > 0))
  assert.equal(await transition(), motion)
  await page.emulateMedia({ reducedMotion: motion ? 'reduce' : 'no-preference' })
  assert.equal(await transition(), !motion)
  await page.emulateMedia({ reducedMotion: motion ? 'no-preference' : 'reduce' })
  await page.locator('.stop-card[data-location="Boston"]').click()
  await page.locator('#fill-example').click()
  await page.locator('label[for=checkbox1]').click()
  await page.locator('input[type=submit]').click()
  const retryInPass = page.getByRole('button', { name: /Réessayer le défi sans fermer/ })
  await retryInPass.press('Enter')
  await page.locator('#pass-arcade .feature-retry:focus:not([aria-disabled])').waitFor()
  await page.locator('#back-to-pass').click()
  await page.unroute('**/warmup.js')
  await retryInPass.press('Enter')
  await page.locator('#pass-arcade #reaction:focus').waitFor()
  await page.locator('#back-to-pass').click()
  assert.equal(await page.locator('#ticket-city').textContent(), 'Boston')
  await page.locator('#play-pass:focus').waitFor()
  await page.locator('.btn-close').click()
  await page.route('**/warmup.js', route => route.fulfill({ status: 503 }), { times: 1 })
  await page.reload()
  await page.locator('#arcade .feature-retry').waitFor()
  const signup = await page.locator('.btn-signup').elementHandle()
  await page.getByRole('button', { name: 'Réessayer · Défi' }).press('Enter')
  await page.locator('#reaction:focus').waitFor()
  assert(await signup.evaluate(el => el.isConnected))
  assert.match(await page.locator('#reaction-status').innerText(), /première manche/)
}

async function checkProgramme(page, { questions, publicLink, poster }) {
  // Check real navigation timing before installing the reaction game's fake clock.
  await checkProgrammeHistory(page)
  await page.goto(origin + '/#format')
  await page.locator('#try-pass:enabled').press('Enter')
  await page.locator('#location1:focus').waitFor()
  assert.equal(await page.locator('#first').inputValue(), 'Camille')
  assert.equal(await page.locator('#quantity').inputValue(), '0')
  await page.keyboard.press('Space')
  assert(await page.locator('#location1').isChecked())
  assert.equal(await page.locator('form input[type=checkbox]:checked').count(), 0)
  const direction = selector => page.locator(selector).evaluate(el => getComputedStyle(el).direction)
  await page.locator('#first').fill('ليلى (Léa)')
  await page.locator('#last').fill('منصور')
  assert.equal(await direction('#first'), 'rtl')
  assert.equal(await direction('#last'), 'rtl')
  await page.locator('label[for=checkbox1]').click()
  await page.locator('input[type=submit]').click()
  assert.equal(await direction('#ticket-name'), 'rtl')
  assert.equal(await page.locator('#ticket-name').textContent(), 'ليلى (Léa) منصور')
  assert.equal(await direction('#ticket-venue'), 'ltr')
  await page.keyboard.press('Escape')
  await page.locator('#try-pass:focus').waitFor()
  await page.locator('.btn-signup').click()
  assert.equal(await page.locator('#first').inputValue(), '')
  assert.match(await page.locator('#dialog-title').textContent(), /Inscription/)
  await page.keyboard.press('Escape')
  await page.goto(origin + '/?source=test')
  const skip = page.locator('.skip-link')
  await skip.waitFor({ state: 'attached' })
  // WebKit on Windows omits anchors from the default Tab sequence.
  if (engine === 'webkit') await skip.focus()
  else await page.keyboard.press('Tab')
  await page.locator('.skip-link:focus').waitFor()
  await page.keyboard.press('Enter')
  await page.locator('main:focus').waitFor()
  await page.locator('#tour-share summary').click()

  assert.equal(await publicLink.inputValue(), origin + '/#etape-new-york')
  await page.locator('#tour-city').selectOption('Boston')
  assert.equal(await publicLink.inputValue(), origin + '/#etape-boston')
  assert.equal(page.url(), origin + '/?source=test#top')
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: value => new Promise(resolve => {
        window.copied = value
        window.completeCopy = resolve
      }) },
    })
  })
  await page.locator('#tour-share .copy-stage').press('Enter')
  assert.equal(await page.evaluate(() => window.copied), origin + '/#etape-boston')
  await page.locator('#tour-city').selectOption('Seattle')
  await page.evaluate(() => window.completeCopy())
  assert.equal(await page.locator('#tour-share .copy-stage + span').textContent(), '')
  await page.locator('#tour-city').selectOption('Boston')
  await page.evaluate(() => { navigator.clipboard.writeText = async value => { window.copied = value } })
  await page.locator('#tour-share .copy-stage').click()
  await page.getByText('Lien copié.').waitFor()
  assert(await page.locator('dialog').isHidden())
  assert.match(await page.locator('#tour-summary').innerText(), /Boston.*Seaport/)

  await poster.waitFor()
  await page.evaluate(() => document.fonts.ready)
  assert(await page.locator('.hero-headline').evaluate(title =>
    title.offsetHeight < 3.5 * parseFloat(getComputedStyle(title).fontSize)),
  'The poster headline and controller should fit in two lines at normal text size')
  const dimensions = await poster.locator('img').evaluate(async image => {
    await image.decode()
    return [image.naturalWidth, image.naturalHeight]
  })
  assert.deepEqual(dimensions, [1080, 1350])
  const displayed = await poster.locator('img').boundingBox()
  assert(displayed.width >= 200 && Math.abs(displayed.height - displayed.width * 1.25) < 1)
  const larger = await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  assert(await page.locator('.tour-kit').evaluate(panel => panel.scrollWidth <= panel.clientWidth))
  await larger.evaluate(style => style.remove())
  assert.equal(await poster.getAttribute('download'), 'gameon-etape-boston.png')
  if (engine === 'chromium') {
    const pendingDownload = page.waitForEvent('download')
    await poster.click()
    const download = await pendingDownload
    assert.equal(download.suggestedFilename(), 'gameon-etape-boston.png')
    assert.equal(require('node:fs').readFileSync(await download.path()).toString('base64'),
      (await poster.getAttribute('href')).split(',')[1])
  }
  // A blocked or empty PNG must never leave the old city downloadable.
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(() => {
    window.encode = HTMLCanvasElement.prototype.toDataURL
    HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
  })
  await page.locator('#tour-city').selectOption('Portland')
  assert(await poster.isHidden())
  assert.equal(await poster.getAttribute('href'), null)
  assert.equal(await publicLink.inputValue(), origin + '/#etape-portland')
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toDataURL = () => { throw new DOMException('Denied', 'SecurityError') }
  })
  await page.locator('#tour-city').selectOption('Chicago')
  await page.getByText(/Affiche indisponible/).waitFor()
  assert.equal(await publicLink.inputValue(), origin + '/#etape-chicago')
  await page.evaluate(() => { HTMLCanvasElement.prototype.toDataURL = window.encode })
  await page.locator('#tour-share summary').click()
  await page.locator('#tour-share summary').click()
  await page.locator('#tour-share .poster[download="gameon-etape-chicago.png"]').waitFor()
  assert.equal(await page.getByText(/Affiche indisponible/).count(), 0)
  // Each public city should be encoded at most once after fonts settle.
  await page.evaluate(() => document.fonts.ready)
  const encodes = await page.evaluate(() => {
    const city = document.querySelector('#tour-city')
    const original = HTMLCanvasElement.prototype.toDataURL
    let count = 0
    HTMLCanvasElement.prototype.toDataURL = function (...args) {
      count++
      return original.apply(this, args)
    }
    try {
      for (let i = 0; i < 2; i++) {
        for (const option of city.options) {
          city.value = option.value
          city.dispatchEvent(new Event('change'))
        }
      }
      city.value = 'Boston'
      city.dispatchEvent(new Event('change'))
    } finally {
      HTMLCanvasElement.prototype.toDataURL = original
    }
    return count
  })
  assert(encodes <= 6)
  await audit(page, 'Programme')
  await page.locator('#tour-share summary').click()
  const menu = page.locator('.topnav .icon')
  if (await menu.isVisible()) {
    await menu.click()
    await questions.focus()
    await page.keyboard.press('Escape')
    await page.locator('.topnav .icon:focus').waitFor()
    assert(await questions.isHidden())
    await menu.click()
    await page.setViewportSize({ width: 1100, height: 820 })
    await page.locator('.topnav .icon[aria-expanded=false]').waitFor({ state: 'attached' })
    assert(await questions.isVisible())
    await page.setViewportSize({ width: 320, height: 820 })
    await questions.waitFor({ state: 'hidden' })
  }
  const spacing = await page.addStyleTag({ content:
    'html{font-size:150%!important} *{letter-spacing:.12em!important;line-height:1.5!important;word-spacing:.16em!important}' })
  await page.waitForFunction(() => getComputedStyle(document.documentElement).fontSize === '24px')
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  if (page.viewportSize().width === 1366) {
    await page.setViewportSize({ width: 1051, height: 820 })
    // Wrapped links must leave space for the keyboard outline on both rows.
    assert(await page.locator('#nav-links a').evaluateAll(links => links.every(link => {
      const header = link.closest('header').getBoundingClientRect()
      const box = link.getBoundingClientRect()
      return box.height >= 44 && box.top >= header.top + 4 && box.bottom <= header.bottom - 4
    })))
    await page.setViewportSize({ width: 1366, height: 820 })
  }
  await spacing.evaluate(el => el.remove())
  await page.locator('#print-tour').focus()
  await page.locator('#print-tour').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const tourPosition = await page.evaluate(() => scrollY)
  await checkPaper(page, 'programme')
  assert.equal(await page.evaluate(() => scrollY), tourPosition)
  await page.emulateMedia({ media: 'print' })
  assert.equal(await page.locator('.stop-card:visible').count(), 6)
  assert(await page.locator('#edition').isVisible())
  assert(await page.locator('#print-tour').isHidden())
  assert(await page.locator('#arcade').isHidden())
  await page.emulateMedia({ media: 'screen' })
  assert(await page.locator('#print-tour').isVisible())
}

async function captureScore(page, save, filename) {
  const pending = page.waitForEvent('download')
  const drawn = await save.evaluate(button => {
    const labels = []
    const original = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      labels.push(text)
      return original.call(this, text, ...args)
    }
    try { button.click() } finally { CanvasRenderingContext2D.prototype.fillText = original }
    return labels
  })
  const file = await pending
  assert.equal(file.suggestedFilename(), filename)
  const png = require('node:fs').readFileSync(await file.path())
  assert.equal(png.toString('ascii', 1, 4), 'PNG')
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1350])
  return drawn
}

async function checkDuel(page, play) {
  const sound = page.locator('#reaction-sound')
  assert.equal(await sound.isVisible(), await page.evaluate(() => Boolean(window.AudioContext)))
  assert(!(await sound.isChecked()))
  const checkTone = page.viewportSize().width === 320 && await enableOfflineSound(page, sound)
  await play.focus()
  await play.press('Control+Enter')
  await play.press('Control+Space')
  await play.press('Shift+Space')
  await play.press('Shift+Enter')
  assert.equal(await play.getAttribute('data-phase'), null)
  await audit(page, 'Échauffement')
  const enlarge = () => page.addStyleTag({ content:
    'html{font-size:200%!important} *{letter-spacing:.12em!important;line-height:1.5!important;word-spacing:.16em!important}' })
  const enlarged = await enlarge()
  const targetSize = () => play.evaluate(el => [el.offsetWidth, el.scrollWidth, el.offsetHeight])
  const initialSize = await targetSize()
  assert.equal(initialSize[0], initialSize[1])
  await play.press('Enter')
  assert.equal(await play.getAttribute('data-phase'), 'waiting')
  assert.deepEqual(await targetSize(), initialSize)
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await play.press('Escape')
  assert.deepEqual(await targetSize(), initialSize)
  await enlarged.evaluate(el => el.remove())
  assert.equal(await play.getAttribute('data-phase'), 'idle')
  assert(await play.evaluate(el => el.matches(':focus')))
  await page.keyboard.press('Space')
  await page.keyboard.press('Space')
  assert.match(await page.locator('#reaction-status').innerText(), /Trop tôt/)
  await play.click()
  // Keep the bottom edge in view while scrolling the signal itself away.
  await play.evaluate(el => scrollBy({ top: el.getBoundingClientRect().bottom - 5, behavior: 'instant' }))
  await page.getByText(/Manche interrompue/).waitFor()
  await play.press('Enter')
  assert.equal(await play.getAttribute('data-phase'), 'waiting')
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
  await page.getByText(/Manche interrompue/).waitFor()
  assert.equal(await play.getAttribute('data-phase'), 'idle')
  await play.press('Enter')
  assert.equal(await play.getAttribute('data-phase'), 'waiting')
  assert(await play.evaluate(el => el.matches(':focus')))
  await page.emulateMedia({ forcedColors: 'active' })
  const background = () => play.evaluate(el => getComputedStyle(el).backgroundColor)
  const waitingColor = await background()
  const bounds = await play.boundingBox()
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
  await page.mouse.down()
  // This real hold includes a random delay of up to four seconds and a paint.
  await page.locator('#reaction[data-phase=ready]').waitFor({ timeout: 8000 })
  assert.notEqual(await background(), waitingColor)
  assert.deepEqual(await play.boundingBox(), bounds)
  await page.mouse.up()
  await page.emulateMedia({ forcedColors: 'none' })
  assert.match(await page.locator('#reaction-status').innerText(), /Trop tôt/)
  assert.equal(await page.locator('#reaction-scores li:not([aria-hidden])').count(), 0)
  if (checkTone) await checkTone()
  const roundTop = () => play.evaluate(button =>
    button.getBoundingClientRect().top - button.closest('#arcade').getBoundingClientRect().top)
  const startTop = await roundTop()
  assert.equal(await page.locator('#reaction-scores li:empty').count(), 3)
  // Advance only this tab's clock, leaving the random delay intact.
  await page.clock.install()
  if (engine === 'chromium') {
    await play.press('Enter')
    await page.clock.fastForward(4100)
    await page.clock.runFor(40)
    assert.equal(await play.getAttribute('data-phase'), 'ready')
    await page.pdf({ format: 'A4' })
    assert.equal(await play.getAttribute('data-phase'), 'idle')
    assert.match(await page.locator('#reaction-status').innerText(), /Manche interrompue/)
    assert.equal(await page.locator('#reaction-scores li:empty').count(), 3)
  }
  for (let i = 0; i < 3; i++) {
    await play.press('Enter')
    await page.clock.fastForward(4100)
    await page.clock.runFor(40)
    assert.equal(await play.getAttribute('data-phase'), 'ready')
    await play.press('Space')
    assert(Math.abs(await roundTop() - startTop) < 1)
    assert.equal(await page.locator('#reaction-scores li:empty').count(), 2 - i)
  }
  assert.equal(await page.locator('#reaction-scores li:not([aria-hidden])').count(), 3)
  if (page.viewportSize().width === 320) {
    const scoreStyle = await enlarge()
    const rows = await page.locator('#reaction-scores li').evaluateAll(items =>
      items.map(item => item.offsetTop))
    assert.equal(new Set(rows).size, 3)
    await scoreStyle.evaluate(el => el.remove())
  }
  assert(await page.locator('#solo-help').isVisible())
  assert.equal(await page.locator('#reaction-scores [data-median]').innerText(), await play.getAttribute('data-result'))
  assert.equal(await page.locator('#reaction-scores [aria-describedby=median-cue]').count(), 1)
  assert(await page.locator('#reaction-scores li').evaluateAll(rows => rows.every(row =>
    getComputedStyle(row, '::after').backgroundImage.includes('linear-gradient'))))
  assert.match(await page.locator('#reaction-best').innerText(), /Meilleure médiane/)
  const solo = page.getByRole('button', { name: 'Série en PNG ↓' })
  await solo.waitFor()
  if (engine === 'chromium') {
    const times = await page.locator('#reaction-scores li').allTextContents()
    const drawn = await captureScore(page, solo, 'gameon-serie.png')
    const fastest = Math.min(...times.map(value => parseInt(value, 10)))
    assert.deepEqual(drawn.filter(label => /^\d+ ms$/.test(label)), [await play.getAttribute('data-result'), ...times])
    assert(drawn.includes('MEILLEUR TEMPS  /  ' + fastest + ' ms'))
  }
  await page.locator('#duel').press('Enter')
  assert(await page.locator('#save-score').isHidden())
  assert.equal(await play.getAttribute('data-phase'), 'idle')
  assert(await play.evaluate(el => el.matches(':focus')))
  assert(await page.locator('#duel-target').isVisible())
  await page.getByText('Annuler le défi').press('Enter')
  assert(await solo.isVisible())
  assert.equal(await page.locator('#reaction-scores li:not([aria-hidden])').count(), 3)
  assert(await page.locator('#solo-help').isVisible())
  assert.equal(await page.locator('#reaction-scores [data-median]').innerText(), await play.getAttribute('data-result'))
  assert.equal(await page.locator('#reaction-scores [aria-describedby=median-cue]').count(), 1)
  assert(await page.locator('#reaction-scores li').evaluateAll(rows => rows.every(row =>
    getComputedStyle(row, '::after').backgroundImage.includes('linear-gradient'))))
  assert(await play.evaluate(el => el.matches(':focus')))
  await page.getByText('Défier un ami sur cet écran').click()
  assert(await page.locator('#duel-target').isVisible())
  for (let i = 0; i < 3; i++) {
    await play.press('Space')
    await page.clock.fastForward(4100)
    await page.clock.runFor(40)
    await play.press('Enter')
    if (i === 1) {
      assert.match(await page.locator('#reaction-status').innerText(), /2 sur 3\s+\S/)
      assert(await page.locator('#save-score').isHidden())
      assert(await page.locator('#reaction-best').isHidden())
      assert(await page.locator('#duel-target').isVisible())
    }
  }
  assert.match(await page.locator('#reaction-status').innerText(), /Médianes · J1 .*J2/)
  assert(await page.locator('#duel-target').isHidden())
  const previousOutcome = await page.locator('#reaction-status').innerText()
  const scoreboard = page.locator('#duel-scores')
  assert(await scoreboard.isVisible())
  assert(await page.locator('#reaction-scores').isHidden())
  assert(await page.locator('#solo-help').isHidden())
  assert(await scoreboard.evaluate(table => table.scrollWidth <= table.clientWidth))
  await play.press('Enter')
  assert(await scoreboard.isHidden())
  assert(await page.locator('#save-score').isHidden())
  assert.equal(await play.getAttribute('data-result'), null)
  await page.getByText('Annuler la reprise').press('Enter')
  assert(await play.evaluate(el => el.matches(':focus')))
  assert(await scoreboard.isVisible())
  assert.equal(await page.locator('#reaction-status').innerText(), 'Reprise annulée · ' + previousOutcome)
  assert((await page.locator('#duel').innerText()).includes(await scoreboard.locator('tfoot td').last().innerText()))
  await page.emulateMedia({ forcedColors: 'active' })
  assert(await scoreboard.locator('td').evaluateAll(cells => cells.every(cell => {
    const bar = getComputedStyle(cell, '::after')
    return bar.display !== 'none' && bar.backgroundImage.includes('linear-gradient')
  })))
  await page.emulateMedia({ forcedColors: 'none' })
  const bars = await scoreboard.locator('td').evaluateAll(cells => cells.map(cell => ({
    elapsed: Number(cell.textContent),
    percent: parseFloat(cell.style.getPropertyValue('--elapsed')),
    visible: getComputedStyle(cell, '::after').backgroundImage.includes('linear-gradient'),
  })))
  const scale = Math.max(1, ...bars.map(bar => bar.elapsed))
  assert(bars.every(bar => bar.visible && Math.abs(bar.percent - bar.elapsed * 100 / scale) < .001))
  assert.equal(await scoreboard.locator('td[aria-describedby=median-cue]').count(), 2)
  const medians = await scoreboard.locator('tfoot td').allTextContents()
  assert(await page.locator('#median-help').isVisible())
  const save = page.getByRole('button', { name: 'Duel en PNG ↓' })
  assert(await save.isVisible())
  const outcome = await page.locator('#reaction-status').innerText()
  await save.evaluate(button => {
    const original = HTMLCanvasElement.prototype.toDataURL
    HTMLCanvasElement.prototype.toDataURL = () => { throw new DOMException('Denied', 'SecurityError') }
    try { button.click() } finally { HTMLCanvasElement.prototype.toDataURL = original }
  })
  assert((await page.locator('#reaction-status').innerText()).startsWith(outcome))
  await page.getByText(/Export PNG indisponible/).last().waitFor()
  assert.deepEqual(await scoreboard.locator('tfoot td').allTextContents(), medians)
  if (engine === 'chromium') {
    const drawn = await captureScore(page, save, 'gameon-duel.png')
    assert.equal(await page.locator('#reaction-status').innerText(), outcome)
    const [one, two] = medians.map(Number)
    const gap = Math.abs(one - two)
    assert(drawn.includes(gap ? (one < two ? 'J1' : 'J2') + ' gagne !' : 'Égalité !'))
    assert(drawn.includes(gap ? gap + ' ms d’avance' : 'Même médiane'))
    assert.deepEqual(drawn.filter(label => label.endsWith(' ms')).sort(),
      bars.map(bar => bar.elapsed + ' ms').sort())
  }
  for (const [index, median] of medians.entries()) {
    const marked = scoreboard.locator('tbody td[data-median=true]:nth-child(' + (index + 2) + ')')
    assert.deepEqual(await marked.allTextContents(), [median])
  }
  assert.equal(await play.getAttribute('data-result'), 'J1 ' + medians[0] + ' ms · J2 ' + medians[1] + ' ms')
}

async function checkPassEditing(page, { play, submit, showArcade, ticketArcade, url }) {
  await page.locator('.stop-card[data-location="New York"]').click()
  assert.deepEqual(await page.locator('.city-option small').allTextContents(),
    await page.locator('.stop-card').evaluateAll(cards => cards.map(card =>
      card.querySelector('.stop-card__meta').textContent.split(' · ')[0])))
  assert.equal(await page.getByRole('radio', { name: /New York.*14 au 16 nov/ }).count(), 1)
  await page.emulateMedia({ forcedColors: 'active' })
  const thickness = await page.locator('.city-option label').evaluateAll(labels =>
    labels.map(label => parseFloat(getComputedStyle(label, '::before').borderTopWidth)))
  assert(thickness[0] > thickness[1])
  await page.emulateMedia({ forcedColors: 'none' })
  await page.mouse.click(2, 2)
  assert(await page.locator('dialog').isVisible())
  await page.locator('#location1').press('ArrowRight')
  assert.match(await page.locator('#stop-summary').innerText(), /San Francisco.*Fort Mason.*Tournoi en duo/)
  await page.locator('#location2').press('ArrowLeft')

  await submit.click()
  assert(await page.locator('#first').evaluate(el => el.matches(':focus')))
  assert.equal(await page.locator('.issue-links button').count(), 6)
  await audit(page, 'Erreurs de saisie')
  const largeType = await page.addStyleTag({ content: 'html{font-size:200%!important}' })
  const groups = page.locator('.city-radios:visible')
  await groups.first().waitFor()
  assert(await groups.evaluateAll(nodes => nodes.every(node => node.scrollWidth <= node.clientWidth)))
  await largeType.evaluate(el => {
    el.textContent += '*{letter-spacing:.12em!important;line-height:1.5!important;word-spacing:.16em!important}'
  })
  assert(await page.locator('#birthdate').evaluate(date =>
    date.getBoundingClientRect().width === date.closest('.form-grid-2').getBoundingClientRect().width))
  assert(await page.locator('.form-grid-2').evaluateAll(rows => rows.length &&
    rows.every(row => row.scrollWidth <= row.clientWidth + 1)))
  await largeType.evaluate(el => el.remove())
  await page.locator('#first').fill('Ada')
  await page.locator('#fill-example').click()
  assert.equal(await page.locator('#email').inputValue(), 'camille.laurent@example.org')
  assert.equal(await page.locator('.issue-links button').count(), 1)
  assert(await page.locator('#checkbox1').evaluate(el => !el.checked && el.matches(':focus')))
  assert(!(await page.locator('#checkbox2').isChecked()))
  await page.emulateMedia({ media: 'print' })
  assert(await page.locator('dialog').isHidden())
  assert.equal(await page.locator('.stop-card:visible').count(), 6)
  await page.emulateMedia({ media: 'screen' })
  assert.equal(await page.locator('#email').inputValue(), 'camille.laurent@example.org')
  await page.mouse.click(2, 2)
  assert(await page.locator('dialog').isVisible())
  assert.equal(await page.locator('#first').inputValue(), 'Ada')
  await page.locator('label[for=checkbox1]').click()
  await submit.click()
  assert.equal(await page.locator('.dialog-body').evaluate(el => el.scrollTop), 0)
  assert.match(await page.locator('#ticket-venue').innerText(), /Pier 57/)
  assert.equal(await page.locator('#dialog-title').innerText(), 'Pass · New York')
  assert(await page.getByRole('button', { name: 'Effacer le pass et fermer' }).isVisible())


  assert(!(await showArcade.isChecked()))
  assert(await ticketArcade.isHidden())
  await showArcade.check()
  assert.match(await ticketArcade.innerText(), /J1 .* ms · J2 .* ms/)
  await audit(page, 'Pass')
  await page.mouse.click(2, 2)
  assert(await page.locator('#ticket-name').isVisible())
  assert(await page.getByRole('button', { name: 'Fermer et effacer le pass' }).isVisible())
  await page.locator('#edit-pass').click()
  assert.equal(await page.locator('#dialog-title').innerText(), 'Modifier mon pass')
  assert.equal(await page.locator('.close').getAttribute('aria-label'), 'Effacer le pass et fermer')
  assert.equal(await submit.inputValue(), 'Mettre à jour le pass')
  await page.locator('label[for=location5]').click()
  await submit.click()
  assert.equal(await page.locator('#dialog-title').innerText(), 'Pass · Boston')
  assert.match(await page.locator('#ticket-venue').innerText(), /Seaport/)
  assert.match(await page.locator('#ticket-stage').innerText(), /05.*2026/)
  await page.locator('.success-message .stage-link summary').click()

  const ticketPoster = page.locator('.success-message .poster')
  await ticketPoster.waitFor()
  assert.equal(await ticketPoster.getAttribute('download'), 'gameon-etape-boston.png')
  if (engine === 'chromium') {
    // The public graphic must be identical when a name and a score are present.
    assert(await page.evaluate(() => {
      const [tour, pass] = document.querySelectorAll('.poster')
      return tour.href.startsWith('data:image/png') && tour.href === pass.href
    }))
  }
  const copyStage = page.locator('.success-message .copy-stage')
  await page.evaluate(() => { window.copied = null })
  await copyStage.click()
  assert.equal(await page.evaluate(() => window.copied), origin + '/#etape-boston')
  await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('denied') } })
  await copyStage.press('Enter')
  await page.locator('#stage-url:focus').waitFor()
  assert.equal(await url.inputValue(), origin + '/#etape-boston')
  await page.waitForFunction(() => {
    const field = document.querySelector('#stage-url')
    return field.selectionStart === 0 && field.selectionEnd === field.value.length
  })
  await page.emulateMedia({ media: 'print' })
  assert(await page.locator('#ticket-name').isVisible())
  assert(await page.locator('.success-ticket .success-badge').isVisible())
  assert(await page.locator('.success-ticket').evaluate(ticket => {
    const bounds = ticket.getBoundingClientRect()
    const badge = ticket.querySelector('.success-badge').getBoundingClientRect()
    return badge.bottom <= bounds.bottom && badge.top >= bounds.top &&
      getComputedStyle(ticket).backgroundColor === 'rgb(255, 255, 255)'
  }))
  assert(await url.isHidden())
  assert(await page.locator('#ticket-qty').isHidden())
  assert(await page.locator('#email').isHidden())
  assert(await page.locator('.hero-section').isHidden())
  await checkPaper(page, 'pass')
  await page.emulateMedia({ media: 'screen' })
  await page.locator('#hide-name').check()
  assert.equal(await page.locator('#ticket-name').textContent(), '')
  assert(await page.locator('#ticket-qty').isHidden())
  assert(await page.locator('#ticket-reminder').isHidden())
  await page.locator('#edit-pass').click()
  const cancelEdit = page.locator('#cancel-edit')
  const formValues = () => page.locator('#reservation input:not([type=submit])').evaluateAll(inputs =>
    inputs.map(input => [input.value, input.checked]))
  const saved = await formValues()
  await page.locator('#first').fill('Nora')
  await page.locator('#email').fill('invalide')
  await page.locator('label[for=location1]').click()
  await page.locator('label[for=checkbox1]').click()
  await page.locator('label[for=checkbox2]').click()
  await submit.click()
  await page.locator('.form-issues').waitFor()
  await cancelEdit.press('Enter')
  await page.locator('#edit-pass:focus').waitFor()
  assert.equal(await page.locator('#dialog-title').innerText(), 'Pass · Boston')
  assert(await page.locator('#ticket-name').isHidden())
  assert(await ticketArcade.isVisible())
  assert.equal(await url.inputValue(), origin + '/#etape-boston')
  await page.locator('#edit-pass').click()
  assert.deepEqual(await formValues(), saved)
  await page.locator('#first').fill('Lucie')
  await page.keyboard.down('Escape')
  await page.keyboard.down('Escape')
  await page.keyboard.up('Escape')
  await page.locator('#edit-pass:focus').waitFor()
  assert.equal(await page.locator('#dialog-title').innerText(), 'Pass · Boston')
  assert(await page.locator('#ticket-name').isHidden())
  assert(await ticketArcade.isVisible())
  await page.locator('#edit-pass').press('Enter')
  assert.deepEqual(await formValues(), saved)
  assert(await page.locator('.form-issues').isHidden())
  assert.equal(await page.locator('#first').inputValue(), 'Ada')
  await submit.click()
  assert(await page.locator('#ticket-name').isHidden())
  await page.emulateMedia({ media: 'print' })
  assert(await page.locator('#ticket-name').isHidden())
  assert(await ticketArcade.isVisible())
  assert(await showArcade.isHidden())
  assert(await page.locator('#ticket-venue').isVisible())
  await checkPaper(page, 'anonymous pass')
  await page.emulateMedia({ media: 'screen' })
  await page.locator('#hide-name').uncheck()
  assert.match(await page.locator('#ticket-name').innerText(), /^Ada /)
  assert.equal(await page.locator('#ticket-name').evaluate(el => getComputedStyle(el).direction), 'ltr')
  assert(await page.locator('#ticket-qty').isVisible())
  await page.locator('#play-pass').click()
  await page.locator('#back-to-pass').click()
  assert(await showArcade.isChecked())
  await page.locator('#play-pass').click()
  // Simulate a different pair finishing with exactly the same medians.
  await play.evaluate(el => { el.dataset.series = String(Number(el.dataset.series) + 1) })
  await page.locator('#back-to-pass').click()
  assert(!(await showArcade.isChecked()))
  assert(await ticketArcade.isHidden())
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('#ticket-name').textContent)
}

async function checkPassChallenge(page, { play, submit, showArcade, ticketArcade, url }) {
  await page.locator('#clear-times').press('Enter')
  await page.locator('#reaction:focus').waitFor()
  assert.equal(await play.getAttribute('data-result'), null)
  assert(await page.locator('#duel-scores').isHidden())
  assert(await page.locator('#save-score').isHidden())
  assert(await page.locator('#reaction-best').isHidden())
  await page.locator('.stop-card').first().click()
  await page.locator('#fill-example').click()
  assert(!(await showArcade.isChecked()))
  assert.equal(await ticketArcade.textContent(), '')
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
  assert.equal(await count.getAttribute('aria-describedby'), 'quantity-hint quantity-error')
  assert(await page.locator('.location-group #stop-summary').isVisible())
  assert(await page.locator('dialog').evaluate(el => el.scrollWidth === el.clientWidth))
  if (await date.evaluate(el => el.type === 'text')) {
    assert(await page.locator('#birthdate-hint').isVisible())
    for (const invalid of ['2025-02-29', '29/02/2025', '12/31/2001', '01/01/0000']) {
      await date.fill(invalid)
      assert.match(await page.locator('#birthdate-error').innerText(), /date valide/)
    }
    await date.fill('31/12/2099')
    assert.match(await page.locator('#birthdate-error').innerText(), /futur/)
    await date.fill('29/02/2000')
    assert(await page.locator('#birthdate-error').isHidden())
  }
  await date.fill('2000-02-29')
  const surname = page.locator('#last')
  for (const invalid of ['E\u0301', 'A\u200b', 'A\u3164', 'A\u2800', '\u200b\u200e', '👩‍🎨']) {
    await surname.fill(invalid)
    assert.match(await page.locator('#last-error').innerText(), /deux caractères visibles/)
  }
  for (const valid of ['Li', '王芳', 'آن', 'O’Neil', 'E\u0300ve']) {
    await surname.fill(valid)
    assert(await page.locator('#last-error').isHidden())
  }
  for (const invalid of ['-1', '100']) {
    await count.fill(invalid)
    assert.match(await page.locator('#quantity-error').innerText(), /0 et 99/)
  }
  await count.fill('99')
  await submit.click()
  assert(await page.locator('#arcade-choice').isHidden())
  // A repeated trip through the challenge must never dismiss the pass.
  // Check the whole target and the three score slots on short screens.
  const viewport = page.viewportSize()
  if (viewport.width === 320) {
    for (const [width, height] of [[320, 568], [667, 320], [360, 740], [640, 320]]) {
      await page.setViewportSize({ width, height })
      await page.locator('#play-pass').click()
      await play.press('Enter')
      assert(await play.evaluate(el => {
        const area = el.closest('.dialog-body').getBoundingClientRect()
        const button = el.getBoundingClientRect()
        const scores = document.querySelector('#reaction-scores').getBoundingClientRect()
        return button.top >= area.top + 6 && scores.bottom <= area.bottom + 1
      }), 'Keep the signal and scores visible at ' + width)
      await page.keyboard.press('Escape')
      assert(await page.locator('#pass-arcade').isVisible())
      await page.keyboard.press('Escape')
      await page.locator('#play-pass:focus').waitFor()
      assert.equal(await page.locator('#ticket-qty').textContent(), '99')
    }
    await page.setViewportSize(viewport)
  }
  await page.locator('#play-pass').click()
  assert(await page.locator('#ticket-name').isHidden())
  assert(await play.evaluate(el => el.matches(':focus')))
  await play.press('Enter')
  await play.press('Escape')
  assert(await page.locator('#pass-arcade').isVisible())
  for (let round = 0; round < 3; round++) {
    await play.press('Enter')
    await page.clock.fastForward(4100)
    await page.clock.runFor(40)
    await play.press('Space')
  }
  await page.keyboard.press('Escape')
  await page.locator('#play-pass:focus').waitFor()
  assert(await showArcade.isVisible())
  assert(!await showArcade.isChecked())
  await showArcade.check()
  assert.match(await ticketArcade.innerText(), /^\d+ ms$/)
  await page.locator('#play-pass').click()
  await page.locator('#clear-times').click()
  await page.locator('#back-to-pass').click()
  assert(await page.locator('#arcade-choice').isHidden())
  assert.equal(await page.locator('#ticket-arcade').textContent(), '')
  assert.equal(await page.locator('#ticket-qty').innerText(), '99')
  assert.match(await page.locator('#ticket-name').innerText(), /Ève$/)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('#ticket-name').textContent)

  await page.locator('.stop-card').first().click()
  await page.locator('#fill-example').click()
  await page.locator('label[for=checkbox1]').click()
  await submit.click()
  assert(await page.locator('#ticket-name').innerText())
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })))
  assert(await page.locator('dialog').isHidden())
  assert.equal(await page.locator('#ticket-name').textContent(), '')
  assert.equal(await page.locator('#email').inputValue(), '')
  assert.equal(await url.inputValue(), '')
  assert(!await page.locator('#checkbox1').isChecked())
}

async function checkPassPrivacy(page, publicLink) {
  // History traversal can restore input values after a fresh document loads.
  await page.locator('.stop-card').first().click()
  await page.locator('#email').fill('history@example.org')
  assert.equal(await page.locator('#tour-city').inputValue(), 'Boston')
  await page.goto(origin + '/?visit=other')
  await page.goBack()
  await page.waitForFunction(() => document.querySelector('#tour-city')?.value === 'Boston')
  assert.equal(await publicLink.inputValue(), origin + '/#etape-boston')
  assert(!await page.evaluate(() => JSON.stringify(history.state).includes('history@example.org')))
  await page.waitForFunction(() => document.readyState === 'complete' &&
    document.querySelector('#email')?.value === '' && !document.querySelector('dialog').open)
  await page.locator('.stop-card').first().click()
  assert.equal(await page.locator('#email').inputValue(), '')
  await page.keyboard.press('Escape')

  // Close and reopen before the browser delivers the first close event.
  await page.locator('.stop-card').first().click()
  await page.locator('#email').fill('transient@example.org')
  const restored = await page.evaluate(async () => {
    const dialog = document.querySelector('dialog')
    const closed = new Promise(resolve => dialog.addEventListener('close', resolve, { once: true }))
    dialog.close()
    document.querySelectorAll('.stop-card')[1].click()
    const email = document.querySelector('#email').value
    await closed
    return [email, document.querySelector('[name=location]:checked')?.value]
  })
  assert.deepEqual(restored, ['', 'San Francisco'])
  await page.keyboard.press('Escape')

  const cities = page.locator('.hero-stage__cities a')
  assert.equal(await cities.count(), 6)
  await cities.filter({ hasText: 'Boston' }).press('Enter')
  await page.locator('#etape-boston:focus').waitFor()
  assert(await page.locator('dialog').isHidden())
  assert(page.url().endsWith('#etape-boston'))
  await page.waitForFunction(() => document.querySelector('#tour-city').value === 'Boston')
  await page.reload()
  await page.locator('#etape-boston:focus').waitFor()
  await page.keyboard.press('Enter')
  await page.locator('dialog[open]').waitFor()
  assert.equal(await page.locator('[name=location]:checked').inputValue(), 'Boston')
  await page.keyboard.press('Escape')
}

async function checkSharedStages(page, { publicLink, poster, submit, url }) {
  await page.goto(origin + '/#etape-new%2Dyork')
  await page.waitForFunction(() => document.querySelector('#tour-city').value === 'New York')
  assert(await page.locator('#stage-notice').isHidden())
  assert.match(await page.locator('.btn-signup').innerText(), /New York/i)
  assert.equal(await page.locator('#tour-url').inputValue(), origin + '/#etape-new-york')
  // A deliberate choice in the programme overrides the inbound stage
  // only for this pass. A private edit never changes the public poster.
  const share = page.locator('#tour-share')
  if (!await share.evaluate(el => el.open)) await share.locator('summary').click()
  await page.locator('#tour-city').selectOption('San Francisco')
  const kitPass = page.locator('#tour-pass')
  assert.match(await kitPass.innerText(), /San Francisco/)
  await kitPass.press('Enter')
  assert.equal(await page.locator('[name=location]:checked').inputValue(), 'San Francisco')
  await page.locator('[name=location]:checked').press('ArrowRight')
  assert.equal(await page.locator('[name=location]:checked').inputValue(), 'Seattle')
  await page.keyboard.press('Escape')
  await page.locator('#tour-pass:focus').waitFor()
  assert.equal(await page.locator('#tour-url').inputValue(), origin + '/#etape-san-francisco')
  assert.match(await page.locator('.btn-signup').innerText(), /New York/)
  await page.goto(origin + '/#etape-unknown')
  await page.locator('#stage-notice').waitFor()
  await page.waitForFunction(() => !document.querySelector('#tour-url').value)
  assert(await kitPass.isHidden())
  await share.locator('summary').click()
  assert(!await share.evaluate(el => el.open))
  await page.locator('.btn-signup').click()
  assert.equal(await page.locator('[name=location]:checked').count(), 0)
  await page.keyboard.press('Escape')
  await page.locator('#stage-notice a').click()
  await page.locator('#stage-notice').waitFor({ state: 'hidden' })
  const stops = await page.locator('.stop-card').all()
  assert.equal(stops.length, 6)
  for (const stop of stops) {
    await stop.click()
    assert.equal(await url.inputValue(), '')
    assert.equal(await page.locator('#email').inputValue(), '')
    await page.locator('#fill-example').click()
    await page.locator('label[for=checkbox1]').click()
    await submit.click()
    assert.equal(await page.locator('#ticket-city').textContent(), await stop.locator('.stop-card__city').textContent())
    const stamp = page.locator('#ticket-skyline svg')
    assert.equal(await stamp.innerHTML(), await stop.locator('.stop-card__heading svg').innerHTML())
    assert(await stamp.evaluate(svg => {
      const art = svg.getBoundingClientRect()
      const ticket = svg.closest('.success-ticket').getBoundingClientRect()
      const label = svg.closest('.success-badge').firstElementChild.getBoundingClientRect()
      return art.width > 0 && art.bottom <= ticket.bottom && (art.left > label.right || art.top >= label.bottom)
    }))
    assert.equal(await page.locator('#ticket-venue').innerText(), await stop.locator('.stop-card__meta').first().innerText())
    assert.equal(await page.locator('#ticket-format').innerText(), await stop.locator('.stop-card__meta').last().innerText())
    const link = await url.inputValue()
    assert.equal(link, origin + '/#' + await stop.getAttribute('id'))
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('#ticket-name').textContent)
    assert(await stop.evaluate(el => el.matches(':focus')), 'Return to the stage that opened the pass')
    await page.goto(link)
    await page.locator('.stop-card:target').waitFor()
    assert(await page.locator('dialog').isHidden())
    assert.equal(await page.locator('#nav-links [aria-current]').getAttribute('href'), '#evenement')
    const city = await stop.locator('.stop-card__city').textContent()
    const signup = page.locator('.btn-signup')
    await signup.filter({ hasText: city }).waitFor()
    await page.waitForFunction(expected => document.querySelector('#tour-city').value === expected, city)
    assert.equal(await publicLink.inputValue(), link)
    await page.locator('#tour-share summary').click()
    await poster.waitFor()
    assert.equal(await poster.getAttribute('download'), 'gameon-' + (await stop.getAttribute('id')) + '.png')
    // The exported skyline must use the selected city's actual ink.
    const color = await stop.locator('.stop-card__heading svg').getAttribute('fill')
    assert(await poster.locator('img').evaluate(async (img, hex) => {
      await img.decode()
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 764, 1082, 240, 90, 0, 0, 240, 90)
      const pixels = ctx.getImageData(0, 0, 240, 90).data
      const ink = parseInt(hex.slice(1), 16)
      let count = 0
      for (let i = 0; i < pixels.length; i += 4) {
        if ((pixels[i] << 16 | pixels[i + 1] << 8 | pixels[i + 2]) === ink) count++
      }
      return count > 1000 && count < 20000
    }, color), 'Expected city artwork on ' + city)
    await page.locator('#tour-share summary').click()
    assert((await page.locator('#tour-summary').textContent()).includes(await stop.locator('.stop-card__meta').first().textContent()))
    await signup.click()
    assert.equal(await page.locator('[name=location]:checked').inputValue(), city)
    assert.equal(await page.locator('#email').inputValue(), '')
    assert(!await page.locator('#checkbox1').isChecked())
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[name=location]:checked'))
  }
}

async function checkTouch(page) {
  await page.goto(origin)
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.evaluate(() => document.fonts.ready)
  const metrics = await page.locator('.metric-box').evaluateAll(items =>
    items.map(item => item.getBoundingClientRect().top))
  assert.equal(new Set(metrics).size, 1)
  const signup = await page.locator('.btn-signup').boundingBox()
  const schedule = await page.locator('.hero-actions .btn-secondary').boundingBox()
  assert.equal(signup.y, schedule.y)
  assert(signup.x + signup.width < schedule.x)
  const lastCity = await page.locator('.hero-stage__cities a').last().boundingBox()
  assert(lastCity.y + lastCity.height <= 1024)
  await page.setViewportSize({ width: 360, height: 820 })
  assert((await page.locator('#tour-share summary').boundingBox()).height >= 44)
  await page.locator('.topnav .icon').tap()
  const tour = page.locator('#nav-links [href="#evenement"]')
  assert.equal((await tour.boundingBox()).width, (await page.locator('#nav-links').boundingBox()).width)
  await tour.tap()
  await page.setViewportSize({ width: 640, height: 320 })
  await page.locator('.stop-card').first().tap()
  await page.locator('#dialog-title:focus').waitFor()
  assert.equal(await page.locator('.dialog-body').evaluate(el => el.scrollTop), 0)
  await page.setViewportSize({ width: 360, height: 440 })
  await page.locator('.close').tap()
  await page.locator('.btn-signup').tap()
  await page.locator('input[type=submit]').tap()
  await page.evaluate(() => document.fonts.ready)
  const links = page.locator('.issue-links button')
  assert.equal(await links.count(), 7)
  for (const link of await links.all()) {
    await link.tap()
    const id = await page.evaluate(() => document.activeElement.id)
    assert(await page.evaluate(id => {
      const area = document.querySelector('.dialog-body').getBoundingClientRect()
      const label = document.querySelector('label[for="' + id + '"]')
      const message = document.getElementById(id + '-error')
      return [label, message].every(el => {
        const rect = el.getBoundingClientRect()
        return rect.height > 0 && rect.top >= area.top && rect.bottom <= area.bottom
      })
    }, id), 'Keep the focused label and error in view for ' + id)
  }
  await page.setViewportSize({ width: 360, height: 820 })
  const close = page.locator('.close')
  assert((await close.boundingBox()).width >= 44)
  await close.tap()
  await page.locator('dialog').waitFor({ state: 'hidden' })
  const play = page.locator('#reaction')
  await play.tap()
  assert.equal(await play.getAttribute('data-phase'), 'waiting')
  await play.tap()
  assert.match(await page.locator('#reaction-status').innerText(), /Trop tôt/)
  await play.tap()
  await page.locator('#reaction[data-phase=ready]').waitFor({ timeout: 8000 })
  await play.tap()
  assert.equal(await page.locator('#reaction-scores li:not([aria-hidden])').count(), 1)
  assert.equal(await play.getAttribute('data-phase'), 'idle')
}

async function run() {
  const browser = await browserType.launch({
    executablePath: engine === 'chromium' ? process.env.CHROMIUM_PATH : undefined,
  })
  try {
    const cases = process.argv.includes('--touch') ? [] : [{ width: 320 }, { width: 1366 }]
    cases.push({ width: 360, touch: true })
    for (const { width, touch = false } of cases) {
      const page = await browser.newPage({
        viewport: { width, height: 820 },
        hasTouch: touch,
        isMobile: touch && engine !== 'firefox',
        reducedMotion: motion ? 'no-preference' : 'reduce',
      })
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
      if (touch) {
        await checkTouch(page)
      } else {
        await check(page)
      }
      assert.deepEqual(errors, [])
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.close()
      console.log(engine, width + 'px', touch ? 'touch OK' : 'OK')
    }
  } finally {
    await browser.close()
  }
}

run().catch(error => {
  console.error(error)
  process.exitCode = 1
})

async function checkProgrammeHistory(page) {
  const cities = page.locator('.hero-stage__cities a')
  const publicLink = page.locator('#tour-url')
  await page.goto(origin + '/?history')
  await cities.filter({ hasText: 'Seattle' }).press('Enter')
  await page.waitForFunction(() => document.querySelector('#tour-city').value === 'Seattle')
  await cities.filter({ hasText: 'Boston' }).press('Enter')
  await page.waitForFunction(() => document.querySelector('#tour-city').value === 'Boston')
  await page.locator('#tour-share summary').click()
  await page.waitForFunction(() => history.state?.programme?.open === true)
  for (const city of ['Seattle', 'New York']) {
    await page.goBack()
    await page.waitForFunction(city => document.querySelector('#tour-city').value === city &&
      !document.querySelector('#tour-share').open, city)
  }
  await page.goForward()
  await page.goForward()
  await page.locator('#tour-share[open]').waitFor()
  assert.equal(await publicLink.inputValue(), origin + '/#etape-boston')

  await page.goto(origin + '/#etape-boston')
  await page.locator('#tour-share summary').click()
  // A held arrow should keep the final city even when the visitor
  // immediately follows another stage link before the timer settles.
  const burst = city => page.locator('#tour-city').evaluate((select, city) => {
    for (let i = 0; i < 127; i++) {
      select.selectedIndex = i % select.options.length
      select.dispatchEvent(new Event('change'))
    }
    select.value = city
    select.dispatchEvent(new Event('change'))
  }, city)
  await burst('Seattle')
  await page.waitForFunction(() => history.state?.programme?.stage === 'etape-seattle')
  await burst('New York')
  assert.equal(await publicLink.inputValue(), origin + '/#etape-new-york')
  await cities.filter({ hasText: 'San Francisco' }).press('Enter')
  await page.waitForFunction(() => document.querySelector('#tour-city').value === 'San Francisco')
  await page.locator('#tour-share summary').click()
  await page.waitForFunction(() => history.state?.programme?.open === false)
  await page.goBack()
  await page.locator('#tour-share[open]').waitFor()
  assert.equal(await publicLink.inputValue(), origin + '/#etape-new-york')
  await page.locator('.btn-signup').filter({ hasText: 'Boston' }).waitFor()
  await page.goForward()
  await page.waitForFunction(() => !document.querySelector('#tour-share').open)
  assert.equal(await publicLink.inputValue(), origin + '/#etape-san-francisco')
  await page.goBack()
  await page.locator('#tour-share[open]').waitFor()
  await page.reload()
  await page.locator('#etape-boston:focus').waitFor()
  assert.equal(await publicLink.inputValue(), origin + '/#etape-boston')
}
