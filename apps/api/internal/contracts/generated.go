// Сгенерировано из docs/contracts/protocol.schema.json. Не редактировать вручную.
package contracts

type Health struct {
	Status string `json:"status"`
}

type Status struct {
	Service string `json:"service"`
	Stage   string `json:"stage"`
}

type ErrorCode string

const (
	ErrorCodeInvalidRequest     ErrorCode = "invalid_request"
	ErrorCodeUnauthenticated    ErrorCode = "unauthenticated"
	ErrorCodeForbidden          ErrorCode = "forbidden"
	ErrorCodeNotFound           ErrorCode = "not_found"
	ErrorCodeConflict           ErrorCode = "conflict"
	ErrorCodeRateLimited        ErrorCode = "rate_limited"
	ErrorCodeUnsupportedVersion ErrorCode = "unsupported_version"
	ErrorCodeInternalError      ErrorCode = "internal_error"
	ErrorCodeAccessExpired      ErrorCode = "access_expired"
)

type APIError struct {
	Code      ErrorCode `json:"code"`
	Message   string    `json:"message"`
	RequestID *string   `json:"requestId,omitempty"`
}

type User struct {
	Id    string `json:"id"`
	Login string `json:"login"`
}

type Credentials struct {
	Login    string `json:"login"`
	Password string `json:"password"`
}

type Session struct {
	User      User   `json:"user"`
	CsrfToken string `json:"csrfToken"`
}

type Script string

const (
	ScriptTroubleBrewing  Script = "trouble_brewing"
	ScriptBadMoonRising   Script = "bad_moon_rising"
	ScriptSectsAndViolets Script = "sects_and_violets"
	ScriptExperimental    Script = "experimental"
)

type Mode string

const (
	ModeHumanStoryteller   Mode = "human_storyteller"
	ModeProgramStoryteller Mode = "program_storyteller"
)

type RoomState string

const (
	RoomStateWaiting  RoomState = "waiting"
	RoomStateRunning  RoomState = "running"
	RoomStatePaused   RoomState = "paused"
	RoomStateFinished RoomState = "finished"
)

type CreateRoom struct {
	Name     string  `json:"name"`
	Script   Script  `json:"script"`
	Mode     Mode    `json:"mode"`
	Capacity int     `json:"capacity"`
	Password *string `json:"password,omitempty"`
}

type JoinRoom struct {
	Password *string `json:"password,omitempty"`
}

type RoomSummary struct {
	Id          string    `json:"id"`
	Name        string    `json:"name"`
	Script      Script    `json:"script"`
	Mode        Mode      `json:"mode"`
	Creator     User      `json:"creator"`
	Capacity    int       `json:"capacity"`
	PlayerCount int       `json:"playerCount"`
	State       RoomState `json:"state"`
	Private     bool      `json:"private"`
	Joinable    bool      `json:"joinable"`
}

type RoomList struct {
	Rooms []RoomSummary `json:"rooms"`
}

type Participant struct {
	User          User    `json:"user"`
	Seat          *int    `json:"seat,omitempty"`
	Ready         bool    `json:"ready"`
	Connected     bool    `json:"connected"`
	PublicAlive   bool    `json:"publicAlive"`
	TravellerRole *string `json:"travellerRole,omitempty"`
}

type RoomView struct {
	Room              RoomSummary            `json:"room"`
	Participants      []Participant          `json:"participants"`
	AvatarVersions    *map[string]string     `json:"avatarVersions,omitempty"`
	CanFillDevLobby   *bool                  `json:"canFillDevLobby,omitempty"`
	CanSkipDevPhases  *bool                  `json:"canSkipDevPhases,omitempty"`
	DevMode           *bool                  `json:"devMode,omitempty"`
	StorytellerID     *string                `json:"storytellerId,omitempty"`
	TravellerRequests []TravellerApplication `json:"travellerRequests"`
}

type SelfView struct {
	UserID         string   `json:"userId"`
	ShownRoleID    *string  `json:"shownRoleId,omitempty"`
	ShownAlignment *string  `json:"shownAlignment,omitempty"`
	Information    []string `json:"information"`
}

type Message struct {
	Id     string `json:"id"`
	Sender User   `json:"sender"`
	Text   string `json:"text"`
	SentAt string `json:"sentAt"`
}

type SendMessage struct {
	Text string `json:"text"`
}

type MessageList struct {
	Messages   []Message `json:"messages"`
	NextCursor *string   `json:"nextCursor,omitempty"`
}

type Conversation struct {
	Id                      string  `json:"id"`
	RoomID                  string  `json:"roomId"`
	Members                 []User  `json:"members"`
	LatestIncomingMessageID *string `json:"latestIncomingMessageId,omitempty"`
}

