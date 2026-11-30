package access_test

import (
	"context"
	"fmt"
	"testing"

	"blood/apps/api/internal/access"
	"blood/apps/api/internal/game"
)

// Сценарии последующих фаз сначала проходят настоящую серверную раздачу.
func finishRoleDeal(t *testing.T, p *access.Policy, ctx context.Context, roomID, viewer string) *game.View {
	t.Helper()
	view, err := p.GameView(ctx, viewer, roomID)
	must(t, err)
	for view.Deal != nil && view.Deal.TurnID != "" {
		actor := view.Deal.TurnID
		number := len(view.Deal.Taken)
		_, err = p.GameCommand(ctx, actor, roomID, fmt.Sprintf("deal-%d", number), game.Command{Kind: "take_card", Number: number})
		must(t, err)
		view, err = p.GameView(ctx, viewer, roomID)
		must(t, err)
	}
	return view
}
