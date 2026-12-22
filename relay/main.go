// lead-relay принимает анонимные ответы квиза с сайта и пересылает их одним сообщением в Telegram.
// Контакты и свободный текст не принимаются. Токен бота читается только из окружения; на диск ничего не пишется.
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
	"strings"
	"sync"
	"syscall"
	"time"
)

type question struct {
	Text    string
	Options []string
}

// Должно совпадать с src/scripts/home.js.
var questions = []question{
	{"Какая задача сейчас стоит перед компанией?", []string{
		"Навести порядок в инфраструктуре, связать системы (1С, CRM, БД) и снизить затраты",
		"Внедрить прикладной ИИ для работы с документами и заявками с учётом 152-ФЗ",
		"Задачи застряли между бизнесом и ИТ — нужен аудит и понятный план",
		"Разработать нестандартный веб-сервис, платформу или инструмент для клиентов",
		"Есть несколько проблем — нужен объективный взгляд архитектора со стороны",
	}},
	{"На каком этапе эта задача находится сейчас?", []string{
		"Свои специалисты или подрядчики есть, но проект буксует без ТЗ и архитектуры",
		"Пробовали решить через интегратора, готовый софт или пилот — результата нет",
		"Пока только идея на будущее, оцениваем варианты",
		"Процесс работает вручную и держится на постоянном контроле руководителей",
	}},
	{"Как устроена ваша ИТ-инфраструктура?", []string{
		"Единый контур (свои серверы или облако), доступ к данным есть",
		"Несколько систем (1С, CRM, базы, облака), данные между ними расходятся",
		"Закрытый внутренний контур со строгими требованиями безопасности и 152-ФЗ",
		"Инфраструктура только формируется, основная работа идёт в таблицах и чатах",
	}},
	{"Оценивали ли уже потери времени или переплату в деньгах?", []string{
		"Да, понимаем объём лишних расходов или потерь в рублях",
		"Проблему видим, но точный расчёт ещё не делали",
		"Нет, нужно посчитать вместе на этапе обследования",
	}},
	{"Кто со стороны компании будет участвовать в обсуждении?", []string{
		"Я сам (собственник / генеральный директор) или ИТ-директор с командой",
		"Операционный директор или руководитель направления",
		"Штатные инженеры или подрядчики, которым нужна архитектура и помощь в разработке",
		"Ответственного внутри компании пока не назначили",
	}},
	{"В какие сроки нужен первый ощутимый результат?", []string{
		"В ближайшие 2–4 недели",
		"В этом квартале",
		"В течение полугода",
		"Пока просто изучаю возможности",
	}},
}

// Только номера выбранных вариантов. Любые другие поля отклоняются,
// чтобы на сервер не попали контакты или свободный текст.
type lead struct {
	Answers []int `json:"answers"`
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

func validate(in *lead) error {
	if len(in.Answers) != len(questions) {
		return errors.New("answers")
	}
	for i, a := range in.Answers {
		if a < 0 || a >= len(questions[i].Options) {
			return errors.New("answers")
		}
	}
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
		return score, "🔥 Горячий", false
	case when == 3 || stage == 2:
		return score, "❄️ Холодный", true
	default:
		return score, "Тёплый", false
	}
}

func message(in lead) (string, bool) {
	score, label, cold := assess(in.Answers)
	var b strings.Builder
	fmt.Fprintf(&b, "%s · квиз FDE Craft\nГотовность: %d из 100\n\n", label, score)
	for i, q := range questions {
		fmt.Fprintf(&b, "%d. %s\n— %s\n", i+1, q.Text, q.Options[in.Answers[i]])
	}
	b.WriteString("\nАнонимно, без контактов. Если человек захочет обсудить задачу, он напишет в Telegram сам.")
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
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 2<<10))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&in); err != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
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
