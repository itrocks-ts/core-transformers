import { baseType }                   from '@itrocks/class-type'
import { isAnyType }                  from '@itrocks/class-type'
import { ObjectOrType }               from '@itrocks/class-type'
import { Type }                       from '@itrocks/class-type'
import { typeOf }                     from '@itrocks/class-type'
import { componentOf }                from '@itrocks/composition'
import { compositeOf }                from '@itrocks/composition'
import { dataToObject }               from '@itrocks/data-to-object'
import { controlField }               from '@itrocks/form-controls'
import { ControlScope }               from '@itrocks/form-controls'
import { linkedObjectsControl }       from '@itrocks/form-controls'
import { CollectionType }             from '@itrocks/property-type'
import { SubFields }                  from '@itrocks/property-view'
import { subFormOf }                  from '@itrocks/property-view'
import type { SubFormPresentation }   from '@itrocks/property-view'
import { ReflectClass }               from '@itrocks/reflect'
import { ReflectProperty }            from '@itrocks/reflect'
import { toField }                    from '@itrocks/rename'
import { toProperty }                 from '@itrocks/rename'
import { RecursiveValueObject }       from '@itrocks/request-response'
import { dataSource }                 from '@itrocks/storage'
import { isIdentifier }               from '@itrocks/storage'
import { MayEntity }                  from '@itrocks/storage'
import type { HtmlResponse }          from '@itrocks/template'
import { EDIT, HTML, INPUT, OUTPUT }  from '@itrocks/transformer'
import { setPropertyTypeTransformer } from '@itrocks/transformer'
import { HtmlContainer }              from './container'

type ComponentField = {
	caption?:      string
	id:            string
	name:          string
	presentation?: SubFormPresentation
	property?:     string
}

export type Dependencies = {
	displayOf:              <T extends object>(object: ObjectOrType<T>, property: keyof T) => string,
	editComponents?:       <T extends object>(
		values: readonly MayEntity<T>[], type: Type<T>, field: ComponentField
	) => Promise<string | HtmlResponse>,
	fieldNameOf:            (property: keyof any) => string,
	fieldIdOf:              (property: keyof any) => string,
	ignoreTransformedValue: any,
	outputComponents?:      <T extends object>(
		values:         readonly MayEntity<T>[],
		type:           Type<T>,
		propertyOutput: (object: T, property: keyof T) => Promise<string>,
		field?:         ComponentField
	) => Promise<string | HtmlResponse>,
	propertyOutput:         <T extends object>(object: T, property: keyof T) => Promise<string>,
	representativeValueOf:  (object: object) => Promise<string>,
	routeOf:                (type: Type) => string,
	tr:                     (text: string) => string
}

const depends: Dependencies = {
	displayOf:              (_object, property) => property.toString(),
	fieldNameOf:            property => property.toString(),
	fieldIdOf:              property => property.toString(),
	ignoreTransformedValue: Symbol('ignoreTransformedValue'),
	propertyOutput:         async (object, property) => '' + await object[property],
	representativeValueOf:  async object => baseType(typeOf(object)).name,
	routeOf:                type => '/' + baseType(type).name,
	tr:                     text => text
}

const areMayEntity = (entries: unknown[]): boolean => (typeof entries[0] === 'object') && (entries[0] !== null)

async function collectionEdit<T extends object, PT extends object>(
	values: MayEntity<PT>[] = [], object: T, property: keyof T, scope?: ControlScope
) {
	const { id: fieldId, label, name: fieldName } = controlField(object, property, scope, depends)
	const type = new ReflectProperty(object, property).collectionType.elementType.type as Type<PT>
	if (componentOf(object, property)) {
		if (depends.editComponents) {
			return depends.editComponents(values, type, {
				caption:      label ? depends.tr(depends.displayOf(object, property)) : undefined,
				id:           fieldId,
				name:         fieldName,
				presentation: subFormOf(object, property),
				property:     String(property)
			})
		}
		return label + (values.length
			? await collectionOutput(values, object, property, new HtmlContainer(true))
			: '<table><caption>' + depends.tr('Empty') + '</caption></table>')
	}
	const entries = await Promise.all(values.map(async value => ({
		caption: await depends.representativeValueOf(value),
		id:      dataSource().isObjectConnected(value) ? String(value.id) : ''
	})))
	return linkedObjectsControl(entries, { id: fieldId, label, name: fieldName }, depends.routeOf(type) + '/summary')
}

function collectionInput<T extends object>(
	values: Record<string, MayEntity | string>, object: T, property: keyof T, data: Record<string, any>
) {
	if (componentOf(object, property)) {
		return values
			? componentCollectionInput(values, object, property)
			: depends.ignoreTransformedValue
	}
	const entries = Object.values(values)
	if (areMayEntity(entries)) {
		return Object.values(values)
	}
	delete object[property]
	const data_property_id: Record<string, string> = data[toField(property) + '_id']
	Object.assign(object, {
		[property.toString() + 'Ids']: Object.keys(values).map(key => +data_property_id[key]).filter(value => value)
	})
	return depends.ignoreTransformedValue
}

