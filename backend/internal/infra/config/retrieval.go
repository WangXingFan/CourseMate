package config

// LocalTextRetrieval reports whether document indexing and query retrieval run
// locally without an external embedding provider.
func (c Config) LocalTextRetrieval() bool {
	return c.RAGRetrievalMode == RAGRetrievalModeFullText
}
