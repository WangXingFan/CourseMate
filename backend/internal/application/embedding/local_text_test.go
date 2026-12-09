package embedding

import (
	"context"
	"strings"
	"testing"

	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/extraction"
	appstorage "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/application/objectstorage"
	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/conversation"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/config"
	storage "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/objectstorage"
	storageport "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/ports/objectstorage"
)

func TestLocalTextIndexBuildsChunksWithoutEmbeddingConfiguration(t *testing.T) {
	cfg := config.Config{RAGEnabled: true, RAGRetrievalMode: config.RAGRetrievalModeFullText, EmbedChunkSizeTokens: 32, EmbedChunkOverlapTokens: 4}
	runtime := config.NewRuntime(cfg)
	store := storage.NewLocal(t.TempDir())
	text := strings.Repeat("卷积用于计算系统响应。\n", 30)
	if _, err := store.Put(t.Context(), "extracted/notes.txt", strings.NewReader(text), storage.PutOptions{}); err != nil {
		t.Fatal(err)
	}
	extract := extraction.NewServiceWithRuntime(runtime, extraction.EngineFactories{})
	extract.SetObjectStoreProvider(appstorage.NewRuntimeProvider(runtime, func(context.Context, config.Config) (storageport.Store, error) { return store, nil }))
	repo := &reindexRepo{processing: &domain.FileObjectProcessing{ExtractStatus: "ready", ExtractStoragePath: "extracted/notes.txt"}}
	service := newTestService(cfg, repo, extract, nil, nil)
	file := domain.FileObject{ID: 10, FileID: "notes", UserID: 7, FileName: "notes.txt", MimeType: "text/plain", FileCategory: "text", StoragePath: "source/notes.txt", Status: "active"}
	chunks, vectors, err := service.buildFileChunks(t.Context(), file, cfg, configuredModelSignature(cfg))
	if err != nil || len(chunks) < 2 || len(vectors) != 0 {
		t.Fatalf("local chunking: %d chunks, %d vectors, %v", len(chunks), len(vectors), err)
	}
	if !strings.HasPrefix(chunks[0].EmbeddingSignature, "local-text-v1:") {
		t.Fatal("missing local index signature")
	}
	if !service.ShouldTrigger(file) {
		t.Fatal("local document chunking did not run when external embedding is disabled")
	}
	if available, _, err := service.indexingAvailable(t.Context(), cfg); !available || err != nil || repo.vectorAvailableCalls != 0 {
		t.Fatal("local indexing checked a vector extension")
	}
	if err := service.ProcessFile(t.Context(), file); err != nil {
		t.Fatal(err)
	}
	if len(repo.statusHistory) == 0 || repo.statusHistory[len(repo.statusHistory)-1] != "ready" {
		t.Fatalf("local index not ready: %v", repo.statusHistory)
	}
}
