package game

import (
	"sort"
	"time"
)

const candidateWindowDuration = 5 * time.Second

type VoteTimerView struct {
	ExpiresAt       string `json:"expiresAt,omitempty"`
	ServerTime      string `json:"serverTime"`
	DurationSeconds int    `json:"durationSeconds"`
}

func (s *State) nominationOpen() bool {
	if s.CandidateVoting {
		return s.Phase == "day"
	}
	return s.Phase == "nominations"
}

// Resume candidate games saved during the former nomination phase as discussion.
func (s *State) restoreCandidateDiscussion() {
	if !s.CandidateVoting {
		return
	}
	if s.Phase == "nominations" {
		s.Phase = "day"
	}
	if s.Extra != nil && s.Extra.ExileReturnPhase == "nominations" {
		s.Extra.ExileReturnPhase = "day"
	}
	if s.Program != nil && s.Program.Timing != nil {
		timing := s.Program.Timing
		for _, w := range []*ProgramWindow{timing.Window, timing.Interrupted} {
			if w != nil && w.Kind == "nominations" {
				w.Kind = "discussion"
			}
		}
	}
}

func (s *State) candidateVotingActive() bool {
	return s.CandidateVoting && (s.Phase == "vote_preparation" ||
		(s.Phase == "voting" && s.Ballot != nil && s.Ballot.Kind != "exile"))
}

func (s *State) checkCandidateWindow(c Command, now time.Time) error {
	if c.Kind == "vote" && s.candidateVotingActive() {
		w := s.CandidateWindow
		if s.Phase != "voting" || w == nil || !w.PausedAt.IsZero() || !now.Before(w.ExpiresAt) {
			return invalid("Окно голосования закрыто.")
		}
	}
	return nil
}

func (s *State) syncCandidateWindow(now time.Time) bool {
	if !s.candidateVotingActive() || s.Winner != "" {
		s.CandidateWindow = nil
		return false
	}
	ballotID := ""
	if s.Ballot != nil {
		ballotID = s.Ballot.NomineeID
	}
	w := s.CandidateWindow
	opened := w == nil || w.Kind != s.Phase || w.BallotID != ballotID
	if opened {
		w = &ProgramWindow{Kind: s.Phase, BallotID: ballotID, ExpiresAt: now.Add(candidateWindowDuration)}
		s.CandidateWindow = w
	}
	w.setPaused(s.RecoveryPaused || (s.Program != nil && s.Program.Paused), now)
	return opened
}

// AdvanceCandidateTimer runs under the room lock in both Storyteller modes.
// Each new window gets its full duration, including after a delayed tick.
func AdvanceCandidateTimer(s *State, now time.Time) bool {
	if s == nil || !s.candidateVotingActive() || s.Winner != "" || s.RecoveryPaused ||
		(s.Program != nil && s.Program.Paused) {
		return false
	}
	if s.syncCandidateWindow(now) {
		if s.Program != nil {
			s.syncProgramWindow(now)
		}
		return true
	}
	if now.Before(s.CandidateWindow.ExpiresAt) || s.Pending != nil || s.extraPending() {
		return false
	}
	if s.Program != nil && !s.programConsequences() {
		s.syncCandidateWindow(now)
		return true
	}
	if s.snvPending() {
		return false
	}
	if s.Phase == "vote_preparation" {
		s.openCandidateWindow()
	} else if err := s.closeCandidateWindow(); err != nil {
		return false
	}
	s.fabledAfterCommand()
	if s.Program != nil {
		s.settleTimedProgram(Command{}, now)
	}
	s.syncCandidateWindow(now)
	return true
}

func (s *State) projectCandidateTimer(now time.Time) *VoteTimerView {
	if !s.candidateVotingActive() || s.Winner != "" || s.CandidateWindow == nil {
		return nil
	}
	w := s.CandidateWindow
	view := &VoteTimerView{
		ServerTime:      now.UTC().Format(time.RFC3339Nano),
		DurationSeconds: int(candidateWindowDuration / time.Second),
	}
	if w.PausedAt.IsZero() {
		view.ExpiresAt = w.ExpiresAt.UTC().Format(time.RFC3339Nano)
	}
	return view
}

// Круг по кандидатам — согласованное изменение правил проекта (макет 06),
// а не официальная схема поднятых рук. Старые сохранения сохраняют свой порядок.
func (s *State) openCandidateWindow() {
	s.expansionVizierClosesWindow()
	sort.SliceStable(s.Nominees, func(i, j int) bool {
		return s.player(s.Nominees[i].NomineeID).Seat < s.player(s.Nominees[j].NomineeID).Seat
	})
	for _, candidate := range s.Nominees {
		if candidate.Completed {
			continue
		}
		order := []string{}
		for _, player := range s.Players {
			if !player.Exiled {
				order = append(order, player.ID)
			}
		}
		threshold := (s.livingVoters() + 1) / 2
		if s.voudonActive() {
			threshold = 1
		}
		s.Ballot = &Ballot{NominatorID: candidate.NominatorID, NomineeID: candidate.NomineeID, Order: order, Hands: map[string]bool{}, Counted: map[string]bool{}, Threshold: threshold}
		s.expansionStartVoting()
		s.Phase = "voting"
		return
	}
	s.Phase = "execution"
}

