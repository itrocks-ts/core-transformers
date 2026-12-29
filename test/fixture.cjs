const { File } = require('@itrocks/class-file')
const { Component, Composite } = require('@itrocks/composition')

class BinaryEntry
{
	bytes
}

class Collection {
	rows = []
}

class Entry {
	date
}

class Row {
	active = false
	code = 'assigned'
	link
	order = 0
	owner
}

class RowLink {}

class TimedEntry {
	date
}

Component()(Collection.prototype, 'rows')
Composite()(Row.prototype, 'owner')
File(__filename)(BinaryEntry)
File(__filename)(Collection)
File(__filename)(Entry)
File(__filename)(Row)
File(__filename)(RowLink)
File(__filename)(TimedEntry)

module.exports = { BinaryEntry, Collection, Entry, Row, RowLink, TimedEntry }
