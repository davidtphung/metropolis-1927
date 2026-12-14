import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const base = process.env.SITE || 'http://127.0.0.1:5187/'
const capture = process.argv.includes('--stills')
await mkdir('proof', { recursive: true })
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1120, height: 700 }, reducedMotion: 'reduce' })
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.error(err)
  })
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('INVALID_OPERATION')) {
      errors.push(m.text())
      console.error(m.text())
    }
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`)
  })
  await page.goto(base)
  await page.waitForSelector('#loading.done')
  await page.evaluate(() => document.fonts.ready)
  if (capture) {
    await page.keyboard.press('h')
    await page.addStyleTag({ content: '#restore{display:none!important}' })
  }
  for (let i = 1; i <= 8; i++) {
    if (i !== 1) await page.keyboard.press('ArrowRight')
    await page.waitForFunction((i) => document.getElementById('number').textContent === `0${i}`, i)
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    )
    assert.ok((await page.locator('.pin').count()) >= 2)
    const img = await page.screenshot({ path: `proof/${capture ? 'still' : 'scene'}-${i}.png` })
    if (capture) await sharp(img).resize(480, 288).webp({ quality: 88 }).toFile(`public/scene-${i}.webp`)
    console.log(i, await page.title(), img.byteLength)
  }
  if (!capture) {
    await page.locator('#chapters').click()
    await page.locator('#content img').evaluateAll((els) => Promise.all(els.map((i) => i.decode())))
    await page.screenshot({ path: 'proof/gallery.png' })
    await page.locator('#content button').first().click()
    await page.locator('.pin:visible').first().click()
    await page.locator('#inspect').click()
    await page.locator('[data-key=wire]').check()
    await page.locator('[data-key=wire]').uncheck()
    await page.locator('[data-key=sepia]').check()
    await page.locator('[data-key=quality]').selectOption('low')
    await page.locator('#close').click()
    await page.locator('#sound').click()
    await page.waitForSelector('#sound[aria-pressed=true]')
    await page.locator('#sound').click()
    await page.keyboard.down('w')
    await page.waitForSelector('body.walk')
    await page.keyboard.up('w')
    await page.locator('[data-mode=cinematic]').click()
    await page.locator('[data-mode=orbit]').click()
    await page.locator('#map').click()
    await page.locator('#content button').last().click()
    await page.keyboard.press('Escape')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForFunction(() => document.querySelector('#view').width < 390)
    const mobile = await page.screenshot({ path: 'proof/mobile.png' })
    const tower = await sharp(mobile)
      .extract({ left: 165, top: 365, width: 128, height: 130 })
      .greyscale()
      .raw()
      .toBuffer()
    assert.ok(
      tower.some((v) => v < 140),
      'Tower disappeared after disabling shadows',
    )
    await page.locator('#next').click()
    assert.equal(await page.locator('h1').textContent(), 'Eternal Gardens')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
