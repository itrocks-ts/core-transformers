import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'

const require = createRequire(import.meta.url)
const { Entry } = require('./fixture.cjs')
const { HtmlContainer, initContainerTransformers } = require('@itrocks/core-transformers')
const { formControl } = require('@itrocks/form-controls')
const { ReadOnly } = require('@itrocks/read-only')
const { HTML, LIST, OUTPUT, applyTransformer, setPropertyTransformer } = require('@itrocks/transformer')

test('mandatory HTML containers render missing scalar values as empty', async () => {
	initContainerTransformers()
	for (const missing of [null, undefined]) {
		const render = mandatory => applyTransformer(missing, Entry, 'name', HTML, OUTPUT, new HtmlContainer(mandatory))
		assert.equal(await render(true), '<div></div>')
		assert.equal(await render(false), missing)
	}
	assert.equal(await applyTransformer('#1', Entry, 'name', HTML, OUTPUT, new HtmlContainer(true)), '<div>#1</div>')
})

test('read-only forms and detail views request a container while list fallback stays inline', async () => {
	initContainerTransformers()
	ReadOnly()(Entry.prototype, 'name')
	setPropertyTransformer(Entry, 'name', HTML, OUTPUT, (value, _object, _property, container) => {
		assert.ok(container instanceof HtmlContainer)
		return `<strong>${value}</strong>`
	})
	const entry = Object.assign(new Entry(), { name: '#1' })
	const html  = await formControl(entry.name, entry, 'name')

	assert.equal(html, '<label id="name-label">name</label>'
		+ '<div data-read-only id="name" role="group" aria-labelledby="name-label"><strong>#1</strong></div>')
	assert.equal(await applyTransformer(entry.name, entry, 'name', HTML, OUTPUT, new HtmlContainer(true)),
		'<div><strong>#1</strong></div>')
	assert.equal(await applyTransformer(entry.name, entry, 'name', HTML, [LIST, OUTPUT], new HtmlContainer(false)),
		'<strong>#1</strong>')
})
