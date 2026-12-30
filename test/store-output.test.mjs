import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'

const require = createRequire(import.meta.url)

const { initStoreHtmlTransformers }  = require('@itrocks/core-transformers')
const { setStoreDependencies }       = require('@itrocks/core-transformers')
const { storeOutput }                = require('@itrocks/core-transformers')
const { applyTransformer }           = require('@itrocks/transformer')
const { EDIT }                       = require('@itrocks/transformer')
const { HTML }                       = require('@itrocks/transformer')
const { INPUT }                      = require('@itrocks/transformer')
const { OUTPUT }                     = require('@itrocks/transformer')
const { resolveTransformer }         = require('@itrocks/transformer')
const { setPropertyTypeTransformer } = require('@itrocks/transformer')
const { Entry }                      = require('./fixture.cjs')
const { Row }                        = require('./fixture.cjs')
const { RowLink }                    = require('./fixture.cjs')

test('object labels are escaped once in HTML output and edit controls', async () =>
{
	initStoreHtmlTransformers(RowLink)
	setStoreDependencies({ representativeValueOf: async object => object.name })

	const caption = 'A &amp; B &lt;C&gt; &quot;D&quot;'
	const link    = Object.assign(new RowLink(), { name: 'A & B <C> "D"' })
	const row     = Object.assign(new Row(), { link })

	assert.equal(await applyTransformer(link, row, 'link', HTML, OUTPUT), caption)
	assert.ok((await applyTransformer(link, row, 'link', HTML, EDIT)).includes(`value="${caption}"`))
})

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
