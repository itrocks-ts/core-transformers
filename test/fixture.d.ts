import type { Binary } from '@itrocks/property-type'

export declare class BinaryEntry
{
	bytes?: Binary
}

export declare class Entry {
	date?: Date
	name: string
}

export declare class TimedEntry {
	date?: Date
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
