import { ObjectOrType }                from '@itrocks/class-type'
import { checkboxControl }             from '@itrocks/form-controls'
import { ControlScope }                from '@itrocks/form-controls'
import { controlField }                from '@itrocks/form-controls'
import { dateControl }                 from '@itrocks/form-controls'
import { FieldDependencies }           from '@itrocks/form-controls'
import { numberControl }               from '@itrocks/form-controls'
import { textControl }                 from '@itrocks/form-controls'
import { precisionOf }                 from '@itrocks/precision'
import { Binary }                      from '@itrocks/property-type'
import { setPropertyTypeTransformers } from '@itrocks/transformer'
import { EDIT, HTML, INPUT, OUTPUT }   from '@itrocks/transformer'
import { READ, SAVE, SQL }             from '@itrocks/transformer'

export type CoreDependencies = FieldDependencies

export type Dependencies = CoreDependencies & {
	formatDate: (date: Date)   => string,
	parseDate:  (date: string) => Date,
}

const depends: Dependencies = {
	displayOf:   (_object, property) => property.toString(),
	formatDate:  date     => date.toString(),
	fieldIdOf:   property => property.toString(),
	fieldNameOf: property => property.toString(),
	parseDate:   date     => new Date(date),
	tr:          text     => text
}

// Bigint

export function initBigintHtmlTransformers()
{
	setPropertyTypeTransformers(BigInt, [
		{ format: HTML, direction: INPUT, transformer: (value: string) => BigInt(value) }
	])
}

// Binary

function binarySave(value: unknown)
{
	if (value == null) return value
	if ((typeof value !== 'string') || /[^\x00-\xff]/.test(value)) {
		throw new TypeError('Binary values must represent bytes in Latin-1')
	}

	return Buffer.from(value, 'latin1')
}

function initBinarySqlTransformers()
{
	setPropertyTypeTransformers(Binary, [
		{ format: SQL, direction: READ, transformer: value => Buffer.isBuffer(value) ? value.toString('latin1') : value },
		{ format: SQL, direction: SAVE, transformer: binarySave }
	])
}

// Boolean

function booleanEdit<T extends object>(
	value: boolean, type: ObjectOrType<T>, property: keyof T, scope?: ControlScope
) {
	return checkboxControl(value, controlField(type, property, scope, depends))
}

const booleanInput = (value: boolean | string) => (typeof value === 'boolean')
	? value
	: !['', '0', 'false', 'no', depends.tr('false'), depends.tr('no')].includes(value)

export function initBooleanHtmlTransformers()
{
	setPropertyTypeTransformers(Boolean, [
		{ format: HTML, direction: EDIT,   transformer: booleanEdit },
		{ format: HTML, direction: INPUT,  transformer: booleanInput },
		{ format: HTML, direction: OUTPUT, transformer: (value: boolean) => value ? depends.tr('yes') : depends.tr('no') }
	])

}

export function initBooleanSqlTransformers()
{
	setPropertyTypeTransformers(Boolean, [
		{ format: SQL,  direction: READ,   transformer: (value: string)  => !!value },
		{ format: SQL,  direction: SAVE,   transformer: (value: boolean) => +value }
	])
}

// Date

function dateEdit<T extends object>(value: Date, type: ObjectOrType<T>, property: keyof T, scope?: ControlScope)
{
	return dateControl(dateOutput(value), controlField(type, property, scope, depends))
}

const dateInput  = (value: string) => value ? depends.parseDate(value) : undefined
const dateOutput = (value: Date)   => value ? depends.formatDate(value) : ''

export function initDateHtmlTransformers()
{
	setPropertyTypeTransformers(Date, [
		{ format: HTML, direction: EDIT,   transformer: dateEdit   },
		{ format: HTML, direction: INPUT,  transformer: dateInput  },
		{ format: HTML, direction: OUTPUT, transformer: dateOutput }
	])
}

// Number

function numberEdit<T extends object>(
	value: number | undefined, type: ObjectOrType<T>, property: keyof T, scope?: ControlScope
) {
	return numberControl(numberOutput(value, type, property), controlField(type, property, scope, depends))
}

function numberInput(value: number | string | null)
{
	if (typeof value === 'number') return value
	if (value === null)            return undefined
	const number = (value === '')
		? undefined
		: +(value.replace(/\s/g, '').replace(',', '.'))
	if (!Number.isNaN(number)) return number
	const endChar = value[value.length - 1].toUpperCase()
	if (endChar === 'K') return (+value.slice(0, -1)) * 1e3
	if (endChar === 'M') return (+value.slice(0, -1)) * 1e6
	if (endChar === 'G') return (+value.slice(0, -2)) * 1e9
	if (endChar === 'T') return (+value.slice(0, -2)) * 1e12
	if (endChar === 'P') return (+value.slice(0, -2)) * 1e15
	if ((endChar === 'D') && (value[value.length - 2] === 'M')) return (+value.slice(0, -2)) * 10**9
	return number
}

function numberOutput<T extends object>(value: number | undefined, object: ObjectOrType<T>, property: keyof T)
{
	if (value === undefined) return ''
	const precision = precisionOf(object, property)
	return value.toLocaleString('fr-FR', {
		minimumFractionDigits: precision.minimum,
		maximumFractionDigits: precision.maximum
	})
}

function numberRead(value: bigint | number | string | null | undefined)
{
	if (value == null) return undefined

	return Number(value)
}

export function initNumberHtmlTransformers()
{
	setPropertyTypeTransformers(Number, [
		{ format: HTML, direction: EDIT,   transformer: numberEdit   },
		{ format: HTML, direction: INPUT,  transformer: numberInput  },
		{ format: HTML, direction: OUTPUT, transformer: numberOutput },
		{ format: SQL,  direction: READ,   transformer: numberRead   }
	])
}

// default

function defaultEdit<T extends object>(value: unknown, type: ObjectOrType<T>, property: keyof T, scope?: ControlScope)
{
	return textControl(value, controlField(type, property, scope, depends))
}

export function initDefaultHtmlEditTransformers()
{
	setPropertyTypeTransformers(null, [{ format: HTML, direction: EDIT, transformer: defaultEdit }])
}

// all

export function initPrimitiveTransformers(dependencies: Partial<Dependencies> = {})
{
	setPrimitiveDependencies(dependencies)

	initBigintHtmlTransformers()
	initBinarySqlTransformers()
	initBooleanSqlTransformers()
	initBooleanHtmlTransformers()
	initDateHtmlTransformers()
	initNumberHtmlTransformers()

	initDefaultHtmlEditTransformers()
}

// Initialize dependencies required by all core primitive transformers except Date
export function setCorePrimitiveDependencies(dependencies: Partial<CoreDependencies>)
{
	Object.assign(depends, dependencies)
}

// Initialize dependencies required by all core primitive transformers, including Date
export function setPrimitiveDependencies(dependencies: Partial<Dependencies>)
{
	Object.assign(depends, dependencies)
}
