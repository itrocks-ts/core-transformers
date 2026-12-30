import { ObjectOrType }                from '@itrocks/class-type'
import { checkboxControl }             from '@itrocks/form-controls'
import { ControlScope }                from '@itrocks/form-controls'
import { controlField }                from '@itrocks/form-controls'
import { dateControl }                 from '@itrocks/form-controls'
import { FieldDependencies }           from '@itrocks/form-controls'
import { numberControl }               from '@itrocks/form-controls'
import { textControl }                 from '@itrocks/form-controls'
import { DatePrecision }               from '@itrocks/precision'
import { Day }                         from '@itrocks/precision'
import { Hour }                        from '@itrocks/precision'
import { Millisecond }                 from '@itrocks/precision'
import { Minute }                      from '@itrocks/precision'
import { precisionOf }                 from '@itrocks/precision'
import { roundDate }                   from '@itrocks/precision'
import { Second }                      from '@itrocks/precision'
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
	formatDate:  date     => date.toLocaleDateString('sv-SE'),
	fieldIdOf:   property => property.toString(),
	fieldNameOf: property => property.toString(),
	parseDate:   date     => new Date(/^\d{4}-\d{2}-\d{2}$/.test(date) ? (date + 'T00:00') : date),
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

function dateEdit<K extends PropertyKey>(
	value: Date, type: ObjectOrType<Record<K, Date>>, property: K, scope?: ControlScope
) {
	const precision   = precisionOf(type, property)
	const field       = controlField(type, property, scope, depends)
	const defaultTime = (precision.maximum === Day) ? undefined : timeOutput(precision)
	return dateControl(formatDate(value, precision), field, defaultTime)
}

function dateInput<K extends PropertyKey>(value: string, type: ObjectOrType<Record<K, Date>>, property: K)
{
	if (!value) return undefined
	const { maximum } = precisionOf(type, property)
	const text        = value.trim()
	const time        = text.match(/[ T](\d{1,2})(?:h|:(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)$/)
	const date        = depends.parseDate(time ? text.slice(0, time.index) : text)
	if (!time || (maximum === Day)) {
		return roundDate(date, maximum)
	}

	const hour        = +time[1]
	const minute      = +(time[2] ?? 0)
	const second      = +(time[3] ?? 0)
	const millisecond = +(time[4] ?? '').padEnd(3, '0')
	if ((hour > 23) || (minute > 59) || (second > 59)) {
		return new Date(NaN)
	}
	date.setHours(hour, minute, second, millisecond)
	return roundDate(date, maximum)
}

function dateOutput<K extends PropertyKey>(value: Date, type: ObjectOrType<Record<K, Date>>, property: K)
{
	return formatDate(value, precisionOf(type, property))
}

function dateSave<K extends PropertyKey>(
	value: Date, type: ObjectOrType<Record<K, Date>>, property: K, record?: object | null
) {
	if ((record === null) || !(value instanceof Date)) return value
	const { maximum } = precisionOf(type, property)
	return roundDate(value, maximum)
}

export function formatDate(value: Date | null | undefined, precision: DatePrecision, formatDay = depends.formatDate)
{
	if (!value || Number.isNaN(value.getTime())) return ''
	const date = roundDate(value, precision.maximum)
	const day  = formatDay(date)
	const time = timeOutput(precision, date)
	if (!day) return time
	return time ? (day + ' ' + time) : day
}

export function initDateHtmlTransformers()
{
	setPropertyTypeTransformers(Date, [
		{ format: HTML, direction: EDIT,   transformer: dateEdit   },
		{ format: HTML, direction: INPUT,  transformer: dateInput  },
		{ format: HTML, direction: OUTPUT, transformer: dateOutput }
	])
}

export function initDateSqlTransformers()
{
	setPropertyTypeTransformers(Date, [{ format: SQL, direction: SAVE, transformer: dateSave }])
}

function timeOutput({ minimum, maximum }: DatePrecision, date?: Date)
{
	if (maximum === Day) return ''
	const hour        = date?.getHours() ?? 0
	const minute      = date?.getMinutes() ?? 0
	const second      = date?.getSeconds() ?? 0
	const millisecond = date?.getMilliseconds() ?? 0
	if ((minimum === Day) && !hour && !minute && !second && !millisecond) return ''
	if ((maximum === Hour) || ((minimum === Hour) && !minute && !second && !millisecond)) {
		return hour + 'h'
	}
	let time = hour.toString().padStart(2, '0') + ':' + minute.toString().padStart(2, '0')
	if (maximum === Minute) return time
	if ((minimum !== Second) && (minimum !== Millisecond) && !second && !millisecond) return time
	time += ':' + second.toString().padStart(2, '0')
	if ((maximum === Millisecond) && ((minimum === Millisecond) || millisecond)) {
		time += '.' + millisecond.toString().padStart(3, '0')
	}
	return time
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
	if ((typeof precision.minimum !== 'number') || (typeof precision.maximum !== 'number')) {
		return value.toLocaleString('fr-FR')
	}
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
	initDateSqlTransformers()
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
