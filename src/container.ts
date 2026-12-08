import { readOnlyOutputDependsOn } from '@itrocks/form-controls'
import { HTML }                    from '@itrocks/transformer'
import { setFormatTransformer }    from '@itrocks/transformer'

export class HtmlContainer
{

	constructor(public mandatoryContainer: boolean, public container = true, public attributes = '')
	{}

}

function formatContainer(value: any, askFor: HtmlContainer)
{
	if (!(askFor.container && askFor.mandatoryContainer)) return value

	const startTag = '<div' + (askFor.attributes ?? '') + '>'
	if ((value != null) && (typeof value === 'object') && value.toString) {
		const valueString = value.toString()
		for (const propertyName in value) {
			const propertyValue = value[propertyName]
			if ((typeof propertyValue === 'string') && (propertyValue === valueString)) {
				value[propertyName] = startTag + propertyValue + '</div>'
			}
		}
		return value
	}
	return startTag + (value ?? '') + '</div>'
}

export function initContainerTransformers()
{
	setFormatTransformer(HTML, formatContainer)
	readOnlyOutputDependsOn(async (render, attributes) => {
		const container = new HtmlContainer(true, true, attributes)
		return formatContainer(await render(container), container)
	})
}
