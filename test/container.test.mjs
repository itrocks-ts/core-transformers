import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'

const require = createRequire(import.meta.url)
const { Entry } = require('./fixture.cjs')
const { HtmlContainer, initContainerTransformers } = require('@itrocks/core-transformers')
const { HTML, OUTPUT, applyTransformer } = require('@itrocks/transformer')

test('mandatory HTML containers render missing scalar values as empty', async () => {
	initContainerTransformers()
	for (const missing of [null, undefined]) {
		const render = mandatory => applyTransformer(missing, Entry, 'name', HTML, OUTPUT, new HtmlContainer(mandatory))
		assert.equal(await render(true), '<div></div>')
		assert.equal(await render(false), missing)
	}
	assert.equal(await applyTransformer('#1', Entry, 'name', HTML, OUTPUT, new HtmlContainer(true)), '<div>#1</div>')
})