type ConversationList struct {
	Conversations []Conversation `json:"conversations"`
}

type CreateConversation struct {
	ParticipantID string `json:"participantId"`
}

type SubscribeRoomsPayload struct {
}

type SubscribeRoomPayload struct {
	RoomID string `json:"roomId"`
}

type SubscribeConversationPayload struct {
	ConversationID string `json:"conversationId"`
}

type SetReadyPayload struct {
	RoomID string `json:"roomId"`
	Ready  bool   `json:"ready"`
}

type SetSeatPayload struct {
	RoomID string `json:"roomId"`
	Seat   int    `json:"seat"`
}

type SendRoomMessagePayload struct {
	RoomID string `json:"roomId"`
	Text   string `json:"text"`
}

type SendPrivateMessagePayload struct {
	ConversationID string `json:"conversationId"`
	Text           string `json:"text"`
}

type PingPayload struct {
}

type AckPayload struct {
}

type RoomSnapshotPayload struct {
	RoomID       string   `json:"roomId"`
	ViewRevision string   `json:"viewRevision"`
	View         RoomView `json:"view"`
}

type SelfSnapshotPayload struct {
	RoomID       string   `json:"roomId"`
	ViewRevision string   `json:"viewRevision"`
	View         SelfView `json:"view"`
}

type RoomsSnapshotPayload struct {
	ViewRevision string   `json:"viewRevision"`
	View         RoomList `json:"view"`
}

type ConversationSnapshotPayload struct {
	ConversationID string      `json:"conversationId"`
	ViewRevision   string      `json:"viewRevision"`
	View           MessageList `json:"view"`
}

type PongPayload struct {
	ServerTime string `json:"serverTime"`
}

type GamePhaseTimer struct {
	Kind      string  `json:"kind"`
	ExpiresAt *string `json:"expiresAt,omitempty"`
	PlayerID  *string `json:"playerId,omitempty"`
}

type GameVoteTimer struct {
	ServerTime      string  `json:"serverTime"`
	ExpiresAt       *string `json:"expiresAt,omitempty"`
	DurationSeconds int     `json:"durationSeconds"`
}

type SubscribeRooms struct {
	Version   int                   `json:"version"`
	Type      string                `json:"type"`
	RequestID string                `json:"requestId"`
	Payload   SubscribeRoomsPayload `json:"payload"`
}

const SubscribeRoomsType = "rooms.subscribe"

type SubscribeRoom struct {
	Version   int                  `json:"version"`
	Type      string               `json:"type"`
	RequestID string               `json:"requestId"`
	Payload   SubscribeRoomPayload `json:"payload"`
}

const SubscribeRoomType = "room.subscribe"

type SubscribeConversation struct {
	Version   int                          `json:"version"`
	Type      string                       `json:"type"`
	RequestID string                       `json:"requestId"`
	Payload   SubscribeConversationPayload `json:"payload"`
}

const SubscribeConversationType = "conversation.subscribe"

type SetReady struct {
	Version   int             `json:"version"`
	Type      string          `json:"type"`
	RequestID string          `json:"requestId"`
	Payload   SetReadyPayload `json:"payload"`
}

const SetReadyType = "room.ready"

type SetSeat struct {
	Version   int            `json:"version"`
	Type      string         `json:"type"`
	RequestID string         `json:"requestId"`
	Payload   SetSeatPayload `json:"payload"`
}

const SetSeatType = "room.seat"

type SendRoomMessage struct {
	Version   int                    `json:"version"`
	Type      string                 `json:"type"`
	RequestID string                 `json:"requestId"`
	Payload   SendRoomMessagePayload `json:"payload"`
}

const SendRoomMessageType = "room.message.send"

type SendPrivateMessage struct {
	Version   int                       `json:"version"`
	Type      string                    `json:"type"`
	RequestID string                    `json:"requestId"`
	Payload   SendPrivateMessagePayload `json:"payload"`
}

const SendPrivateMessageType = "conversation.message.send"

type Ping struct {
	Version   int         `json:"version"`
	Type      string      `json:"type"`
	RequestID string      `json:"requestId"`
	Payload   PingPayload `json:"payload"`
}

const PingType = "ping"

type Ack struct {
	Version   int        `json:"version"`
	Type      string     `json:"type"`
	RequestID string     `json:"requestId"`
	Payload   AckPayload `json:"payload"`
}

const AckType = "ack"

type Error struct {
	Version   int      `json:"version"`
	Type      string   `json:"type"`
	RequestID *string  `json:"requestId,omitempty"`
	Payload   APIError `json:"payload"`
}

