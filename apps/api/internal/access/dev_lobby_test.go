package access

import (
	"context"
	"errors"
	"testing"

	"blood/apps/api/internal/game"
)

func TestDevLobbyDisabledBeforeDatabaseAccess(t *testing.T) {
	if err := New(nil).FillDevLobby(context.Background(), "owner", "room"); !errors.Is(err, ErrDenied) {
		t.Fatalf("вне режима разработки ожидался отказ: %v", err)
	}
}

func TestDevRoleDealStopsForRealPlayer(t *testing.T) {
	state := &game.State{Players: []game.Player{
		{ID: devPlayerPrefix + "1", Seat: 0, Role: "chef"},
		{ID: "human", Seat: 1, Role: "monk"},
		{ID: devPlayerPrefix + "2", Seat: 2, Role: "imp"},
	}}
	state.EnableRoleDeal()
	if err := New(nil).advanceDevRoleDeal(state); err != nil || len(state.Deal.Taken) != 0 {
		t.Fatalf("в обычном режиме выбор карт не должен продвигаться: %v", err)
	}
	dev := NewWithDevMode(nil, true)
	if err := dev.advanceDevRoleDeal(state); err != nil || state.Deal.TurnID != "human" || len(state.Deal.Taken) != 1 {
		t.Fatalf("раздача должна остановиться на ходе игрока: %+v, %v", state.Deal, err)
	}
	if err := game.Apply(state, "human", false, game.Command{Kind: "take_card", Number: 2}); err != nil {
		t.Fatal(err)
	}
	if err := dev.advanceDevRoleDeal(state); err != nil || state.Deal.TurnID != "" || len(state.Deal.Taken) != 3 {
		t.Fatalf("раздача должна завершиться после выбора игрока: %+v, %v", state.Deal, err)
	}
}
