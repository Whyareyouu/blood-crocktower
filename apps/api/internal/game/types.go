// Package game implements the base-box manual game on the server. Rule sources and edge
// cases are recorded in RULES.md. The caller serializes Apply in a transaction.
package game

import "errors"

var ErrInvalid = errors.New("недопустимая игровая команда")
var ErrDenied = errors.New("нет доступа к игровому действию")

type Assignment struct {
	Alignment string `json:"alignment,omitempty"`
	PlayerID  string `json:"playerId"`
	Role      string `json:"role"`
	ShownRole string `json:"shownRole,omitempty"`
}
type Player struct {
	Exiled      bool   `json:"exiled,omitempty"`
	Drunk       bool   `json:"drunk,omitempty"`
	ID          string `json:"id"`
	Name        string `json:"name"`
	Seat        int    `json:"seat"`
	ColorSeat   int    `json:"colorSeat,omitempty"`
	Role        string `json:"role"`
	ShownRole   string `json:"shownRole"`
	Alignment   string `json:"alignment"`
	Alive       bool   `json:"alive"`
	PublicAlive bool   `json:"publicAlive"`
	GhostVote   bool   `json:"ghostVote"`
	Poisoned    bool   `json:"poisoned"`
	Protected   bool   `json:"protected"`
	MasterID    string `json:"masterId,omitempty"`
	VirginUsed  bool   `json:"virginUsed"`
	SlayerUsed  bool   `json:"slayerUsed"`
}
type Command struct {
	Present      []string           `json:"-"`
	Durations    *ProgramDurations  `json:"durations,omitempty"`
	CallID       string             `json:"callId,omitempty"`
	Ruling       *StorytellerRuling `json:"ruling,omitempty"`
	ProposalID   string             `json:"proposalId,omitempty"`
	QuestionID   string             `json:"questionId,omitempty"`
	QuestionRole string             `json:"questionRole,omitempty"`
	Reason       string             `json:"reason,omitempty"`
	Ability      string             `json:"ability,omitempty"`
	Statements   []Statement        `json:"statements,omitempty"`
	Kind         string             `json:"kind"`
	PlayerID     string             `json:"playerId,omitempty"`
	TargetID     string             `json:"targetId,omitempty"`
	SuccessorID  string             `json:"successorId,omitempty"`
	Targets      []string           `json:"targets,omitempty"`
	Role         string             `json:"role,omitempty"`
	Number       int                `json:"number,omitempty"`
	Yes          bool               `json:"yes,omitempty"`
	Text         string             `json:"text,omitempty"`
	Registration map[string]string  `json:"registration,omitempty"`
	Assignments  []Assignment       `json:"assignments,omitempty"`
	RoleChoices  []string           `json:"roleChoices,omitempty"`
	Bluffs       []string           `json:"bluffs,omitempty"`
	RedHerring   string             `json:"redHerring,omitempty"`
}
type NightStep struct {
	PlayerID string `json:"playerId"`
	Role     string `json:"role"`
}
type Information struct {
	Day         int      `json:"day"`
	Role        string   `json:"role"`
	Text        string   `json:"text,omitempty"`
	Targets     []string `json:"targets,omitempty"`
	LearnedRole string   `json:"learnedRole,omitempty"`
	Number      *int     `json:"number,omitempty"`
	Yes         *bool    `json:"yes,omitempty"`
	Grimoire    []Player `json:"grimoire,omitempty"`
	RedHerring  string   `json:"redHerring,omitempty"`
	Bluffs      []string `json:"bluffs,omitempty"`
}
type PublicEvent struct {
	Day      int    `json:"day"`
	Kind     string `json:"kind"`
	PlayerID string `json:"playerId,omitempty"`
	TargetID string `json:"targetId,omitempty"`
	Text     string `json:"text,omitempty"`
	Yes      bool   `json:"yes,omitempty"`
	Number   int    `json:"number,omitempty"`
	Secret   bool   `json:"secret,omitempty"`
}
type Ballot struct {
	Kind        string          `json:"kind,omitempty"`
	NominatorID string          `json:"nominatorId"`
	NomineeID   string          `json:"nomineeId"`
	Order       []string        `json:"order"`
	Index       int             `json:"index"`
	Hands       map[string]bool `json:"hands"`
	Counted     map[string]bool `json:"counted"`
	Votes       int             `json:"votes"`
	Threshold   int             `json:"threshold"`
}
type State struct {
	InterruptedReason       string            `json:"interruptedReason,omitempty"`
	Storyteller             *StorytellerState `json:"storyteller,omitempty"`
	independentAbilityOwner string
	fictionalAbilityOwner   string
	suppressVictory         bool
	Contest                 *ExpansionContest        `json:"expansionContest,omitempty"`
	Deal                    *RoleDeal                `json:"deal,omitempty"`
	CandidateVoting         bool                     `json:"candidateVoting,omitempty"`
	CandidateWindow         *ProgramWindow           `json:"candidateWindow,omitempty"`
	Nominees                []Nominee                `json:"nominees,omitempty"`
	RecoveryPaused          bool                     `json:"recoveryPaused,omitempty"`
	Program                 *ProgramState            `json:"program,omitempty"`
	Script                  string                   `json:"script,omitempty"`
	BMR                     *BMRState                `json:"bmr,omitempty"`
	SNV                     *SNVState                `json:"snv,omitempty"`
	Extra                   *ExtraState              `json:"extra,omitempty"`
	Expansion               *ExpansionState          `json:"expansion,omitempty"`
	Town                    *ExpansionTownState      `json:"expansionTown,omitempty"`
	Phase                   string                   `json:"phase"`
	Day                     int                      `json:"day"`
	Players                 []Player                 `json:"players"`
	Bluffs                  []string                 `json:"bluffs"`
	RedHerring              string                   `json:"redHerring"`
	NightQueue              []NightStep              `json:"nightQueue"`
	NightIndex              int                      `json:"nightIndex"`
	Choices                 map[string]Command       `json:"choices"`
	NightGhostVotes         map[string]bool          `json:"nightGhostVotes,omitempty"`
	Information             map[string][]Information `json:"information"`
	History                 []PublicEvent            `json:"history"`
	Nominated               map[string]bool          `json:"nominated"`
	Nominators              map[string]bool          `json:"nominators"`
	Ballot                  *Ballot                  `json:"ballot,omitempty"`
	Pending                 *PublicAction            `json:"pending,omitempty"`
	BlockID                 string                   `json:"blockId,omitempty"`
	BlockVotes              int                      `json:"blockVotes"`
	Tied                    bool                     `json:"tied"`
	ExecutedID              string                   `json:"executedId,omitempty"`
	ExecutedDiedID          string                   `json:"executedDiedId,omitempty"`
	Winner                  string                   `json:"winner,omitempty"`
	VictoryReason           string                   `json:"victoryReason,omitempty"`
	RavenkeeperID           string                   `json:"ravenkeeperId,omitempty"`
	RavenkeeperImpaired     bool                     `json:"ravenkeeperImpaired"`
}
type PublicPlayer struct {
	TravelerRole string `json:"travelerRole,omitempty"`
	Exiled       bool   `json:"exiled,omitempty"`
	ID           string `json:"id"`
	Name         string `json:"name"`
	Seat         int    `json:"seat"`
	ColorSeat    int    `json:"colorSeat,omitempty"`
	Alive        bool   `json:"alive"`
	GhostVote    bool   `json:"ghostVote"`
}
type Self struct {
	NightCall           *NightCall             `json:"nightCall,omitempty"`
	BansheeActivated    bool                   `json:"bansheeActivated,omitempty"`
	Role                string                 `json:"role"`
	Alignment           string                 `json:"alignment"`
	AuraColor           string                 `json:"auraColor,omitempty"`
	Information         []Information          `json:"information"`
	InformationRevision int                    `json:"informationRevision"`
	Choice              *Command               `json:"choice,omitempty"`
	NightAction         *NightAction           `json:"nightAction,omitempty"`
	DayAbility          string                 `json:"dayAbility,omitempty"`
	ArtistQuestions     []ArtistQuestionOption `json:"artistQuestions,omitempty"`
}
type StorytellerNightChoice struct {
	PlayerID  string      `json:"playerId"`
	Action    NightAction `json:"action"`
	Automatic bool        `json:"automatic,omitempty"`
}

