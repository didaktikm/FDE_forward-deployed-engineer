package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func newTest(t *testing.T, tgStatus int) (*server, *httptest.Server, *int32) {
	var calls int32
	tg := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&calls, 1)
		if !strings.HasSuffix(r.URL.Path, "/sendMessage") {
			t.Errorf("path %s", r.URL.Path)
		}
		w.WriteHeader(tgStatus)
	}))
	t.Cleanup(tg.Close)
	s := &server{cfg: config{token: "T", chatID: "1", key: strings.Repeat("k", 32), api: tg.URL}, client: tg.Client(), lim: &limiter{perIP: map[string][]time.Time{}}}
	return s, tg, &calls
}

func post(s *server, key, body string) int {
	r := httptest.NewRequest(http.MethodPost, "/api/lead", strings.NewReader(body))
	r.Header.Set("X-Relay-Key", key)
	r.Header.Set("X-Client-IP", "203.0.113.7")
	w := httptest.NewRecorder()
	s.lead(w, r)
	return w.Code
}

const good = `{"answers":[1,1,2,0,1,0],"telegram":"@test_user","email":"","name":"Анна","task":"Поиск"}`

func TestLead(t *testing.T) {
	s, _, calls := newTest(t, 200)
	k := s.cfg.key
	cases := []struct {
		name, key, body string
		want            int
	}{
		{"no key", "", good, 403},
		{"ok", k, good, 204},
		{"honeypot", k, `{"answers":[1,1,2,0,1,0],"telegram":"@test_user","website":"x"}`, 204},
		{"no contact", k, `{"answers":[1,1,2,0,1,0]}`, 422},
		{"bad answer", k, `{"answers":[9,1,2,0,1,0],"email":"a@b.ru"}`, 422},
		{"short answers", k, `{"answers":[1],"email":"a@b.ru"}`, 422},
		{"bad email", k, `{"answers":[1,1,2,0,1,0],"email":"nope"}`, 422},
		{"garbage", k, `{`, 400},
	}
	for _, c := range cases {
		if got := post(s, c.key, c.body); got != c.want {
			t.Errorf("%s: got %d want %d", c.name, got, c.want)
		}
	}
	if *calls != 1 {
		t.Errorf("telegram calls %d, want 1", *calls)
	}
}

func TestRateLimit(t *testing.T) {
	s, _, _ := newTest(t, 200)
	for i := 0; i < 5; i++ {
		if got := post(s, s.cfg.key, good); got != 204 {
			t.Fatalf("request %d: %d", i, got)
		}
	}
	if got := post(s, s.cfg.key, good); got != 429 {
		t.Fatalf("6th: %d", got)
	}
}

func TestUpstreamFailure(t *testing.T) {
	s, _, _ := newTest(t, 401)
	if got := post(s, s.cfg.key, good); got != 502 {
		t.Fatalf("got %d", got)
	}
}

func TestAssess(t *testing.T) {
	cases := []struct {
		a     []int
		label string
		cold  bool
	}{
		{[]int{0, 1, 0, 0, 0, 0}, "Горячая", false},
		{[]int{0, 2, 0, 0, 0, 0}, "Холодная", true},
		{[]int{0, 0, 0, 0, 0, 3}, "Холодная", true},
		{[]int{0, 3, 0, 0, 0, 2}, "Тёплая", false},
	}
	for _, c := range cases {
		score, label, cold := assess(c.a)
		if !strings.Contains(label, c.label) || cold != c.cold || score < 0 || score > 100 {
			t.Errorf("%v: %s %v %d", c.a, label, cold, score)
		}
	}
	if s, _, _ := assess([]int{0, 0, 0, 0, 0, 0}); s != 100 {
		t.Errorf("max score %d", s)
	}
}

func TestMessageCleansInput(t *testing.T) {
	in := lead{Answers: []int{0, 0, 0, 0, 0, 0}, Email: "a@b.ru", Name: "Имя\nс\u0007переносом", Task: strings.Repeat("я", 500)}
	if err := validate(&in); err != nil {
		t.Fatal(err)
	}
	text, _ := message(in)
	if strings.Contains(text, "\u0007") || strings.Contains(text, "Имя\nс") {
		t.Error("control characters leaked")
	}
	i := strings.Index(text, "Задача: ")
	if i < 0 || len([]rune(text[i+len("Задача: "):])) != 200 {
		t.Error("task not truncated to 200 characters")
	}
}
