import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'

const require = createRequire(import.meta.url)
const { Entry, Row, RowLink } = require('./fixture.cjs')
const { initStoreHtmlTransformers, setStoreDependencies, storeOutput } = require('@itrocks/core-transformers')
const { HTML, INPUT, OUTPUT, applyTransformer, resolveTransformer, setPropertyTypeTransformer }
	= require('@itrocks/transformer')

test('public standard output retains async representative callback and null handling', async () => {
	const seen = []
	setStoreDependencies({ representativeValueOf: async object => { seen.push(object); return object.name } })
	const object = { name: 'Paris' }
	assert.equal(await storeOutput(object), 'Paris')
	assert.equal(await storeOutput(undefined), '')
	assert.deepEqual(seen, [object])
	initStoreHtmlTransformers(String)
	assert.equal(resolveTransformer(Entry, 'name', HTML, OUTPUT), storeOutput)
	setPropertyTypeTransformer(String, HTML, OUTPUT, value => value)
})

test('clearing an existing linked field keeps an explicit empty value for SQL updates', async () => {
	initStoreHtmlTransformers(RowLink)
	setStoreDependencies({ fieldNameOf: property => property === 'linkId' ? 'link_id' : String(property) })
	const object = Object.assign(new Row(), { linkId: 42 })
	await applyTransformer('', object, 'link', HTML, INPUT, { link: '', link_id: '' })
	assert.equal('linkId' in object, false)
	assert.equal(Object.hasOwn(object, 'link'), true)
	assert.equal(object.link, undefined)
})
