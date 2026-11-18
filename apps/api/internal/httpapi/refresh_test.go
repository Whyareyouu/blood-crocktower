package httpapi

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"

	"blood/apps/api/internal/auth"
	"blood/apps/api/internal/contracts"
)

func TestAccessExpiryRefreshRotationAndReplay(t *testing.T) {
	h, db := setup(t)
	b := newBrowser()
	created := b.signIn(t, h, "refresh_player", true)
	otherDevice := newBrowser()
	otherDevice.signIn(t, h, "refresh_player", false)
	access := *b.cookies[sessionCookie]
	refresh := *b.cookies[refreshCookie]
	if refresh.Name != "blood_refresh" || !refresh.HttpOnly || !refresh.Secure || refresh.SameSite != http.SameSiteStrictMode || refresh.MaxAge != int(auth.RefreshLifetime.Seconds()) {
		t.Fatal("refresh-cookie не защищена")
	}
	if access.Value == refresh.Value {
		t.Fatal("токены должны различаться")
	}
	var stored auth.RefreshToken
	if err := db.Where(&auth.RefreshToken{TokenHash: auth.Digest(refresh.Value)}).Take(&stored).Error; err != nil || stored.TokenHash == refresh.Value {
		t.Fatal("refresh должен храниться хешем", err)
	}
	if err := db.Model(&auth.Session{}).Where(&auth.Session{TokenHash: auth.Digest(access.Value)}).Update("expires_at", time.Now().Add(-time.Minute)).Error; err != nil {
		t.Fatal(err)
	}
	w := b.request(h, "GET", "/api/v1/auth/session", "")
	if w.Code != 401 || !strings.Contains(w.Body.String(), "access_expired") {
		t.Fatalf("expiry: %d %s", w.Code, w.Body)
	}
	b.prepare(t, h)
	w = b.request(h, "POST", "/api/v1/auth/refresh", "{}")
	if w.Code != 200 {
		t.Fatalf("refresh: %d %s", w.Code, w.Body)
	}
	var session contracts.Session
	if err := json.Unmarshal(w.Body.Bytes(), &session); err != nil || session.User != created.User {
		t.Fatal("refresh изменил аккаунт", err)
	}
	if b.cookies[sessionCookie].Value == access.Value || b.cookies[refreshCookie].Value == refresh.Value {
		t.Fatal("пара не ротирована")
	}
	if w := b.request(h, "GET", "/api/v1/auth/session", ""); w.Code != 200 {
		t.Fatal("новый access не принят")
	}
	stolen := newBrowser()
	stolen.cookies[refreshCookie] = &refresh
	stolen.prepare(t, h)
	if w := stolen.request(h, "POST", "/api/v1/auth/refresh", "{}"); w.Code != 401 {
		t.Fatal("повторный refresh принят")
	}
	if w := b.request(h, "GET", "/api/v1/auth/session", ""); w.Code != 401 {
		t.Fatal("повторный refresh не отозвал семейство")
	}
	if w := otherDevice.request(h, "GET", "/api/v1/auth/session", ""); w.Code != 200 {
		t.Fatal("повторный refresh отозвал другое устройство")
	}
}

func TestRefreshWithoutAccessAndLogoutRevocation(t *testing.T) {
	h, db := setup(t)
	b := newBrowser()
	b.signIn(t, h, "refresh_only", true)
	delete(b.cookies, sessionCookie)
	b.prepare(t, h)
	if w := b.request(h, "POST", "/api/v1/auth/refresh", "{}"); w.Code != 200 {
		t.Fatalf("refresh без access: %d %s", w.Code, w.Body)
	}
	refresh := *b.cookies[refreshCookie]
	b.prepare(t, h)
	if w := b.request(h, "POST", "/api/v1/auth/logout", ""); w.Code != 204 {
		t.Fatal("выход не выполнен")
	}
	if b.cookies[sessionCookie] != nil || b.cookies[refreshCookie] != nil {
		t.Fatal("cookies не удалены")
	}
	var count int64
	if err := db.Model(&auth.RefreshToken{}).Where(&auth.RefreshToken{TokenHash: auth.Digest(refresh.Value)}).Count(&count).Error; err != nil || count != 0 {
		t.Fatal("refresh не отозван", err)
	}
	b.cookies[refreshCookie] = &refresh
	b.prepare(t, h)
	if w := b.request(h, "POST", "/api/v1/auth/refresh", "{}"); w.Code != 401 {
		t.Fatal("выход позволил восстановить сессию")
	}
}

func TestRefreshExpiryAndCSRF(t *testing.T) {
	h, db := setup(t)
	b := newBrowser()
	b.signIn(t, h, "refresh_expiry", true)
	b.csrf = ""
	if w := b.request(h, "POST", "/api/v1/auth/refresh", "{}"); w.Code != 403 {
		t.Fatal("refresh без CSRF принят")
	}
	b.prepare(t, h)
	if err := db.Model(&auth.RefreshToken{}).Where(&auth.RefreshToken{TokenHash: auth.Digest(b.cookies[refreshCookie].Value)}).Update("expires_at", time.Now().Add(-time.Minute)).Error; err != nil {
		t.Fatal(err)
	}
	if w := b.request(h, "POST", "/api/v1/auth/refresh", "{}"); w.Code != 401 {
		t.Fatal("истёкший refresh принят")
	}
}