func (s *State) castCandidateVote(actor *Player, c Command) error {
	if actor == nil || actor.Exiled || s.Phase != "voting" || s.Ballot == nil || !c.Yes || c.TargetID != s.Ballot.NomineeID {
		return invalid("Выберите кандидата в открытом окне голосования.")
	}
	if previous := s.RoundVotes[actor.ID]; previous != "" && (!s.expansionBansheeAnnounced(actor) || previous == s.Ballot.NomineeID) {
		return invalid("Голос за этот круг уже использован.")
	}
	publicVoudon := false
	for _, player := range s.Players {
		if player.Role == "voudon" && player.PublicAlive && !player.Exiled {
			publicVoudon = true
		}
	}
	if !publicVoudon && !actor.PublicAlive && !actor.GhostVote && !s.expansionBansheeAnnounced(actor) {
		return invalid("Посмертный голос уже использован.")
	}
	if s.RoundVotes == nil {
		s.RoundVotes = map[string]string{}
	}
	s.RoundVotes[actor.ID] = s.Ballot.NomineeID
	s.Ballot.Hands[actor.ID] = true
	return nil
}

func (s *State) closeCandidateWindow() error {
	if s.Pending != nil || s.Ballot == nil || s.Phase != "voting" {
		return invalid("Нет открытого окна кандидата.")
	}
	id := s.Ballot.NomineeID
	// Переиспользуем подсчёт весов, посмертных голосов, порога и равенства.
	// Скрытые ограничения применяются только при подсчёте в обоих режимах.
	for s.Ballot != nil {
		b := s.Ballot
		if b.Index < len(b.Order) {
			p := s.player(b.Order[b.Index])
			voudon := s.voudonActive()
			if (voudon && p.PublicAlive && p.Role != "voudon") || (!voudon && !p.PublicAlive && !p.GhostVote && !s.expansionBansheeVote(p)) || (!voudon && p.Role == "beggar" && s.extras().Tokens[p.ID] < 1) {
				b.Hands[p.ID] = false
			}
		}
		if err := s.countVote(); err != nil {
			return err
		}
	}
	for i := range s.Nominees {
		if s.Nominees[i].NomineeID == id {
			s.Nominees[i].Completed = true
			for j := len(s.History) - 1; j >= 0; j-- {
				if s.History[j].Kind == "ballot" && s.History[j].TargetID == id && s.History[j].Day == s.Day {
					s.Nominees[i].Votes = s.History[j].Number
					break
				}
			}
		}
	}
	if s.expansionVizierOpensWindow(id) {
		s.Phase = "vote_preparation"
		return nil
	}
	s.openCandidateWindow()
	return nil
}

