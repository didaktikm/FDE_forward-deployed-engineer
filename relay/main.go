// lead-relay принимает ответы квиза с сайта и пересылает их одним сообщением в Telegram.
// Токен бота читается только из окружения процесса; на диск ничего не пишется.
package main

import (
	"bytes"
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"regexp"
	"strings"
	"sync"
	"syscall"
	"time"
	"unicode/utf8"
)

type question struct {
	Text    string
	Options []string
}

// Должно совпадать с public/home.js.
var questions = []question{
	{"Что хотите внедрить?", []string{"Ассистент для сотрудников", "Автоматизация процесса", "Поиск по документам", "ИИ в продукте для клиентов", "Пока не знаем"}},
	{"На какой вы стадии?", []string{"В работе, нужно масштабировать", "Пилот есть, но не идёт в работу", "Только идея", "Затрудняюсь ответить"}},
	{"Где данные для задачи?", []string{"В одном месте и доступны", "Разбросаны по системам", "В закрытом контуре", "Не знаем"}},
	{"Как поймёте, что сработало?", []string{"Есть метрика и замер текущего процесса", "Есть ожидания без цифр", "Пока не думали"}},
	{"Кто будет внедрять?", []string{"Своя команда с опытом ML/LLM", "Разработчики без такого опыта", "Подрядчик", "Пока некому"}},
	{"Когда нужен результат?", []string{"В течение месяца", "В этом квартале", "В этом году", "Просто изучаем"}},
}

var (
	reTelegram = regexp.MustCompile(`^@?[A-Za-z0-9_]{5,32}$`)
	reEmail    = regexp.MustCompile(`^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$`)
)

type lead struct {
	Answers  []int  `json:"answers"`
	Telegram string `json:"telegram"`
	Email    string `json:"email"`
	Name     string `json:"name"`
	Task     string `json:"task"`
	Website  string `json:"website"` // поле-ловушка: люди его не видят
}

type config struct {
	listen, token, chatID, key, api string
}

func loadConfig() (config, error) {
	c := config{
		listen: envOr("LISTEN_ADDR", ":18089"),
		token:  os.Getenv("TELEGRAM_BOT_TOKEN"),
		chatID: os.Getenv("TELEGRAM_CHAT_ID"),
		key:    os.Getenv("RELAY_SHARED_KEY"),
		api:    strings.TrimRight(envOr("TELEGRAM_API", "https://api.telegram.org"), "/"),
	}
	if c.token == "" || c.chatID == "" || len(c.key) < 24 {
		return c, errors.New("нужны TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID и RELAY_SHARED_KEY длиной от 24 символов")
	}
	return c, nil
}

func envOr(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}

// Telegram API с хоста доступен только по IPv4, поэтому соединения идут только через tcp4.
func ipv4Client() *http.Client {
	d := &net.Dialer{Timeout: 5 * time.Second, KeepAlive: 30 * time.Second}
	tr := &http.Transport{
		DialContext: func(ctx context.Context, _, addr string) (net.Conn, error) {
			return d.DialContext(ctx, "tcp4", addr)
		},
		TLSHandshakeTimeout: 5 * time.Second,
		MaxIdleConns:        4,
		IdleConnTimeout:     60 * time.Second,
	}
	return &http.Client{Transport: tr, Timeout: 10 * time.Second}
}

type limiter struct {
	mu     sync.Mutex
	perIP  map[string][]time.Time
	global []time.Time
}

func (l *limiter) allow(ip string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	keep := func(ts []time.Time, win time.Duration) []time.Time {
		out := ts[:0]
		for _, t := range ts {
			if now.Sub(t) < win {
				out = append(out, t)
			}
		}
		return out
	}
	l.global = keep(l.global, time.Hour)
	if len(l.global) >= 60 {
		return false
	}
	if len(l.perIP) > 5000 {
		l.perIP = map[string][]time.Time{}
	}
	hits := keep(l.perIP[ip], 10*time.Minute)
	if len(hits) >= 5 {
		l.perIP[ip] = hits
		return false
	}
	l.perIP[ip] = append(hits, now)
	l.global = append(l.global, now)
	return true
}

func clean(s string, max int) string {
	s = strings.Map(func(r rune) rune {
		if r == '\n' || r == '\t' {
			return ' '
		}
		if r < 32 || r == 0x7f {
			return -1
		}
		return r
	}, strings.TrimSpace(s))
	if utf8.RuneCountInString(s) > max {
		s = string([]rune(s)[:max])
	}
	return s
}

