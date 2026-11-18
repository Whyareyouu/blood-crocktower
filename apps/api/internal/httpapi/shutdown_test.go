package httpapi

import (
	"context"
	"net/http/httptest"
	"testing"
	"time"
)

func TestHandlerCloseDrainsWebSocketWorkers(t *testing.T) {
	h, _ := setup(t)
	srv := httptest.NewServer(h)
	defer srv.Close()
	b := newBrowser()
	b.signIn(t, h, "shutdown_player", true)
	c, _, err := dial(t, srv.URL, b, testOrigin, []string{"blood.v1"})
	if err != nil {
		t.Fatal(err)
	}
	defer c.CloseNow()
	exchange(t, c, command("rooms.subscribe", `{}`))
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	closed := make(chan struct{})
	go func() {
		defer close(closed)
		for {
			if _, _, err := c.Read(ctx); err != nil {
				return
			}
		}
	}()
	h.(*Handler).Close()
	<-closed
	h.(*Handler).Close()
	hub := &h.(*Handler).server.sockets
	hub.mu.Lock()
	defer hub.mu.Unlock()
	if !hub.closing || len(hub.connections) != 0 {
		t.Fatal("Close вернулся до завершения обработчиков WebSocket")
	}
}
