package httpapi

import (
	"context"
	"errors"
	"slices"
	"time"

	"blood/apps/api/internal/access"
)

const moderatorReconnectGrace = time.Minute

type moderatorAbsence struct {
	id    string
	since time.Time
}

type moderatorAbsences map[string]moderatorAbsence

func (a moderatorAbsences) candidates(roomID, moderator string, present []string, now time.Time) []string {
	if len(present) == 0 || slices.Contains(present, moderator) {
		delete(a, roomID)
		return nil
	}
	absent := a[roomID]
	if absent.id != moderator {
		a[roomID] = moderatorAbsence{moderator, now}
		return nil
	}
	if now.Sub(absent.since) < moderatorReconnectGrace {
		return nil
	}
	return present
}

func (s *server) checkModeratorHandoffs(ctx context.Context, absences moderatorAbsences, now time.Time) (bool, error) {
	rooms := s.sockets.subscribedRooms()
	for id := range absences {
		if !rooms[id] {
			delete(absences, id)
		}
	}
	changed := false
	var failures error
	for id := range rooms {
		transferred, err := s.options.Access.ReassignProgramModerator(ctx, id, func(moderator string) []string {
			return absences.candidates(id, moderator, s.sockets.roomPlayers(id), now)
		})
		if transferred {
			delete(absences, id)
			changed = true
		}
		if err != nil && !errors.Is(err, access.ErrDenied) {
			failures = errors.Join(failures, err)
		}
	}
	return changed, failures
}
