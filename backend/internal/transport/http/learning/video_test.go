package learning

import (
	"encoding/json"
	"net/http"
	"testing"
)

func TestVideoProgressIsolatedAcrossUsersAndLessons(t *testing.T) {
	router := testRouter(t)
	const path = "/learning/lessons/ss-2-5/video-progress"
	read := func(id uint, method, url, body string) LearningVideoProgressResponse {
		t.Helper()
		w := request(t, router, id, method, url, body, "student")
		var result struct {
			Data LearningVideoProgressResponse `json:"data"`
		}
		if w.Code != 200 || w.Header().Get("Cache-Control") != "no-store" || json.Unmarshal(w.Body.Bytes(), &result) != nil {
			t.Fatalf("%d %s", w.Code, w.Body)
		}
		return result.Data
	}
	const partial = `{"positionMs":90000,"ranges":[{"startMs":84000,"endMs":90000},{"startMs":0,"endMs":8000}]}`
	for range 2 {
		item := read(1, http.MethodPut, path, partial)
		if item.WatchedMS != 14000 || item.Completed || item.PositionMS != 90000 {
			t.Fatalf("skips or retries inflated progress: %+v", item)
		}
	}
	if item := read(1, http.MethodGet, path, ""); item.PositionMS != 90000 || item.WatchedMS != 14000 {
		t.Fatal(item)
	}
	if read(2, http.MethodGet, path, "").WatchedMS != 0 || read(1, http.MethodGet, "/learning/lessons/ss-b-10/video-progress", "").WatchedMS != 0 {
		t.Fatal("progress leaked")
	}
	full := read(1, http.MethodPut, path, `{"positionMs":0,"ranges":[{"startMs":5000,"endMs":85000}]}`)
	if full.WatchedMS != 90000 || !full.Completed || full.PositionMS != 0 {
		t.Fatal(full)
	}
	if w := request(t, router, 0, http.MethodGet, path, ""); w.Code != 401 {
		t.Fatal(w.Code)
	}
	if w := request(t, router, 1, http.MethodPut, path, `{"positionMs":4,"ranges":[{"startMs":2,"endMs":500000}]}`); w.Code != 400 {
		t.Fatal(w.Code)
	}
	if w := request(t, router, 1, http.MethodGet, "/learning/lessons/unknown/video-progress", ""); w.Code != 400 {
		t.Fatal(w.Code)
	}
}