const ErrorType = "error"

type RoomsSnapshot struct {
	Version int                  `json:"version"`
	Type    string               `json:"type"`
	Payload RoomsSnapshotPayload `json:"payload"`
}

const RoomsSnapshotType = "rooms.snapshot"

type RoomSnapshot struct {
	Version int                 `json:"version"`
	Type    string              `json:"type"`
	Payload RoomSnapshotPayload `json:"payload"`
}

const RoomSnapshotType = "room.snapshot"

type SelfSnapshot struct {
	Version int                 `json:"version"`
	Type    string              `json:"type"`
	Payload SelfSnapshotPayload `json:"payload"`
}

const SelfSnapshotType = "self.snapshot"

type ConversationSnapshot struct {
	Version int                         `json:"version"`
	Type    string                      `json:"type"`
	Payload ConversationSnapshotPayload `json:"payload"`
}

const ConversationSnapshotType = "conversation.snapshot"

type Pong struct {
	Version int         `json:"version"`
	Type    string      `json:"type"`
	Payload PongPayload `json:"payload"`
}

const PongType = "pong"

// ClientMessage объединяет допустимые направления сообщения. Декодирование и проверка констант обязательны в будущем транспорте.
type ClientMessage interface{ isClientMessage() }

func (SubscribeRooms) isClientMessage()        {}
func (SubscribeRoom) isClientMessage()         {}
func (SubscribeConversation) isClientMessage() {}
func (SetReady) isClientMessage()              {}
func (SetSeat) isClientMessage()               {}
func (SendRoomMessage) isClientMessage()       {}
func (SendPrivateMessage) isClientMessage()    {}
func (Ping) isClientMessage()                  {}
func (GameCommandMessage) isClientMessage()    {}

// ServerMessage объединяет допустимые направления сообщения. Декодирование и проверка констант обязательны в будущем транспорте.
type ServerMessage interface{ isServerMessage() }

func (Ack) isServerMessage()                      {}
func (Error) isServerMessage()                    {}
func (RoomsSnapshot) isServerMessage()            {}
func (RoomSnapshot) isServerMessage()             {}
func (SelfSnapshot) isServerMessage()             {}
func (ConversationSnapshot) isServerMessage()     {}
func (Pong) isServerMessage()                     {}
func (RoomMessagesSnapshot) isServerMessage()     {}
func (ConversationListSnapshot) isServerMessage() {}
func (GameSnapshot) isServerMessage()             {}

type CSRFToken struct {
	CsrfToken string `json:"csrfToken"`
}

type TravellerApplication struct {
	User        User   `json:"user"`
	RequestedAt string `json:"requestedAt"`
}

type TravellerRequestList struct {
	RoomIds []string `json:"roomIds"`
}

type ReadyChange struct {
	Ready bool `json:"ready"`
}

type SeatChange struct {
	Seat int `json:"seat"`
}

type RoomMessagesSnapshotPayload struct {
	RoomID       string      `json:"roomId"`
	ViewRevision string      `json:"viewRevision"`
	View         MessageList `json:"view"`
}

type RoomMessagesSnapshot struct {
	Version int                         `json:"version"`
	Type    string                      `json:"type"`
	Payload RoomMessagesSnapshotPayload `json:"payload"`
}

const RoomMessagesSnapshotType = "room.messages.snapshot"

type ConversationListSnapshotPayload struct {
	RoomID       string           `json:"roomId"`
	ViewRevision string           `json:"viewRevision"`
	View         ConversationList `json:"view"`
}

type ConversationListSnapshot struct {
	Version int                             `json:"version"`
	Type    string                          `json:"type"`
	Payload ConversationListSnapshotPayload `json:"payload"`
}

const ConversationListSnapshotType = "room.conversations.snapshot"

type GameAssignment struct {
	PlayerID  string  `json:"playerId"`
	Role      string  `json:"role"`
	ShownRole *string `json:"shownRole,omitempty"`
	Alignment *string `json:"alignment,omitempty"`
}

type GamePlayer struct {
	Id          string  `json:"id"`
	Name        string  `json:"name"`
	Seat        int     `json:"seat"`
	ColorSeat   *int    `json:"colorSeat,omitempty"`
	Role        string  `json:"role"`
	ShownRole   string  `json:"shownRole"`
	Alignment   string  `json:"alignment"`
	Alive       bool    `json:"alive"`
	PublicAlive bool    `json:"publicAlive"`
	GhostVote   bool    `json:"ghostVote"`
	Poisoned    bool    `json:"poisoned"`
	Protected   bool    `json:"protected"`
	MasterID    *string `json:"masterId,omitempty"`
	VirginUsed  bool    `json:"virginUsed"`
	SlayerUsed  bool    `json:"slayerUsed"`
	Exiled      *bool   `json:"exiled,omitempty"`
	Drunk       *bool   `json:"drunk,omitempty"`
}

