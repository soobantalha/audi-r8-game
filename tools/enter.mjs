import assert from 'node:assert/strict'
export async function enterGame(page, check = false) {
  const box = page.locator('#driver-name')
  await box.waitFor()
  if (check) {
    await box.fill('  ')
    await page.locator('#entry button').click()
    assert.equal(await box.evaluate((x) => x.validity.valid), false)
    assert.equal(await page.locator('.home').count(), 0)
    assert.equal(
      await page.evaluate(
        () => performance.getEntriesByType('resource').filter((x) => x.name.includes('.glb')).length,
      ),
      0,
    )
  }
  if (!(await box.inputValue()) || check) await box.fill('Alpine')
  await page.locator('#entry button').click()
  await page.waitForSelector('.home', { timeout: 60000 })
}
