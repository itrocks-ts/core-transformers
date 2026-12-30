import { baseType }                   from '@itrocks/class-type'
import { StringObject }               from '@itrocks/class-type'
import { Type }                       from '@itrocks/class-type'
import { typeOf }                     from '@itrocks/class-type'
import { representativeOf }           from '@itrocks/class-view'
import { controlField }               from '@itrocks/form-controls'
import { ControlScope }               from '@itrocks/form-controls'
import { escapeHtml }                 from '@itrocks/form-controls'
import { FieldDependencies }          from '@itrocks/form-controls'
import { objectControl }              from '@itrocks/form-controls'
import { ReflectProperty }            from '@itrocks/reflect'
import { dataSource }                 from '@itrocks/storage'
import { Entity }                     from '@itrocks/storage'
import { MayEntity }                  from '@itrocks/storage'
import { storeOf }                    from '@itrocks/store'
import { EDIT, HTML, INPUT }          from '@itrocks/transformer'
import { OUTPUT, SAVE }               from '@itrocks/transformer'
import { setPropertyTypeTransformer } from '@itrocks/transformer'
import { SQL }                        from '@itrocks/transformer'

export type SqlDependencies = {
	ignoreTransformedValue: any
}

export type Dependencies = FieldDependencies & SqlDependencies & {
	representativeValueOf: (object: object) => Promise<string>,
	routeOf:               (type: Type) => string
}

const depends: Dependencies = {
	displayOf:              (_object, property) => property.toString(),
	fieldIdOf:              property => property.toString(),
	fieldNameOf:            property => property.toString(),
	ignoreTransformedValue: Symbol('ignoreTransformedValue'),
	representativeValueOf:  async object => baseType(typeOf(object)).name,
	routeOf:                type => '/' + baseType(type).name,
	tr:                     text => text
}

export function initStoreHtmlTransformers(target: Type)
{
	setPropertyTypeTransformer(target, HTML, EDIT,   storeEdit)
	setPropertyTypeTransformer(target, HTML, INPUT,  storeInput)
	setPropertyTypeTransformer(target, HTML, OUTPUT, storeOutput)
}

export function initStoreSqlTransformers(target: Type)
{
	setPropertyTypeTransformer(target, SQL, SAVE, storeSave)
}

export function initStoreTransformers(target: Type)
{
	initStoreHtmlTransformers(target)
	initStoreSqlTransformers(target)
}

export function setStoreDependencies(dependencies: Partial<Dependencies>)
{
	Object.assign(depends, dependencies)
}

export const setStoreHtmlDependencies = setStoreDependencies

export const setStoreSqlDependencies: (dependencies: Partial<SqlDependencies>) => void = setStoreDependencies

async function storeCaption(value?: MayEntity)
{
	return value
		? depends.representativeValueOf(value)
		: ''
}

async function storeEdit<T extends object>(
	value: Entity | undefined, object: T, property: keyof T, scope?: ControlScope
) {
	const type    = new ReflectProperty(object, property).type.type as Type
	const owner   = typeOf(object)
	const caption = await storeCaption(value)
	const fetch   = depends.routeOf((baseType(type) === baseType(owner)) ? owner : type) + '/summary'
	return objectControl(caption, value?.id, fetch, controlField(object, property, scope, depends))
}

function storeInput<T extends object>(
	value: MayEntity | string | undefined, object: T, property: keyof T, data: StringObject
) {
	const propertyId = (property.toString() + 'Id') as keyof T
	const fieldId    = depends.fieldNameOf(propertyId)
	const id         = +data[fieldId]
	const idCompare  = (propertyId in object)
		? object[propertyId]
		: (value as Entity | undefined)?.id
	if (id === idCompare) {
		return depends.ignoreTransformedValue
	}
	delete object[property]
	if (fieldId in data) {
		delete object[propertyId]
	}
	if (id) {
		Object.assign(object, { [propertyId]: id })
	}
	else if ((typeof value === 'object')) {
		Object.assign(object, { [property]: value })
	}
	else if ((typeof value === 'string') && (value !== '')) {
		const reflectProperty = new ReflectProperty(object, property)
		const newObject: any  = new (reflectProperty.type.type as Type)(value)
		const representative  = representativeOf(newObject)[0]
		if (representative && (newObject[representative] === undefined)) {
			newObject[representative] = value
		}
		Object.assign(object, { [property]: newObject })
	}
	else if (fieldId in data) {
		Object.assign(object, { [property]: undefined })
	}
	return depends.ignoreTransformedValue
}

export async function storeOutput(value: MayEntity | undefined)
{
	return escapeHtml(await storeCaption(value))
}

async function storeSave<T extends object>(value: MayEntity | undefined, object: T, property: keyof T, record: any)
{
	const dao = dataSource()
	if (value && !dao.isObjectConnected(value)) {
		await dao.save(value)
	}
	const columnId = storeOf(object, property) + '_id'
	const id       = (value && dao.isObjectConnected(value))
		? value.id
		: record[columnId]
	record[columnId] = id ?? null
	return depends.ignoreTransformedValue
}
