import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { driverName } from '../src/driver'

test('The nickname gate accepts international names and rejects blanks and old placeholders', () => {
  for (const value of [null, '', '  ', 'Driver 01', '\u200b\t', '---', 'long'.repeat(6)])
    assert.equal(driverName(value), '')
  assert.equal(driverName('  Sooban   Talha  '), 'Sooban Talha')
  assert.equal(driverName('अरुण'), 'अरुण')
  assert.equal(driverName('علی'), 'علی')
})
test('The visible model credits agree with the source notices', () => {
  const models = JSON.parse(readFileSync('public/model-credits.json', 'utf8'))
  const notes = readFileSync('public/ALPINE-CREDITS.txt', 'utf8')
  assert.equal(models.length, 4)
  for (const a of models) {
    assert.ok(a.change && notes.includes(a.source) && notes.includes(a.author) && notes.includes(a.label))
    assert.match(a.source, /^https:\/\/sketchfab.com\/3d-models\//)
  }
  assert.equal(models.filter((x: { label: string }) => x.label === 'SKETCHFAB Standard').length, 2)
})
