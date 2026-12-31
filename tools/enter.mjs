import assert from 'node:assert/strict'

export async function enterGame(page, check = false) {
  const landing = page.locator('a[href="./play.html"]')
  if (await landing.count()) await landing.first().click()
  await page.waitForURL(/play\.html(?:[?#]|$)/,{timeout:60000})
  await page.locator('#boot').waitFor({state:'detached', timeout:90000})
  const name = page.locator('.setup-pro input[data-field="name"]')
  if (await name.count()) {
    if (check) {
      await name.fill('  ')
      await page.locator('[data-act="go"]').click()
      assert.ok(await name.isVisible())
    }
    await name.fill('Alpine')
    await page.locator('[data-act="go"]').click()
  }
  await page.waitForSelector('.home', { timeout: 60000 })
}
