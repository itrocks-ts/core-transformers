import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'

const require = createRequire(import.meta.url)
const { Collection, Row, RowLink } = require('./fixture.cjs')
const { initCoreTransformers, initStoreHtmlTransformers } = require('@itrocks/core-transformers')
const { dataToObject } = require('@itrocks/data-to-object')
const { toField } = require('@itrocks/rename')
const { IGNORE } = require('@itrocks/transformer')

initCoreTransformers({ fieldNameOf: toField, ignoreTransformedValue: IGNORE })
initStoreHtmlTransformers(RowLink)

test('component rows reuse owned objects and hydrate typed fields', async () => {
	const collection = new Collection()
	const current    = Object.assign(new Row(), { id: 7, linkId: 4, owner: collection })
	collection.rows  = Promise.resolve([current, Object.assign(new Row(), { id: 8 })])

	await dataToObject(collection, {
		rows: {
			_present: '1',
			1: { id: '7', active: ['0', '1'], link_id: '4', order: '2', owner_id: '99' },
			3: { active: '0', link_id: '10', order: '12', owner_id: '100' }
		}
	})

	assert.equal(collection.rows.length, 2)
	assert.equal(collection.rows[0], current)
	assert.deepEqual(
		[current.id, current.active, current.order, current.linkId, current.owner],
		[7, true, 2, 4, collection]
	)
	const added = collection.rows[1]
	assert.ok(added instanceof Row)
	assert.deepEqual([added.active, added.linkId, added.order, added.owner], [false, 10, 12, undefined])
})

test('component rows reject unowned and duplicate identities before applying changes', async () => {
	const collection = new Collection()
	const current    = Object.assign(new Row(), { id: 7 })
	collection.rows  = [current]

	for (const id of ['7', '8']) {
		await assert.rejects(dataToObject(collection, {
			rows: { _present: '1', 1: { id: '7', order: '50' }, 2: { id } }
		}), /Invalid component id/)
		assert.deepEqual(collection.rows, [current])
		assert.equal(current.order, 0)
	}
})

test('an explicit empty component form clears rows and ordinary JSON arrays still work', async () => {
	const collection = new Collection()
	const row        = new Row()

	await dataToObject(collection, { rows: [row] })
	assert.equal(collection.rows[0], row)
	await dataToObject(collection, { rows: { _present: '1' } })
	assert.deepEqual(collection.rows, [])
})