type GameCommand struct {
	Kind         string                `json:"kind"`
	Ruling       *StorytellerRuling    `json:"ruling,omitempty"`
	Durations    *GameProgramDurations `json:"durations,omitempty"`
	CallID       *string               `json:"callId,omitempty"`
	PlayerID     *string               `json:"playerId,omitempty"`
	TargetID     *string               `json:"targetId,omitempty"`
	SuccessorID  *string               `json:"successorId,omitempty"`
	Targets      *[]string             `json:"targets,omitempty"`
	Role         *string               `json:"role,omitempty"`
	Number       *int                  `json:"number,omitempty"`
	Yes          *bool                 `json:"yes,omitempty"`
	Text         *string               `json:"text,omitempty"`
	Registration *map[string]string    `json:"registration,omitempty"`
	Assignments  *[]GameAssignment     `json:"assignments,omitempty"`
	RoleChoices  *[]string             `json:"roleChoices,omitempty"`
	Bluffs       *[]string             `json:"bluffs,omitempty"`
	RedHerring   *string               `json:"redHerring,omitempty"`
	Ability      *string               `json:"ability,omitempty"`
	Statements   *[]GameStatement      `json:"statements,omitempty"`
	QuestionID   *string               `json:"questionId,omitempty"`
	QuestionRole *string               `json:"questionRole,omitempty"`
	ProposalID   *string               `json:"proposalId,omitempty"`
	Reason       *string               `json:"reason,omitempty"`
}

type GameNightStep struct {
	PlayerID string `json:"playerId"`
	Role     string `json:"role"`
}

type GameInformation struct {
	Day         int           `json:"day"`
	Role        string        `json:"role"`
	Text        *string       `json:"text,omitempty"`
	Targets     *[]string     `json:"targets,omitempty"`
	LearnedRole *string       `json:"learnedRole,omitempty"`
	Number      *int          `json:"number,omitempty"`
	Yes         *bool         `json:"yes,omitempty"`
	Grimoire    *[]GamePlayer `json:"grimoire,omitempty"`
	RedHerring  *string       `json:"redHerring,omitempty"`
	Bluffs      *[]string     `json:"bluffs,omitempty"`
}

type GamePublicEvent struct {
	Day      int     `json:"day"`
	Kind     string  `json:"kind"`
	PlayerID *string `json:"playerId,omitempty"`
	TargetID *string `json:"targetId,omitempty"`
	Text     *string `json:"text,omitempty"`
	Yes      *bool   `json:"yes,omitempty"`
	Number   *int    `json:"number,omitempty"`
	Secret   *bool   `json:"secret,omitempty"`
}

type GameBallot struct {
	NominatorID string          `json:"nominatorId"`
	NomineeID   string          `json:"nomineeId"`
	Order       []string        `json:"order"`
	Index       int             `json:"index"`
	Hands       map[string]bool `json:"hands"`
	Counted     map[string]bool `json:"counted"`
	Votes       int             `json:"votes"`
	Threshold   int             `json:"threshold"`
	Kind        *string         `json:"kind,omitempty"`
}

type GamePublicPlayer struct {
	Id           string  `json:"id"`
	Name         string  `json:"name"`
	Seat         int     `json:"seat"`
	ColorSeat    *int    `json:"colorSeat,omitempty"`
	Alive        bool    `json:"alive"`
	GhostVote    bool    `json:"ghostVote"`
	TravelerRole *string `json:"travelerRole,omitempty"`
	Exiled       *bool   `json:"exiled,omitempty"`
}

type GameSelf struct {
	InformationRevision *int                        `json:"informationRevision,omitempty"`
	NightCall           *NightCall                  `json:"nightCall,omitempty"`
	BansheeActivated    *bool                       `json:"bansheeActivated,omitempty"`
	AuraColor           *string                     `json:"auraColor,omitempty"`
	Role                string                      `json:"role"`
	Alignment           string                      `json:"alignment"`
	Information         []GameInformation           `json:"information"`
	Choice              *GameCommand                `json:"choice,omitempty"`
	NightAction         *GameNightAction            `json:"nightAction,omitempty"`
	DayAbility          *string                     `json:"dayAbility,omitempty"`
	ArtistQuestions     *[]GameArtistQuestionOption `json:"artistQuestions,omitempty"`
}

