package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/auth"
	"blood/apps/api/internal/catalog"
	"blood/apps/api/internal/config"
	"blood/apps/api/internal/database"
	"blood/apps/api/internal/game"
	"blood/apps/api/internal/httpapi"
)

func main() {
	if err := run(); err != nil {
		slog.Error("Сервер остановлен", "error", err)
		os.Exit(1)
	}
}

func run() error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	db, err := database.Open(cfg)
	if err != nil {
		return errors.New("не удалось подключиться к PostgreSQL; проверьте настройки DB_* и доступность БД")
	}
	// Локальный запуск и контейнер одинаково применяют схему и исходный каталог.
	migrationContext, cancelMigration := context.WithTimeout(context.Background(), 30*time.Second)
	err = database.Migrate(migrationContext, db)
	cancelMigration()
	if err != nil {
		return fmt.Errorf("не удалось применить миграции: %w", err)
	}
	engineContext, cancelEngine := context.WithTimeout(context.Background(), 5*time.Second)
	engineData, err := catalog.New(db).EngineData(engineContext)
	cancelEngine()
	if err != nil {
		return fmt.Errorf("не удалось загрузить правила из БД: %w", err)
	}
	if err := game.LoadCatalog(engineData); err != nil {
		return err
	}
	authService, err := auth.New(db)
	if err != nil {
		return errors.New("не удалось инициализировать авторизацию")
	}
	policy := access.NewWithDevMode(db, cfg.DevMode)
	recoveryContext, cancelRecovery := context.WithTimeout(context.Background(), 30*time.Second)
	err = policy.RecoverGames(recoveryContext)
	cancelRecovery()
	if err != nil {
		return errors.New("не удалось восстановить партии; API не запущен")
	}
	handler := httpapi.New(database.Ready(db), httpapi.Options{Auth: authService, Access: policy, Catalog: catalog.New(db), PublicOrigin: cfg.PublicOrigin, CookieSecure: cfg.CookieSecure})
	defer handler.Close()
	server := &http.Server{
		Addr: fmt.Sprintf(":%d", cfg.APIPort), Handler: handler,
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second,
		WriteTimeout: 15 * time.Second, IdleTimeout: 60 * time.Second,
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	serverErrors := make(chan error, 1)
	go func() {
		slog.Info("API запущен", "port", cfg.APIPort)
		serverErrors <- server.ListenAndServe()
	}()
	select {
	case err := <-serverErrors:
		if !errors.Is(err, http.ErrServerClosed) {
			return err
		}
	case <-ctx.Done():
		shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		return server.Shutdown(shutdown)
	}
	return nil
}