type Grimoire struct {
	NightChoice    *StorytellerNightChoice  `json:"nightChoice,omitempty"`
	Desk           *StorytellerDesk         `json:"desk,omitempty"`
	ManualEffects  []StorytellerEffect      `json:"manualEffects,omitempty"`
	ExpansionNotes []string                 `json:"expansionNotes,omitempty"`
	BMR            *BMRState                `json:"bmr,omitempty"`
	SNV            *SNVState                `json:"snv,omitempty"`
	Extra          *ExtraState              `json:"extra,omitempty"`
	Information    map[string][]Information `json:"information"`
	Players        []Player                 `json:"players"`
	NightQueue     []NightStep              `json:"nightQueue"`
	NightIndex     int                      `json:"nightIndex"`
	Choices        map[string]Command       `json:"choices"`
	Bluffs         []string                 `json:"bluffs"`
	RedHerring     string                   `json:"redHerring"`
}

// Result discloses the final composition, never the closed game journal or messages.
type Result struct {
	Players []RevealedPlayer `json:"players"`
	Reason  string           `json:"reason,omitempty"`
}

type RevealedPlayer struct {
	ID        string `json:"id"`
	Role      string `json:"role"`
	ShownRole string `json:"shownRole"`
	Alignment string `json:"alignment"`
}