type GameArtistQuestionOption struct {
	Id          string `json:"id"`
	Label       string `json:"label"`
	NeedsPlayer *bool  `json:"needsPlayer,omitempty"`
	NeedsRole   *bool  `json:"needsRole,omitempty"`
}

type GameNightAction struct {
	Ability     string    `json:"ability"`
	Targets     int       `json:"targets"`
	Role        *string   `json:"role,omitempty"`
	RoleOptions *[]string `json:"roleOptions,omitempty"`
	Optional    *bool     `json:"optional,omitempty"`
}

type StorytellerRuling struct {
	Effect   string  `json:"effect"`
	Phase    string  `json:"phase"`
	Day      int     `json:"day"`
	Alive    bool    `json:"alive"`
	Name     *string `json:"name,omitempty"`
	Until    *string `json:"until,omitempty"`
	Role     *string `json:"role,omitempty"`
	Side     *string `json:"side,omitempty"`
	Survives *bool   `json:"survives,omitempty"`
}

type NightCall struct {
	Id           string `json:"id"`
	PlayerID     string `json:"playerId"`
	Step         int    `json:"step"`
	Acknowledged *bool  `json:"acknowledged,omitempty"`
}

type StorytellerDecision struct {
	Id       int     `json:"id"`
	Day      int     `json:"day"`
	Phase    string  `json:"phase"`
	Kind     string  `json:"kind"`
	TargetID *string `json:"targetId,omitempty"`
	Name     *string `json:"name,omitempty"`
	Reason   *string `json:"reason,omitempty"`
	Outcome  *string `json:"outcome,omitempty"`
	Corrects *int    `json:"corrects,omitempty"`
}

type StorytellerEffect struct {
	TargetID string `json:"targetId"`
	Kind     string `json:"kind"`
	Until    string `json:"until"`
}

type StorytellerDesk struct {
	Notes        *string                `json:"notes,omitempty"`
	Markers      *map[string]string     `json:"markers,omitempty"`
	Journal      *[]StorytellerDecision `json:"journal,omitempty"`
	NightCall    *NightCall             `json:"nightCall,omitempty"`
	HandoffLogin *string                `json:"handoffLogin,omitempty"`
}

type StorytellerNightChoice struct {
	PlayerID  string          `json:"playerId"`
	Action    GameNightAction `json:"action"`
	Automatic *bool           `json:"automatic,omitempty"`
}

type GameGrimoire struct {
	NightChoice    *StorytellerNightChoice      `json:"nightChoice,omitempty"`
	Desk           *StorytellerDesk             `json:"desk,omitempty"`
	ManualEffects  *[]StorytellerEffect         `json:"manualEffects,omitempty"`
	ExpansionNotes *[]string                    `json:"expansionNotes,omitempty"`
	Information    map[string][]GameInformation `json:"information"`
	Players        []GamePlayer                 `json:"players"`
	NightQueue     []GameNightStep              `json:"nightQueue"`
	NightIndex     int                          `json:"nightIndex"`
	Choices        map[string]GameCommand       `json:"choices"`
	Bluffs         []string                     `json:"bluffs"`
	RedHerring     string                       `json:"redHerring"`
	Bmr            *BMRState                    `json:"bmr,omitempty"`
	Snv            *SNVState                    `json:"snv,omitempty"`
	Extra          *ExtraState                  `json:"extra,omitempty"`
}

type GameRevealedPlayer struct {
	Id        string `json:"id"`
	Role      string `json:"role"`
	ShownRole string `json:"shownRole"`
	Alignment string `json:"alignment"`
}

type GameResult struct {
	Reason  *string              `json:"reason,omitempty"`
	Players []GameRevealedPlayer `json:"players"`
}

type GameExpansionContest struct {
	Kind      string   `json:"kind"`
	ExpiresAt string   `json:"expiresAt"`
	Targets   []string `json:"targets"`
	CanAct    bool     `json:"canAct"`
	Paused    *bool    `json:"paused,omitempty"`
}

