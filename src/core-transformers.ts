import { Dependencies as CollectionTypeDependencies } from './collection-type'
import { initCollectionTransformers }                 from './collection-type'
import { initContainerTransformers }                  from './container'
import { Dependencies as PrimitiveDependencies }      from './primitive'
import { initPrimitiveTransformers }                  from './primitive'
import { Dependencies as StoreDependencies }          from './store'
import { setStoreDependencies }                       from './store'

type Dependencies = CollectionTypeDependencies & PrimitiveDependencies & StoreDependencies

export {
	initCollectionHtmlTransformers,
	initCollectionTransformers
} from './collection-type'

export {
	HtmlContainer,
	initContainerTransformers
} from './container'

export {
	formatDate,
	initBigintHtmlTransformers,
	initBooleanHtmlTransformers,
	initBooleanSqlTransformers,
	initDateHtmlTransformers,
	initDateSqlTransformers,
	initDefaultHtmlEditTransformers,
	initNumberHtmlTransformers,
	initPrimitiveTransformers,
	setCorePrimitiveDependencies,
	setPrimitiveDependencies
} from './primitive'

export {
	initStoreHtmlTransformers,
	initStoreSqlTransformers,
	initStoreTransformers,
	setStoreDependencies,
	setStoreHtmlDependencies,
	setStoreSqlDependencies,
	storeOutput
} from './store'

export function initCoreTransformers(dependencies: Partial<Dependencies>)
{
	initCollectionTransformers(dependencies)
	initContainerTransformers()
	initPrimitiveTransformers(dependencies)
	setStoreDependencies(dependencies)
}