func validate(in *lead) error {
	if len(in.Answers) != len(questions) {
		return errors.New("answers")
	}
	for i, a := range in.Answers {
		if a < 0 || a >= len(questions[i].Options) {
			return errors.New("answers")
		}
	}
	in.Telegram, in.Email = strings.TrimSpace(in.Telegram), strings.TrimSpace(in.Email)
	if in.Telegram == "" && in.Email == "" {
		return errors.New("contact")
	}
	if in.Telegram != "" && !reTelegram.MatchString(in.Telegram) {
		return errors.New("telegram")
	}
	if in.Email != "" && !reEmail.MatchString(in.Email) {
		return errors.New("email")
	}
	in.Name, in.Task = clean(in.Name, 80), clean(in.Task, 200)
	return nil
}

// Готовность (как на экране результата) и метка для сортировки заявок.
func assess(a []int) (score int, label string, cold bool) {
	pts := [][]int{{3, 3, 0, 1}, {3, 2, 2, 0}, {3, 1, 0}, {3, 1, 2, 0}}
	sum := pts[0][a[1]] + pts[1][a[2]] + pts[2][a[3]] + pts[3][a[4]]
	score = (sum*100 + 6) / 12
	stage, when := a[1], a[5]
	switch {
	case stage <= 1 && when <= 1:
		return score, "🔥 Горячая заявка", false
	case when == 3 || stage == 2:
		return score, "❄️ Холодная заявка", true
	default:
		return score, "Тёплая заявка", false
	}
}

func message(in lead) (string, bool) {
	score, label, cold := assess(in.Answers)
	var b strings.Builder
	fmt.Fprintf(&b, "%s · FDE Craft\nГотовность: %d из 100\n\n", label, score)
	for i, q := range questions {
		fmt.Fprintf(&b, "%d. %s\n— %s\n", i+1, q.Text, q.Options[in.Answers[i]])
	}
	b.WriteString("\nКонтакт:")
	if in.Telegram != "" {
		fmt.Fprintf(&b, " Telegram @%s", strings.TrimPrefix(in.Telegram, "@"))
	}
	if in.Email != "" {
		fmt.Fprintf(&b, " %s", in.Email)
	}
	if in.Name != "" {
		fmt.Fprintf(&b, "\nИмя: %s", in.Name)
	}
	if in.Task != "" {
		fmt.Fprintf(&b, "\nЗадача: %s", in.Task)
	}
	return b.String(), cold
}

type server struct {
	cfg    config
	client *http.Client
	lim    *limiter
}

func (s *server) send(ctx context.Context, text string, silent bool) error {
	body, _ := json.Marshal(map[string]any{
		"chat_id": s.cfg.chatID, "text": text,
		"disable_notification": silent, "link_preview_options": map[string]bool{"is_disabled": true},
	})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.cfg.api+"/bot"+s.cfg.token+"/sendMessage", bytes.NewReader(body))
	if err != nil {
		return errors.New("request")
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := s.client.Do(req)
	if err != nil {
		// Ошибка клиента содержит URL с токеном: в журнал попадает только тип сбоя.
		var ne net.Error
		if errors.As(err, &ne) && ne.Timeout() {
			return errors.New("telegram timeout")
		}
		return errors.New("telegram unreachable")
	}
	defer resp.Body.Close()
	io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("telegram status %d", resp.StatusCode)
	}
	return nil
}

func (s *server) lead(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", "POST")
		http.Error(w, "method", http.StatusMethodNotAllowed)
		return
	}
	if subtle.ConstantTimeCompare([]byte(r.Header.Get("X-Relay-Key")), []byte(s.cfg.key)) != 1 {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}
	ip := r.Header.Get("X-Client-IP")
	if ip == "" {
		ip, _, _ = net.SplitHostPort(r.RemoteAddr)
	}
	var in lead
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8<<10))
	if err := dec.Decode(&in); err != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	if in.Website != "" { // бот заполнил ловушку: отвечаем как обычно и ничего не шлём
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if err := validate(&in); err != nil {
		http.Error(w, "invalid "+err.Error(), http.StatusUnprocessableEntity)
		return
	}
	if !s.lim.allow(ip, time.Now()) {
		http.Error(w, "too many requests", http.StatusTooManyRequests)
		return
	}
	text, cold := message(in)
	if err := s.send(r.Context(), text, cold); err != nil {
		log.Printf("lead not delivered: %v", err)
		http.Error(w, "upstream", http.StatusBadGateway)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func main() {
	cfg, err := loadConfig()
	if err != nil {
		log.Fatal(err)
	}
	s := &server{cfg: cfg, client: ipv4Client(), lim: &limiter{perIP: map[string][]time.Time{}}}
	mux := http.NewServeMux()
	mux.HandleFunc("/api/lead", s.lead)
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, _ *http.Request) { io.WriteString(w, "ok") })
	srv := &http.Server{Addr: cfg.listen, Handler: mux, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 20 * time.Second}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, syscall.SIGINT)
	defer stop()
	go func() {
		<-ctx.Done()
		sh, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		srv.Shutdown(sh)
	}()
	log.Printf("lead-relay listening on %s", cfg.listen)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}
