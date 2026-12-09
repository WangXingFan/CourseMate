package conversation

import (
	"testing"
	"time"

	domain "github.com/DEEIX-AI/DEEIX-Chat/backend/internal/domain/conversation"
	"github.com/DEEIX-AI/DEEIX-Chat/backend/internal/infra/persistence/models"
)

func TestLocalChunksNeedNoVectorExtensionAndKeepClassroomScope(t *testing.T) {
	db := openConversationRepositoryTestDB(t)
	if err := db.AutoMigrate(&models.FileChunk{}, &models.KnowledgeBaseFile{}, &models.Classroom{}, &models.ClassroomStudent{}, &models.User{}); err != nil {
		t.Fatal(err)
	}
	teacher := models.User{BaseModel: models.BaseModel{ID: 9}, PublicID: "teacher", Username: "teacher", Role: "teacher"}
	if err := db.Create(&teacher).Error; err != nil {
		t.Fatal(err)
	}
	class := models.Classroom{ControlPlaneModel: models.ControlPlaneModel{ID: 1}, PublicID: "class", TeacherID: 9, Name: "课堂"}
	if err := db.Create(&class).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&models.ClassroomStudent{ClassroomID: 1, StudentID: 7}).Error; err != nil {
		t.Fatal(err)
	}
	base := models.KnowledgeBase{PublicID: "teacher-notes", Scope: "user", OwnerUserID: 9, Name: "教师讲义", Enabled: true}
	if err := db.Create(&base).Error; err != nil {
		t.Fatal(err)
	}
	file := models.FileObject{FileID: "notes", UserID: 9, Status: "active", EmbedStatus: "processing", EmbedSignature: "local-text-v1:1024:64"}
	if err := db.Create(&file).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&models.KnowledgeBaseFile{KnowledgeBaseID: base.ID, FileObjectID: file.ID}).Error; err != nil {
		t.Fatal(err)
	}
	repo := NewRepo(db)
	chunks := []domain.FileChunk{
		{FileObjID: file.ID, UserID: 9, Content: "卷积用于计算线性时不变系统的零状态响应。", Modality: "text", EmbeddingSignature: file.EmbedSignature, CreatedAt: time.Now()},
		{FileObjID: file.ID, UserID: 9, ChunkIndex: 1, Content: "傅里叶变换用于频域分析。", Modality: "text", EmbeddingSignature: file.EmbedSignature, CreatedAt: time.Now()},
	}
	if published, err := repo.ReplaceFileChunks(t.Context(), file.ID, file.EmbedSignature, chunks, nil); err != nil || !published {
		t.Fatalf("text chunks: %v %v", published, err)
	}
	for _, actor := range []uint{7, 9, 8} {
		found, err := repo.BM25SearchFileChunks(t.Context(), actor, []uint{file.ID}, "请解释卷积如何计算系统响应", 5)
		if err != nil {
			t.Fatal(err)
		}
		if actor == 8 {
			if len(found) != 0 {
				t.Fatal("outsider retrieved teacher material")
			}
		} else if len(found) == 0 || found[0].Content != chunks[0].Content {
			t.Fatalf("Chinese retrieval for %d: %+v", actor, found)
		}
	}
	if found, err := repo.BM25SearchFileChunks(t.Context(), 7, []uint{file.ID}, "potatoes", 5); err != nil || len(found) != 0 {
		t.Fatalf("unrelated query: %+v %v", found, err)
	}
}
