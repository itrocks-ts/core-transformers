import { Day }                       from '@itrocks/precision'
import { Hour }                      from '@itrocks/precision'
import { Millisecond }               from '@itrocks/precision'
import { Minute }                    from '@itrocks/precision'
import { Precision }                 from '@itrocks/precision'
import { precisionOf }               from '@itrocks/precision'
import { Second }                    from '@itrocks/precision'
import { WHOLE }                     from '@itrocks/precision'
import { applyTransformer }          from '@itrocks/transformer'
import { HTML, INPUT, OUTPUT }       from '@itrocks/transformer'
import { SAVE }                      from '@itrocks/transformer'
import { SQL }                       from '@itrocks/transformer'
import assert                        from 'node:assert/strict'
import { test }                      from 'node:test'
import { formatDate }                from '../cjs/core-transformers.js'
import { initPrimitiveTransformers } from '../cjs/core-transformers.js'
import { Entry }                     from './fixture.cjs'
import { TimedEntry }                from './fixture.cjs'

initPrimitiveTransformers()

test('adaptive dates show the finest populated unit within the declared range', async () => {
	const day = '2026-02-03'
	for (const [maximum, time, expected] of [
		[Hour,        '00:00',        ''],
		[Hour,        '09:29',        ' 9h'],
		[Hour,        '09:30',        ' 10h'],
		[Hour,        '9h',           ' 9h'],
		[Minute,      '09:00',        ' 09:00'],
		[Second,      '00:01',        ' 00:01'],
		[Second,      '00:00:01',     ' 00:00:01'],
		[Millisecond, '00:00:00.001', ' 00:00:00.001'],
		[Millisecond, '09:00:01',     ' 09:00:01'],
		[Millisecond, '09:00',        ' 09:00'],
		[Millisecond, '00:00',        '']
	]) {
		Precision(Day, maximum)(TimedEntry.prototype, 'date')
		const date = await applyTransformer(day + ' ' + time, TimedEntry, 'date', HTML, INPUT)
		assert.equal(await applyTransformer(date, TimedEntry, 'date', HTML, OUTPUT), day + expected)
	}
})

test('custom day formatting uses the rounded day and keeps the configured time precision', () =>
{
	const date      = new Date(2026, 1, 3, 23, 59, 30)
	const precision = { maximum: Minute, minimum: Minute }

	assert.equal(formatDate(date, precision, day => `Day ${day.getDate()}`), 'Day 4 00:00')
	assert.equal(formatDate(date, precision, () => ''), '00:00')
	assert.equal(formatDate(date, precision), '2026-02-04 00:00')
	assert.equal(formatDate(undefined, precision), '')
})

test('fixed precision includes zeros and rounds writes without changing the source or search bounds', async () => {
	const date = new Date(2026, 1, 3, 23, 59, 30)
	const next = new Date(2026, 1, 4)
	for (const [unit, expected] of [
		[Hour,        '0h'],
		[Minute,      '00:00'],
		[Second,      '00:00:00'],
		[Millisecond, '00:00:00.000']
	]) {
		Precision(unit)(TimedEntry.prototype, 'date')
		assert.equal(await applyTransformer(next, TimedEntry, 'date', HTML, OUTPUT), '2026-02-04 ' + expected)
	}
	Precision(Minute)(TimedEntry.prototype, 'date')
	assert.deepEqual(await applyTransformer(date, TimedEntry, 'date', SQL, SAVE), next)
	assert.deepEqual(await applyTransformer(date, TimedEntry, 'date', SQL, SAVE, {}), next)
	assert.equal(await applyTransformer(date, TimedEntry, 'date', SQL, SAVE, null), date)
	assert.equal(date.getSeconds(), 30)
})

test('undecorated dates retain their local day', async () => {
	const date = new Date(2026, 1, 3, 23, 59, 59)
	const day  = { minimum: Day, maximum: Day }
	assert.deepEqual(precisionOf(Entry, 'date'), day)
	assert.deepEqual(precisionOf(new Entry(), 'date'), day)
	assert.deepEqual(precisionOf({ amount: 0 }, 'amount'), WHOLE)
	assert.equal(await applyTransformer(date, Entry, 'date', HTML, OUTPUT), '2026-02-03')
	assert.deepEqual(await applyTransformer(date, Entry, 'date', SQL, SAVE), new Date(2026, 1, 3))
})
