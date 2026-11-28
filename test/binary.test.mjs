import { applyTransformer }          from '@itrocks/transformer'
import { READ }                      from '@itrocks/transformer'
import { SAVE }                      from '@itrocks/transformer'
import { SQL }                       from '@itrocks/transformer'
import assert                        from 'node:assert/strict'
import { test }                      from 'node:test'
import { initPrimitiveTransformers } from '../cjs/core-transformers.js'
import { BinaryEntry }               from './fixture.cjs'

test('Binary values round-trip as bytes and reject characters outside Latin-1', async () => {
	initPrimitiveTransformers()

	const value = '\x00\xff'
	const bytes = await applyTransformer(value, BinaryEntry, 'bytes', SQL, SAVE)

	assert.deepEqual(bytes, Buffer.from([0, 255]))
	assert.equal(await applyTransformer(bytes, BinaryEntry, 'bytes', SQL, READ), value)
	await assert.rejects(applyTransformer('\u0100', BinaryEntry, 'bytes', SQL, SAVE), TypeError)
})
