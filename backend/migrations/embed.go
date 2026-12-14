package migrations

import "embed"

// FS embeds all goose SQL migration files for runtime and test execution.
//
//go:embed *.sql
var FS embed.FS
