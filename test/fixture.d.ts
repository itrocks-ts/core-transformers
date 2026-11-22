export declare class Entry {
	name: string
}

export declare class RowLink {
	name: string
}

export declare class Row {
	active: boolean
	link: RowLink
	order: number
	owner: object
}

export declare class Collection {
	rows: Row[]
}
