package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"

	"github.com/edorguez/been-there/backend/internal/platform/httpserver"
)

func main() {
	outPath := flag.String("out", "../packages/api-client/openapi.json", "Path to write OpenAPI 3.1 JSON spec")
	flag.Parse()

	cleanOut := filepath.Clean(*outPath)

	_, api := httpserver.New(httpserver.Dependencies{})
	raw, err := api.OpenAPI().MarshalJSON()
	if err != nil {
		fmt.Fprintf(os.Stderr, "marshal openapi: %v\n", err)
		os.Exit(1)
	}

	var pretty bytes.Buffer
	if err := json.Indent(&pretty, raw, "", "  "); err != nil {
		fmt.Fprintf(os.Stderr, "format openapi json: %v\n", err)
		os.Exit(1)
	}
	pretty.WriteByte('\n')

	//nolint:gosec // G703: developer CLI flag specifying OpenAPI export destination.
	if err := os.MkdirAll(filepath.Dir(cleanOut), 0o750); err != nil {
		fmt.Fprintf(os.Stderr, "create output dir: %v\n", err)
		os.Exit(1)
	}
	//nolint:gosec // G703: developer CLI flag specifying OpenAPI export destination.
	if err := os.WriteFile(cleanOut, pretty.Bytes(), 0o600); err != nil {
		fmt.Fprintf(os.Stderr, "write openapi file: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("OpenAPI 3.1 spec written to %s\n", cleanOut)
}