type View struct {
	InterruptedReason string                `json:"interruptedReason,omitempty"`
	StorytellerPaused bool                  `json:"storytellerPaused,omitempty"`
	ManualRulings     bool                  `json:"manualRulings,omitempty"`
	StorytellerTimer  *VoteTimerView        `json:"storytellerTimer,omitempty"`
	Contest           *ExpansionContestView `json:"expansionContest,omitempty"`
	SecretVoting      bool                  `json:"secretVoting,omitempty"`
	Deal              *RoleDeal             `json:"deal,omitempty"`
	CandidateVoting   bool                  `json:"candidateVoting,omitempty"`
	VoteTimer         *VoteTimerView        `json:"voteTimer,omitempty"`
	Nominees          []Nominee             `json:"nominees,omitempty"`
	VoteTargetID      string                `json:"voteTargetId,omitempty"`
	Result            *Result               `json:"result,omitempty"`
	RecoveryPaused    bool                  `json:"recoveryPaused,omitempty"`
	Arbitration       *ArbitrationView      `json:"arbitration,omitempty"`
	Fiddler           []string              `json:"fiddler,omitempty"`
	Fabled            []string              `json:"fabled,omitempty"`
	Phase             string                `json:"phase"`
	Day               int                   `json:"day"`
	NightTurnSeat     int                   `json:"nightTurnSeat,omitempty"`
	Players           []PublicPlayer        `json:"players"`
	History           []PublicEvent         `json:"history"`
	Ballot            *Ballot               `json:"ballot,omitempty"`
	Pending           *PublicAction         `json:"pending,omitempty"`
	BlockID           string                `json:"blockId,omitempty"`
	BlockVotes        int                   `json:"blockVotes"`
	Tied              bool                  `json:"tied"`
	Winner            string                `json:"winner,omitempty"`
	Self              *Self                 `json:"self,omitempty"`
	Grimoire          *Grimoire             `json:"grimoire,omitempty"`
}

// RoleDeal содержит только выбор закрытой карты. Роль назначена сервером
// при старте и не зависит от порядкового номера выбранной обложки.
type RoleDeal struct {
	Taken  map[string]int `json:"taken"`
	Total  int            `json:"total"`
	TurnID string         `json:"turnId,omitempty"`
}

// Nominee хранит публичный итог окна кандидата; скрытых ролей здесь нет.
type Nominee struct {
	NominatorID string `json:"nominatorId"`
	NomineeID   string `json:"nomineeId"`
	Votes       int    `json:"votes"`
	Completed   bool   `json:"completed"`
}

type PublicAction struct {
	Kind     string `json:"kind"`
	PlayerID string `json:"playerId"`
	TargetID string `json:"targetId"`
}