async function componentCollectionInput<T extends object, C extends object>(
	values: Record<string, unknown>, object: T, property: keyof T
): Promise<C[]> {
	if (!Array.isArray(values) && !areMayEntity(Object.values(values))) {
		return depends.ignoreTransformedValue
	}

	const type = new ReflectProperty(object, property).collectionType.elementType.lead as Type<C>
	if (!isAnyType(type)) throw new Error('Missing component type for ' + property.toString())

	const current = new Map<string, C>()
	for (const component of ((await object[property]) ?? []) as MayEntity<C>[]) {
		if ('id' in component && component.id) current.set(String(component.id), component)
	}

	const rows: { component: C, data?: RecursiveValueObject }[] = []
	for (const row of Object.values(values)) {
		if (row instanceof type) {
			if ('id' in row) {
				current.delete(String(row.id))
			}
			rows.push({ component: row })
			continue
		}
		if (isIdentifier(row)) {
			const component = current.get(String(row))
			if (!component) {
				throw new Error('Invalid component id')
			}
			current.delete(String(row))
			rows.push({ component })
			continue
		}
		if (!row || (typeof row !== 'object') || Array.isArray(row)) {
			throw new Error('Invalid component row')
		}
		const { id = '', ...fields } = row as RecursiveValueObject
		if ((typeof id !== 'string') && !Number.isSafeInteger(id)) {
			throw new Error('Invalid component id')
		}
		const existing = current.get(String(id))
		if (id && !existing) throw new Error('Invalid component id')
		current.delete(String(id))

		for (const field of Object.keys(fields)) {
			const name = toProperty(field.endsWith('_id') ? field.slice(0, -3) : field) as keyof C
			if (compositeOf(type, name)) delete fields[field]
		}
		rows.push({ component: existing ?? new type, data: fields })
	}

	for (const { component, data } of rows) {
		if (data) {
			await dataToObject(component, data)
		}
	}
	return rows.map(({ component }) => component)
}

async function collectionOutput<T extends object, PT extends object>(
	values: MayEntity<PT>[], object: T, property: keyof T, askFor: HtmlContainer
) {
	const fields = componentOf(object, property) && (subFormOf(object, property) === SubFields)
	if (fields && askFor) {
		askFor.container = false
	}
	// TODO values should always be defined
	if (!values?.length) {
		return ''
	}
	if (componentOf(object, property)) {
		const propertyType  = new ReflectProperty(object, property).collectionType
		const type          = propertyType.elementType.type as Type<PT>
		if (depends.outputComponents) {
			if (fields) {
				const { id, name } = controlField(object, property, undefined, depends)
				return depends.outputComponents(values, type, depends.propertyOutput, {
					id,
					name,
					presentation: SubFields,
					property:    String(property)
				})
			}
			return depends.outputComponents(values, type, depends.propertyOutput)
		}

		const propertyClass = new ReflectClass(type)
		const properties    = propertyClass.propertyNames.filter(property => !compositeOf(type, property))
		const html = []
		html.push('<table>')
		html.push(
			'<tr>'
			+ properties.map(property =>
				'<th>'
				+ depends.tr(depends.displayOf(type, property))
				+ '</th>'
			).join('')
			+ '</tr>')
		html.push(...await Promise.all(values.map(
			async value =>
				'<tr>'
				+ (await Promise.all(properties.map(async property =>
					'<td>'
					+ (await depends.propertyOutput(value, property))
					+ '</td>'
				))).join('')
				+ '</tr>'
		)))
		html.push('</table>')
		return html.join('\n')
	}
	if (askFor?.container) {
		askFor.container = false
		return '<ul' + (askFor.attributes ?? '') + '>'
			+ (await Promise.all(values.map(async object =>
				'<li>'
				+ (await depends.representativeValueOf(object))
				+ '</li>'
			))).sort().join('')
			+ '</ul>'
	}
	return (await Promise.all(values.map(object => depends.representativeValueOf(object)))).sort().join(', ')
}

export function initCollectionHtmlTransformers(dependencies: Partial<Dependencies> = {})
{
	Object.assign(depends, dependencies)
	setPropertyTypeTransformer(CollectionType, HTML, EDIT,   collectionEdit)
	setPropertyTypeTransformer(CollectionType, HTML, INPUT,  collectionInput)
	setPropertyTypeTransformer(CollectionType, HTML, OUTPUT, collectionOutput)
}

export function initCollectionTransformers(dependencies: Partial<Dependencies> = {})
{
	initCollectionHtmlTransformers(dependencies)
}