type GameView struct {
	StorytellerPaused *bool                 `json:"storytellerPaused,omitempty"`
	ManualRulings     *bool                 `json:"manualRulings,omitempty"`
	StorytellerTimer  *GameVoteTimer        `json:"storytellerTimer,omitempty"`
	SecretVoting      *bool                 `json:"secretVoting,omitempty"`
	ExpansionContest  *GameExpansionContest `json:"expansionContest,omitempty"`
	Result            *GameResult           `json:"result,omitempty"`
	InterruptedReason *string               `json:"interruptedReason,omitempty"`
	RecoveryPaused    *bool                 `json:"recoveryPaused,omitempty"`
	NightTurnSeat     *int                  `json:"nightTurnSeat,omitempty"`
	Phase             string                `json:"phase"`
	Day               int                   `json:"day"`
	Players           []GamePublicPlayer    `json:"players"`
	History           []GamePublicEvent     `json:"history"`
	Ballot            *GameBallot           `json:"ballot,omitempty"`
	VoteTimer         *GameVoteTimer        `json:"voteTimer,omitempty"`
	Pending           *GamePublicAction     `json:"pending,omitempty"`
	BlockID           *string               `json:"blockId,omitempty"`
	BlockVotes        int                   `json:"blockVotes"`
	Tied              bool                  `json:"tied"`
	Winner            *string               `json:"winner,omitempty"`
	Self              *GameSelf             `json:"self,omitempty"`
	Grimoire          *GameGrimoire         `json:"grimoire,omitempty"`
	Fabled            *[]string             `json:"fabled,omitempty"`
	Fiddler           *[]string             `json:"fiddler,omitempty"`
	Arbitration       *GameArbitration      `json:"arbitration,omitempty"`
	CandidateVoting   *bool                 `json:"candidateVoting,omitempty"`
	Nominees          *[]GameNominee        `json:"nominees,omitempty"`
	VoteTargetID      *string               `json:"voteTargetId,omitempty"`
	Deal              *GameRoleDeal         `json:"deal,omitempty"`
}

type StartGame struct {
	ManualRulings *bool             `json:"manualRulings,omitempty"`
	Assignments   *[]GameAssignment `json:"assignments,omitempty"`
	Bluffs        *[]string         `json:"bluffs,omitempty"`
	RedHerring    *string           `json:"redHerring,omitempty"`
}

type GameCommandPayload struct {
	RoomID  string      `json:"roomId"`
	Command GameCommand `json:"command"`
}

type GameCommandMessage struct {
	Version   int                `json:"version"`
	Type      string             `json:"type"`
	RequestID string             `json:"requestId"`
	Payload   GameCommandPayload `json:"payload"`
}

const GameCommandMessageType = "game.command"

type GameSnapshotPayload struct {
	RoomID       string   `json:"roomId"`
	ViewRevision string   `json:"viewRevision"`
	View         GameView `json:"view"`
}

type GameSnapshot struct {
	Version int                 `json:"version"`
	Type    string              `json:"type"`
	Payload GameSnapshotPayload `json:"payload"`
}

const GameSnapshotType = "game.snapshot"

type GamePublicAction struct {
	Kind     string `json:"kind"`
	PlayerID string `json:"playerId"`
	TargetID string `json:"targetId"`
}

type BMRState struct {
	Effects               *[]BMREffect         `json:"effects,omitempty"`
	Used                  *map[string]bool     `json:"used,omitempty"`
	Last                  *map[string]string   `json:"last,omitempty"`
	Grandchildren         *map[string]string   `json:"grandchildren,omitempty"`
	PoCharged             *map[string]bool     `json:"poCharged,omitempty"`
	Shabaloth             *map[string][]string `json:"shabaloth,omitempty"`
	Pukka                 *map[string]string   `json:"pukka,omitempty"`
	Woke                  *map[string]bool     `json:"woke,omitempty"`
	GoonChosen            *map[string]bool     `json:"goonChosen,omitempty"`
	ZombuulDead           *map[string]bool     `json:"zombuulDead,omitempty"`
	DayDeath              bool                 `json:"dayDeath"`
	OutsiderDayDeath      bool                 `json:"outsiderDayDeath"`
	PreviousDayDeath      bool                 `json:"previousDayDeath"`
	PreviousOutsiderDeath bool                 `json:"previousOutsiderDeath"`
	Moonchild             *map[string]string   `json:"moonchild,omitempty"`
	MoonchildGood         *map[string]bool     `json:"moonchildGood,omitempty"`
	MoonchildPending      *map[string]bool     `json:"moonchildPending,omitempty"`
	Gossip                *map[string]bool     `json:"gossip,omitempty"`
	PacifistSaved         *map[string]bool     `json:"pacifistSaved,omitempty"`
	MastermindID          *string              `json:"mastermindId,omitempty"`
	MastermindDay         *int                 `json:"mastermindDay,omitempty"`
}

type BMREffect struct {
	Source     string `json:"source"`
	SourceRole string `json:"sourceRole"`
	Target     string `json:"target"`
	Kind       string `json:"kind"`
	UntilDusk  int    `json:"untilDusk"`
}