func (s *State) resolveNomination(c Command) error {
	pending := s.Pending
	extraRound := s.CandidateVoting && s.Phase == "execution" && s.ExecutedID != ""
	if pending == nil || pending.Kind != "nomination" || (!s.nominationOpen() && !extraRound) {
		return invalid("Нет ожидающей номинации.")
	}
	if err := s.validateRegistration(c); err != nil {
		return err
	}
	nominator, nominee := s.player(pending.PlayerID), s.player(pending.TargetID)
	if err := s.expansionOutsiderNomination(nominator, nominee, c); err != nil {
		return err
	}
	if s.Winner != "" {
		s.Pending = nil
		return nil
	}
	if s.ability(nominee) == "virgin" && s.extraOnceAvailable(nominee, "virgin", nominee.VirginUsed) {
		nominee.VirginUsed = true
		s.extraAfterOnceUse(nominee, "virgin")
		r, _, err := s.registered(nominator, c)
		if err != nil {
			return err
		}
		if s.active(nominee) && RoleType(r) == "townsfolk" {
			s.Pending = nil
			s.execute(nominator)
			if s.Winner == "" {
				s.Phase = "dusk"
			}
			return nil
		}
	}
	if s.CandidateVoting {
		s.Nominees = append(s.Nominees, Nominee{NominatorID: nominator.ID, NomineeID: nominee.ID})
		s.Pending = nil
		if extraRound {
			s.Phase = "vote_preparation"
		}
		return nil
	}
	order := []string{}
	at := 0
	for i := range s.Players {
		if s.Players[i].ID == nominee.ID {
			at = i
		}
	}
	for offset := 1; offset <= len(s.Players); offset++ {
		p := s.Players[(at+offset)%len(s.Players)]
		if !p.Exiled {
			order = append(order, p.ID)
		}
	}
	threshold := (s.livingVoters() + 1) / 2
	if s.voudonActive() {
		threshold = 1
	}
	s.Ballot = &Ballot{NominatorID: nominator.ID, NomineeID: nominee.ID, Order: order, Hands: map[string]bool{}, Counted: map[string]bool{}, Threshold: threshold}
	s.expansionStartVoting()
	s.Pending = nil
	s.Phase = "voting"
	return nil
}
func (s *State) resolveSlayer(c Command) error {
	pending := s.Pending
	if pending == nil || pending.Kind != "slayer" || !s.isDay() {
		return invalid("Нет ожидающего выстрела.")
	}
	if err := s.validateRegistration(c); err != nil {
		return err
	}
	p, target := s.player(pending.PlayerID), s.player(pending.TargetID)
	available := s.extraOnceAvailable(p, "slayer", p.SlayerUsed)
	works := s.ability(p) == "slayer" && s.active(p) && available
	if s.ability(p) == "slayer" && p.Alive {
		p.SlayerUsed = true
		if available {
			s.extraAfterOnceUse(p, "slayer")
		}
	}
	if works {
		r, _, err := s.registered(target, c)
		if err != nil {
			return err
		}
		if RoleType(r) == "demon" {
			if err = s.kill(target, "slayer", false, ""); err != nil {
				return err
			}
		}
	}
	s.Pending = nil
	s.event("slayer_result", p.ID, target.ID, "")
	return nil
}
func (s *State) countVote() error {
	if s.Phase != "voting" || s.Ballot == nil || s.Pending != nil {
		return invalid("Нет активного подсчёта.")
	}
	b := s.Ballot
	if b.Index >= len(b.Order) {
		return invalid("Все голоса уже подсчитаны.")
	}
	id := b.Order[b.Index]
	p := s.player(id)
	yes := b.Hands[id] || (b.Kind != "exile" && s.expansionOutsiderRequiresVote(p))
	if yes && s.expansionSecretBallot() && b.Kind != "exile" && s.ability(p) == "butler" && s.active(p) && !b.Hands[p.MasterID] {
		yes = false
	}
	if yes && b.Kind != "exile" && !s.voudonActive() && !p.PublicAlive && !p.GhostVote && !s.expansionBansheeVote(p) {
		return invalid("Посмертный голос уже использован.")
	}
	// Butler's illegal vote is still tallied, exactly as the official almanac
	// requires. Rejecting it would confirm the role and reveal poison/health.
	if yes {
		weight := 1
		if b.Kind != "exile" {
			var err error
			weight, err = s.extraVote(p)
			if err != nil {
				return err
			}
			if s.expansionBansheeVote(p) {
				weight *= 2
			}
		}
		b.Votes += weight
		if b.Kind != "exile" && !s.voudonActive() && !p.PublicAlive && !s.expansionBansheeVote(p) {
			p.GhostVote = false
		}
	}
	b.Counted[id] = yes
	if b.Kind != "exile" {
		s.snvRecordVote(p, yes)
	}
	b.Index++
	s.History = append(s.History, PublicEvent{Day: s.Day, Kind: "vote", PlayerID: id, TargetID: b.NomineeID, Yes: yes, Number: b.Votes})
	if b.Index == len(b.Order) {
		if b.Kind == "exile" {
			if b.Votes >= b.Threshold {
				s.exile(s.player(b.NomineeID))
			}
			s.event("exile_result", b.NominatorID, b.NomineeID, "")
			s.Ballot = nil
			if s.Winner == "" {
				s.Phase = s.extras().ExileReturnPhase
				if s.Phase == "" {
					if s.CandidateVoting {
						s.Phase = "day"
					} else {
						s.Phase = "nominations"
					}
				}
			}
			s.extras().ExileReturnPhase = ""
			return nil
		}
		if b.Votes >= b.Threshold {
			if b.Votes > s.BlockVotes {
				s.BlockID = b.NomineeID
				s.BlockVotes = b.Votes
				s.Tied = false
			} else if b.Votes == s.BlockVotes {
				s.Tied = true
			}
		}
		s.History = append(s.History, PublicEvent{Day: s.Day, Kind: "ballot", PlayerID: b.NominatorID, TargetID: b.NomineeID, Number: b.Votes})
		s.Ballot = nil
		if !s.CandidateVoting {
			s.Phase = "nominations"
		}
	}
	return nil
}
func (s *State) execute(p *Player) {
	saved := false
	if s.Program != nil {
		p, saved = s.programExecution(p)
		if saved {
			s.bmr().PacifistSaved[p.ID] = true
		}
	}
	s.ExecutedID = p.ID
	s.event("execution", p.ID, "", "")
	s.expansionPrincessExecution(p)
	if s.expansionMinionExecutionWin(p) {
		return
	}
	if s.expansionExecutionContest(p) {
		return
	}
	s.expansionResolveExecution(p)
}

func (s *State) expansionResolveExecution(p *Player) {
	wasAlive := p.Alive
	_ = s.kill(p, "execution", false, "")
	if s.BMR != nil {
		delete(s.BMR.PacifistSaved, p.ID)
	}
	s.bmrAfterExecute(p)
	if wasAlive && !p.Alive {
		s.ExecutedDiedID = p.ID
		s.expansionAfterExecuted(p)
	}
}
