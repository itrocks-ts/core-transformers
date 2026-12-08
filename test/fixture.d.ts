import type { Binary } from '@itrocks/property-type'

export declare class BinaryEntry
{
	bytes?: Binary
}

export declare class Entry {
	name: string
}

export declare class RowLink {
	name: string
}

export declare class Row {
	active: boolean
	code: string
	link: RowLink
	order: number
	owner: object
}

export declare class Collection {
	rows: Row[]
}