type SNVState struct {
	Abilities      map[string]string           `json:"abilities"`
	Used           map[string]bool             `json:"used"`
	FirstDay       map[string]int              `json:"firstDay"`
	Curses         map[string]SNVSelection     `json:"curses"`
	Madness        map[string]SNVSelection     `json:"madness"`
	Twins          map[string]string           `json:"twins"`
	Sweetheart     map[string]string           `json:"sweetheart"`
	SnakePoison    map[string]bool             `json:"snakePoison"`
	Vigormortis    map[string]SNVSelection     `json:"vigormortis"`
	Reactions      map[string]string           `json:"reactions"`
	DeathImpaired  map[string]bool             `json:"deathImpaired"`
	Guesses        map[string][]GameAssignment `json:"guesses"`
	GuessDay       map[string]int              `json:"guessDay"`
	Abnormal       map[string]bool             `json:"abnormal"`
	AbnormalDay    int                         `json:"abnormalDay"`
	Votes          []SNVSelection              `json:"votes"`
	Nominations    []SNVSelection              `json:"nominations"`
	FangGuJumped   bool                        `json:"fangGuJumped"`
	ArbitraryNight int                         `json:"arbitraryNight"`
}

type SNVSelection struct {
	Target string  `json:"target"`
	Role   *string `json:"role,omitempty"`
	Source *string `json:"source,omitempty"`
	Day    int     `json:"day"`
}

type ExtraState struct {
	Fabled           *[]string         `json:"fabled,omitempty"`
	Used             map[string]bool   `json:"used"`
	Daily            map[string]int    `json:"daily"`
	Targets          map[string]string `json:"targets"`
	Abilities        map[string]string `json:"abilities"`
	Tokens           map[string]int    `json:"tokens"`
	Sober            *string           `json:"sober,omitempty"`
	Double           *string           `json:"double,omitempty"`
	Bone             *string           `json:"bone,omitempty"`
	Funny            *string           `json:"funny,omitempty"`
	Duchess          *[]string         `json:"duchess,omitempty"`
	DuchessLiar      *string           `json:"duchessLiar,omitempty"`
	Revolutionary    *[]string         `json:"revolutionary,omitempty"`
	Fiddler          *[]string         `json:"fiddler,omitempty"`
	ToymakerSkipped  bool              `json:"toymakerSkipped"`
	FabledState      *FabledState      `json:"fabledState,omitempty"`
	InitialEvil      *map[string]bool  `json:"initialEvil,omitempty"`
	ExileReturnPhase *string           `json:"exileReturnPhase,omitempty"`
}

type FabledState struct {
	DuchessDay             int                         `json:"duchessDay"`
	DuchessResolvedDay     int                         `json:"duchessResolvedDay"`
	FibbinTarget           *string                     `json:"fibbinTarget,omitempty"`
	FibbinKind             *string                     `json:"fibbinKind,omitempty"`
	FibbinAnswer           *GameInformation            `json:"fibbinAnswer,omitempty"`
	RevolutionaryAlignment *string                     `json:"revolutionaryAlignment,omitempty"`
	RegistrationUsed       bool                        `json:"registrationUsed"`
	RegistrationPlayerID   *string                     `json:"registrationPlayerId,omitempty"`
	FiddlerVotes           *map[string]map[string]bool `json:"fiddlerVotes,omitempty"`
}

type GameStatement struct {
	Kind     string `json:"kind"`
	PlayerID string `json:"playerId"`
	Value    string `json:"value"`
	Not      *bool  `json:"not,omitempty"`
}

type GameProposal struct {
	Kind      string           `json:"kind"`
	Text      string           `json:"text"`
	Status    string           `json:"status"`
	Id        *string          `json:"id,omitempty"`
	Reason    *string          `json:"reason,omitempty"`
	Eligible  *[]string        `json:"eligible,omitempty"`
	Threshold *int             `json:"threshold,omitempty"`
	Votes     *map[string]bool `json:"votes,omitempty"`
	StartedAt *string          `json:"startedAt,omitempty"`
	ExpiresAt *string          `json:"expiresAt,omitempty"`
}

type GameProgramDurations struct {
	DiscussionMinutes int `json:"discussionMinutes"`
	NightTurnSeconds  int `json:"nightTurnSeconds"`
}

type GameArbitration struct {
	Paused          bool                  `json:"paused"`
	Moderator       bool                  `json:"moderator"`
	ResumeAllowed   *bool                 `json:"resumeAllowed,omitempty"`
	Ready           bool                  `json:"ready"`
	Message         string                `json:"message"`
	Proposals       []GameProposal        `json:"proposals"`
	Orders          []GameCommand         `json:"orders"`
	Consents        map[string]bool       `json:"consents"`
	Note            *string               `json:"note,omitempty"`
	ServerTime      *string               `json:"serverTime,omitempty"`
	Timed           *bool                 `json:"timed,omitempty"`
	Durations       *GameProgramDurations `json:"durations,omitempty"`
	NightInputOpen  *bool                 `json:"nightInputOpen,omitempty"`
	Timer           *GamePhaseTimer       `json:"timer,omitempty"`
	EndDayVotes     *int                  `json:"endDayVotes,omitempty"`
	EndDayThreshold *int                  `json:"endDayThreshold,omitempty"`
	EndDayVoted     *bool                 `json:"endDayVoted,omitempty"`
}

