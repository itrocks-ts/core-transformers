import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'

const require = createRequire(import.meta.url)
const { Collection, Entry, Row, RowLink } = require('./fixture.cjs')
const { initCoreTransformers, initStoreHtmlTransformers } = require('@itrocks/core-transformers')
const { dataToObject } = require('@itrocks/data-to-object')
const { ReadOnly, readOnlyOf } = require('@itrocks/read-only')
const { toField } = require('@itrocks/rename')
const { applyTransformer, HTML, IGNORE, INPUT, JSON, OUTPUT, setPropertyTransformer } = require('@itrocks/transformer')

initCoreTransformers({ fieldNameOf: toField, ignoreTransformedValue: IGNORE })
initStoreHtmlTransformers(RowLink)
ReadOnly()(Row.prototype, 'code')

test('clearing an optional date allows the saved object to be displayed again', async () => {
	const entry = Object.assign(new Entry(), { date: new Date() })
	await dataToObject(entry, { date: '' })
	assert.equal(entry.date, undefined)
	assert.equal(await applyTransformer(entry.date, entry, 'date', HTML, OUTPUT), '')
})

test('component rows reuse owned objects and hydrate typed fields', async () => {
	const collection = new Collection()
	const current    = Object.assign(new Row(), { id: 7, linkId: 4, owner: collection })
	collection.rows  = Promise.resolve([current, Object.assign(new Row(), { id: 8 })])

	await dataToObject(collection, {
		rows: {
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
			rows: [{ id: '7', order: '50' }, { id }]
		}), /Invalid component id/)
		assert.deepEqual(collection.rows, [current])
		assert.equal(current.order, 0)
	}
})

test('an empty component array clears rows and an omitted collection keeps them', async () => {
	const collection = new Collection()
	const row        = new Row()

	await dataToObject(collection, { rows: [row] })
	assert.equal(collection.rows[0], row)
	await dataToObject(collection, {})
	assert.equal(collection.rows[0], row)
	await dataToObject(collection, { rows: [] })
	assert.deepEqual(collection.rows, [])
})

test('submitted form and JSON component rows retain assigned values and apply writable fields', async () => {
	const collection = new Collection()
	const current    = Object.assign(new Row(), { id: 7, code: 'assigned by the server' })
	collection.rows  = [current]

	await dataToObject(collection, { rows: [{ id: '7', code: 'form', order: '2' }] })
	assert.equal(collection.rows[0], current)
	assert.deepEqual([current.code, current.order], ['assigned by the server', 2])

	await dataToObject(collection, {
		rows: [
			{ id: 7, code: null, order: 3 },
			{ active: false, code: 'JSON', order: 4 }
		]
	})
	assert.equal(collection.rows[0], current)
	assert.deepEqual([current.code, current.order], ['assigned by the server', 3])
	assert.deepEqual([collection.rows[1].code, collection.rows[1].order, collection.rows[1].active],
		['assigned', 4, false])
})

test('read-only input leaves values unchanged and passes the original payload to transformers', async () => {
	const { File } = require('@itrocks/class-file')
	class LockedRow extends Row {}
	File(require.resolve('./fixture.cjs'))(LockedRow)
	ReadOnly()(LockedRow.prototype, 'link')
	ReadOnly()(LockedRow.prototype, 'code')
	const payload = { link_id: 8, linkIds: [9], link: null, code: '', order: '4' }
	setPropertyTransformer(LockedRow, 'order', HTML, INPUT, (value, _object, _name, data) => {
		assert.equal(data, payload)
		return +value
	})
	const link = new RowLink()
	const row  = Object.assign(new LockedRow(), { link, linkId: 7 })

	await dataToObject(row, payload)
	assert.deepEqual([row.link, row.linkId, row.code, row.order], [link, 7, 'assigned', 4])
})

test('read-only input has a format-independent default and supports an explicit override', async () => {
	class CustomRow extends Row {}
	ReadOnly()(CustomRow.prototype, 'order')
	setPropertyTransformer(CustomRow, 'order', JSON, OUTPUT, value => value)
	const row = new CustomRow()

	assert.equal(await applyTransformer('3', row, 'order', HTML, INPUT), IGNORE)
	assert.equal(await applyTransformer('3', row, 'order', JSON, INPUT), IGNORE)
	await dataToObject(row, { order: '3' })
	assert.equal(row.order, 0)

	setPropertyTransformer(CustomRow, 'order', HTML, INPUT, value => Number(value) + 1)
	await dataToObject(row, { order: '3' })
	assert.equal(row.order, 4)
	assert.equal(await applyTransformer('3', row, 'order', JSON, INPUT), IGNORE)
})

test('a subclass can cancel and re-enable read-only while keeping the parent input rules', async () => {
	const { File } = require('@itrocks/class-file')
	class Locked extends Row {}
	class Editable extends Locked {}
	class EditableChild extends Editable {}
	class Relocked extends Editable {}
	for (const type of [Locked, Editable, EditableChild, Relocked]) {
		File(require.resolve('./fixture.cjs'))(type)
	}
	ReadOnly()(Locked.prototype, 'order')
	ReadOnly(false)(Editable.prototype, 'order')
	ReadOnly()(Relocked.prototype, 'order')

	for (const [type, value] of [[Locked, true], [EditableChild, false], [Relocked, true], [Editable, false]]) {
		const row = new type()
		assert.equal(readOnlyOf(type, 'order'), value)
		assert.equal(readOnlyOf(row, 'order'), value)
		assert.equal(await applyTransformer('2', row, 'order', JSON, INPUT), value ? IGNORE : '2')
		await dataToObject(row, { order: '3' })
		assert.equal(row.order, value ? 0 : 3)
	}
})

test('read-only component collections ignore clearing, replacing and editing rows', async () => {
	const { File } = require('@itrocks/class-file')
	class LockedCollection extends Collection {}
	File(require.resolve('./fixture.cjs'))(LockedCollection)
	ReadOnly()(LockedCollection.prototype, 'rows')

	const row        = Object.assign(new Row(), { id: 7 })
	const collection = Object.assign(new LockedCollection(), { rows: [row] })
	const current    = collection.rows
	await dataToObject(collection, { rows: [] })
	await dataToObject(collection, { rows_id: { 7: 8 }, rows: [] })
	await dataToObject(collection, { rows: [{ id: '7', order: '5' }] })

	assert.equal(collection.rows, current)
	assert.equal(row.order, 0)
})
