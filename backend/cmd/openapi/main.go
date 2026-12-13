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

	if err := os.MkdirAll(filepath.Dir(*outPath), 0o750); err != nil {
		fmt.Fprintf(os.Stderr, "create output dir: %v\n", err)
		os.Exit(1)
	}
	if err := os.WriteFile(*outPath, pretty.Bytes(), 0o600); err != nil {
		fmt.Fprintf(os.Stderr, "write openapi file: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("OpenAPI 3.1 spec written to %s\n", *outPath)
}