type CatalogNight struct {
	FirstNight *int `json:"firstNight,omitempty"`
	OtherNight *int `json:"otherNight,omitempty"`
}

type CatalogReminder struct {
	Key     string `json:"key"`
	LabelRu string `json:"labelRu"`
}

type CatalogSource struct {
	Url string `json:"url"`
}

type CatalogAbilityType string

const (
	CatalogAbilityTypeActive  CatalogAbilityType = "active"
	CatalogAbilityTypePassive CatalogAbilityType = "passive"
	CatalogAbilityTypeMixed   CatalogAbilityType = "mixed"
)

type CatalogImplementationStatus string

const (
	CatalogImplementationStatusImplemented    CatalogImplementationStatus = "implemented"
	CatalogImplementationStatusNotImplemented CatalogImplementationStatus = "not_implemented"
)

type CatalogAdaptationLevel string

const (
	CatalogAdaptationLevelA CatalogAdaptationLevel = "A"
	CatalogAdaptationLevelB CatalogAdaptationLevel = "B"
	CatalogAdaptationLevelC CatalogAdaptationLevel = "C"
	CatalogAdaptationLevelD CatalogAdaptationLevel = "D"
)

type CatalogRole struct {
	Id                   string                       `json:"id"`
	NameEn               string                       `json:"nameEn"`
	NameRu               string                       `json:"nameRu"`
	Edition              string                       `json:"edition"`
	Team                 string                       `json:"team"`
	AbilityType          CatalogAbilityType           `json:"abilityType"`
	ImplementationStatus *CatalogImplementationStatus `json:"implementationStatus,omitempty"`
	AdaptationLevel      *CatalogAdaptationLevel      `json:"adaptationLevel,omitempty"`
	AbilityRu            string                       `json:"abilityRu"`
	Setup                bool                         `json:"setup"`
	Night                CatalogNight                 `json:"night"`
	Reminders            []CatalogReminder            `json:"reminders"`
	ExceptionsRu         []string                     `json:"exceptionsRu"`
	Source               CatalogSource                `json:"source"`
}

type CatalogMechanic struct {
	Title string `json:"title"`
	Text  string `json:"text"`
	Url   string `json:"url"`
}

type RulesCatalog struct {
	RulesetVersion string            `json:"rulesetVersion"`
	Roles          []CatalogRole     `json:"roles"`
	Mechanics      []CatalogMechanic `json:"mechanics"`
}

type ProfileUpdate struct {
	DisplayName     string  `json:"displayName"`
	Description     string  `json:"description"`
	CharacterGender string  `json:"characterGender"`
	Avatar          *string `json:"avatar,omitempty"`
}

type UserProfile struct {
	User            User    `json:"user"`
	DisplayName     string  `json:"displayName"`
	Description     string  `json:"description"`
	CharacterGender string  `json:"characterGender"`
	CreatedAt       string  `json:"createdAt"`
	AvatarUrl       *string `json:"avatarUrl,omitempty"`
}

type AccountHistoryEntry struct {
	Room          RoomSummary `json:"room"`
	FinishedAt    string      `json:"finishedAt"`
	Participation string      `json:"participation"`
	Winner        string      `json:"winner"`
	Role          *string     `json:"role,omitempty"`
	Alignment     *string     `json:"alignment,omitempty"`
}

type AccountHistory struct {
	Entries []AccountHistoryEntry `json:"entries"`
}

type GameNominee struct {
	NominatorID string `json:"nominatorId"`
	NomineeID   string `json:"nomineeId"`
	Votes       int    `json:"votes"`
	Completed   bool   `json:"completed"`
}

type SpectatorView struct {
	StorytellerInvitation *bool              `json:"storytellerInvitation,omitempty"`
	DevMode               *bool              `json:"devMode,omitempty"`
	AvatarVersions        *map[string]string `json:"avatarVersions,omitempty"`
	Room                  RoomSummary        `json:"room"`
	Game                  GameView           `json:"game"`
	Messages              MessageList        `json:"messages"`
}

type GameRoleDeal struct {
	Taken  map[string]int `json:"taken"`
	Total  int            `json:"total"`
	TurnID *string        `json:"turnId,omitempty"`
}
