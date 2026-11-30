// Сгенерировано из docs/contracts/protocol.schema.json. Не редактировать вручную.
export interface Health {
  status: "ok" | "not_ready";
}

export interface Status {
  service: "blood-api";
  stage: "game";
}

export type ErrorCode = "invalid_request" | "unauthenticated" | "forbidden" | "not_found" | "conflict" | "rate_limited" | "unsupported_version" | "internal_error" | "access_expired";

export interface APIError {
  code: ErrorCode;
  message: string;
  requestId?: string;
}

export interface User {
  id: string;
  login: string;
}

export interface Credentials {
  login: string;
  password: string;
}

export interface Session {
  user: User;
  csrfToken: string;
}

export type Script = "trouble_brewing" | "bad_moon_rising" | "sects_and_violets" | "experimental";

export type Mode = "human_storyteller" | "program_storyteller";

export type RoomState = "waiting" | "running" | "paused" | "finished";

export interface CreateRoom {
  name: string;
  script: Script;
  mode: Mode;
  capacity: number;
  password?: string;
}

export interface JoinRoom {
  password?: string;
}

export interface RoomSummary {
  id: string;
  name: string;
  script: Script;
  mode: Mode;
  creator: User;
  capacity: number;
  playerCount: number;
  state: RoomState;
  private: boolean;
  joinable: boolean;
}

export interface RoomList {
  rooms: Array<RoomSummary>;
}

export interface Participant {
  user: User;
  seat?: number;
  ready: boolean;
  connected: boolean;
  publicAlive: boolean;
  travellerRole?: string;
}

export interface RoomView {
  room: RoomSummary;
  participants: Array<Participant>;
  avatarVersions?: Record<string, string>;
  canFillDevLobby?: boolean;
  canSkipDevPhases?: boolean;
  devMode?: boolean;
  storytellerId?: string;
  travellerRequests: Array<TravellerApplication>;
}

export interface SelfView {
  userId: string;
  shownRoleId?: string;
  shownAlignment?: "good" | "evil";
  information: Array<string>;
}

export interface Message {
  id: string;
  sender: User;
  text: string;
  sentAt: string;
}

export interface SendMessage {
  text: string;
}

export interface MessageList {
  messages: Array<Message>;
  nextCursor?: string;
}

export interface Conversation {
  id: string;
  roomId: string;
  members: Array<User>;
  latestIncomingMessageId?: string;
}

export interface ConversationList {
  conversations: Array<Conversation>;
}

export interface CreateConversation {
  participantId: string;
}

export type SubscribeRoomsPayload = Record<string, never>;

export interface SubscribeRoomPayload {
  roomId: string;
}

export interface SubscribeConversationPayload {
  conversationId: string;
}

export interface SetReadyPayload {
  roomId: string;
  ready: boolean;
}

export interface SetSeatPayload {
  roomId: string;
  seat: number;
}

export interface SendRoomMessagePayload {
  roomId: string;
  text: string;
}

export interface SendPrivateMessagePayload {
  conversationId: string;
  text: string;
}

export type PingPayload = Record<string, never>;

export type AckPayload = Record<string, never>;

export interface RoomSnapshotPayload {
  roomId: string;
  viewRevision: string;
  view: RoomView;
}

export interface SelfSnapshotPayload {
  roomId: string;
  viewRevision: string;
  view: SelfView;
}

export interface RoomsSnapshotPayload {
  viewRevision: string;
  view: RoomList;
}

export interface ConversationSnapshotPayload {
  conversationId: string;
  viewRevision: string;
  view: MessageList;
}

export interface PongPayload {
  serverTime: string;
}

export interface GamePhaseTimer {
  kind: "night_turn" | "discussion" | "nominations" | "voting";
  expiresAt?: string;
  playerId?: string;
}

export interface GameVoteTimer {
  serverTime: string;
  expiresAt?: string;
  durationSeconds: number;
}

export interface SubscribeRooms {
  version: 1;
  type: "rooms.subscribe";
  requestId: string;
  payload: SubscribeRoomsPayload;
}

export interface SubscribeRoom {
  version: 1;
  type: "room.subscribe";
  requestId: string;
  payload: SubscribeRoomPayload;
}

export interface SubscribeConversation {
  version: 1;
  type: "conversation.subscribe";
  requestId: string;
  payload: SubscribeConversationPayload;
}

export interface SetReady {
  version: 1;
  type: "room.ready";
  requestId: string;
  payload: SetReadyPayload;
}

export interface SetSeat {
  version: 1;
  type: "room.seat";
  requestId: string;
  payload: SetSeatPayload;
}

export interface SendRoomMessage {
  version: 1;
  type: "room.message.send";
  requestId: string;
  payload: SendRoomMessagePayload;
}

export interface SendPrivateMessage {
  version: 1;
  type: "conversation.message.send";
  requestId: string;
  payload: SendPrivateMessagePayload;
}

export interface Ping {
  version: 1;
  type: "ping";
  requestId: string;
  payload: PingPayload;
}

export interface Ack {
  version: 1;
  type: "ack";
  requestId: string;
  payload: AckPayload;
}

export interface Error {
  version: 1;
  type: "error";
  requestId?: string;
  payload: APIError;
}

export interface RoomsSnapshot {
  version: 1;
  type: "rooms.snapshot";
  payload: RoomsSnapshotPayload;
}

export interface RoomSnapshot {
  version: 1;
  type: "room.snapshot";
  payload: RoomSnapshotPayload;
}

export interface SelfSnapshot {
  version: 1;
  type: "self.snapshot";
  payload: SelfSnapshotPayload;
}

export interface ConversationSnapshot {
  version: 1;
  type: "conversation.snapshot";
  payload: ConversationSnapshotPayload;
}

export interface Pong {
  version: 1;
  type: "pong";
  payload: PongPayload;
}

export type ClientMessage = SubscribeRooms | SubscribeRoom | SubscribeConversation | SetReady | SetSeat | SendRoomMessage | SendPrivateMessage | Ping | GameCommandMessage;

export type ServerMessage = Ack | Error | RoomsSnapshot | RoomSnapshot | SelfSnapshot | ConversationSnapshot | Pong | RoomMessagesSnapshot | ConversationListSnapshot | GameSnapshot;

export interface CSRFToken {
  csrfToken: string;
}

export interface TravellerApplication {
  user: User;
  requestedAt: string;
}

export interface TravellerRequestList {
  roomIds: Array<string>;
}

export interface ReadyChange {
  ready: boolean;
}

export interface SeatChange {
  seat: number;
}

export interface RoomMessagesSnapshotPayload {
  roomId: string;
  viewRevision: string;
  view: MessageList;
}

export interface RoomMessagesSnapshot {
  version: 1;
  type: "room.messages.snapshot";
  payload: RoomMessagesSnapshotPayload;
}

export interface ConversationListSnapshotPayload {
  roomId: string;
  viewRevision: string;
  view: ConversationList;
}

export interface ConversationListSnapshot {
  version: 1;
  type: "room.conversations.snapshot";
  payload: ConversationListSnapshotPayload;
}

export interface GameAssignment {
  playerId: string;
  role: string;
  shownRole?: string;
  alignment?: "good" | "evil";
}

export interface GamePlayer {
  id: string;
  name: string;
  seat: number;
  colorSeat?: number;
  role: string;
  shownRole: string;
  alignment: string;
  alive: boolean;
  publicAlive: boolean;
  ghostVote: boolean;
  poisoned: boolean;
  protected: boolean;
  masterId?: string;
  virginUsed: boolean;
  slayerUsed: boolean;
  exiled?: boolean;
  drunk?: boolean;
}

export interface GameCommand {
  kind: "configure" | "advance" | "night_choice" | "night_resolve" | "expansion_ability" | "expansion_resolve" | "claim" | "nominate" | "resolve_nomination" | "slayer" | "resolve_slayer" | "vote" | "count_vote" | "admit_traveler" | "exile" | "donate_vote" | "fabled" | "fabled_action" | "traveler_action" | "gossip" | "moonchild" | "bmr_resolve" | "ability" | "resolve_ability" | "juggle" | "reaction" | "madness" | "arbitrary_deaths" | "abnormal" | "fiddler_vote" | "fiddler_resolve" | "duchess_visit" | "rule_query" | "pause" | "resume" | "propose" | "cancel_pending" | "voice_claim" | "night_ready" | "clear_orders" | "reaction_choice" | "retry_step" | "visit_consent" | "proposal_vote" | "take_card" | "end_day_vote" | "storyteller_pause" | "storyteller_resume" | "storyteller_timer" | "storyteller_rules" | "storyteller_notes" | "storyteller_marker" | "storyteller_call" | "storyteller_call_ack" | "storyteller_ruling" | "storyteller_correct" | "storyteller_invite" | "storyteller_accept" | "storyteller_cancel_invite" | "moderator_leave" | "program_timer" | "dev_skip_day" | "dev_skip_night" | "dev_finish_game";
  ruling?: StorytellerRuling;
  durations?: GameProgramDurations;
  callId?: string;
  playerId?: string;
  targetId?: string;
  successorId?: string;
  targets?: Array<string>;
  role?: string;
  number?: number;
  yes?: boolean;
  text?: string;
  registration?: Record<string, string>;
  assignments?: Array<GameAssignment>;
  roleChoices?: Array<string>;
  bluffs?: Array<string>;
  redHerring?: string;
  ability?: string;
  statements?: Array<GameStatement>;
  questionId?: string;
  questionRole?: string;
  proposalId?: string;
  reason?: string;
}

export interface GameNightStep {
  playerId: string;
  role: string;
}

export interface GameInformation {
  day: number;
  role: string;
  text?: string;
  targets?: Array<string>;
  learnedRole?: string;
  number?: number;
  yes?: boolean;
  grimoire?: Array<GamePlayer>;
  redHerring?: string;
  bluffs?: Array<string>;
}

export interface GamePublicEvent {
  day: number;
  kind: string;
  playerId?: string;
  targetId?: string;
  text?: string;
  yes?: boolean;
  number?: number;
  secret?: boolean;
}

export interface GameBallot {
  nominatorId: string;
  nomineeId: string;
  order: Array<string>;
  index: number;
  hands: Record<string, boolean>;
  counted: Record<string, boolean>;
  votes: number;
  threshold: number;
  kind?: string;
}

export interface GamePublicPlayer {
  id: string;
  name: string;
  seat: number;
  colorSeat?: number;
  alive: boolean;
  ghostVote: boolean;
  travelerRole?: string;
  exiled?: boolean;
}

export interface GameSelf {
  informationRevision?: number;
  nightCall?: NightCall;
  bansheeActivated?: boolean;
  auraColor?: string;
  role: string;
  alignment: string;
  information: Array<GameInformation>;
  choice?: GameCommand;
  nightAction?: GameNightAction;
  dayAbility?: string;
  artistQuestions?: Array<GameArtistQuestionOption>;
}

export interface GameArtistQuestionOption {
  id: string;
  label: string;
  needsPlayer?: boolean;
  needsRole?: boolean;
}

export interface GameNightAction {
  ability: string;
  targets: number;
  role?: "character" | "good" | "demon" | "minions" | "evil_team";
  roleOptions?: Array<string>;
  optional?: boolean;
}

export interface StorytellerRuling {
  effect: "execute" | "death" | "revive" | "poison" | "drunk" | "protect" | "clear_poison" | "clear_drunk" | "clear_protect" | "character" | "information" | "note";
  phase: string;
  day: number;
  alive: boolean;
  name?: string;
  until?: "dawn" | "dusk" | "removed";
  role?: string;
  side?: "good" | "evil";
  survives?: boolean;
}

export interface NightCall {
  id: string;
  playerId: string;
  step: number;
  acknowledged?: boolean;
}

export interface StorytellerDecision {
  id: number;
  day: number;
  phase: string;
  kind: string;
  targetId?: string;
  name?: string;
  reason?: string;
  outcome?: string;
  corrects?: number;
}

export interface StorytellerEffect {
  targetId: string;
  kind: string;
  until: string;
}

export interface StorytellerDesk {
  notes?: string;
  markers?: Record<string, string>;
  journal?: Array<StorytellerDecision>;
  nightCall?: NightCall;
  handoffLogin?: string;
}

export interface StorytellerNightChoice {
  playerId: string;
  action: GameNightAction;
  automatic?: boolean;
}

export interface GameGrimoire {
  nightChoice?: StorytellerNightChoice;
  desk?: StorytellerDesk;
  manualEffects?: Array<StorytellerEffect>;
  expansionNotes?: Array<string>;
  information: Record<string, Array<GameInformation>>;
  players: Array<GamePlayer>;
  nightQueue: Array<GameNightStep>;
  nightIndex: number;
  choices: Record<string, GameCommand>;
  bluffs: Array<string>;
  redHerring: string;
  bmr?: BMRState;
  snv?: SNVState;
  extra?: ExtraState;
}

export interface GameRevealedPlayer {
  id: string;
  role: string;
  shownRole: string;
  alignment: "good" | "evil";
}

export interface GameResult {
  reason?: string;
  players: Array<GameRevealedPlayer>;
}

export interface GameExpansionContest {
  kind: "psychopath" | "boomdandy" | "politician";
  expiresAt: string;
  targets: Array<string>;
  canAct: boolean;
  paused?: boolean;
}

export interface GameView {
  storytellerPaused?: boolean;
  manualRulings?: boolean;
  storytellerTimer?: GameVoteTimer;
  secretVoting?: boolean;
  expansionContest?: GameExpansionContest;
  result?: GameResult;
  interruptedReason?: string;
  recoveryPaused?: boolean;
  nightTurnSeat?: number;
  phase: string;
  day: number;
  players: Array<GamePublicPlayer>;
  history: Array<GamePublicEvent>;
  ballot?: GameBallot;
  voteTimer?: GameVoteTimer;
  pending?: GamePublicAction;
  blockId?: string;
  blockVotes: number;
  tied: boolean;
  winner?: string;
  self?: GameSelf;
  grimoire?: GameGrimoire;
  fabled?: Array<string>;
  fiddler?: Array<string>;
  arbitration?: GameArbitration;
  candidateVoting?: boolean;
  nominees?: Array<GameNominee>;
  voteTargetId?: string;
  deal?: GameRoleDeal;
}

export interface StartGame {
  manualRulings?: boolean;
  assignments?: Array<GameAssignment>;
  bluffs?: Array<string>;
  redHerring?: string;
}

export interface GameCommandPayload {
  roomId: string;
  command: GameCommand;
}

export interface GameCommandMessage {
  version: 1;
  type: "game.command";
  requestId: string;
  payload: GameCommandPayload;
}

export interface GameSnapshotPayload {
  roomId: string;
  viewRevision: string;
  view: GameView;
}

export interface GameSnapshot {
  version: 1;
  type: "game.snapshot";
  payload: GameSnapshotPayload;
}

export interface GamePublicAction {
  kind: string;
  playerId: string;
  targetId: string;
}

export interface BMRState {
  effects?: Array<BMREffect>;
  used?: Record<string, boolean>;
  last?: Record<string, string>;
  grandchildren?: Record<string, string>;
  poCharged?: Record<string, boolean>;
  shabaloth?: Record<string, Array<string>>;
  pukka?: Record<string, string>;
  woke?: Record<string, boolean>;
  goonChosen?: Record<string, boolean>;
  zombuulDead?: Record<string, boolean>;
  dayDeath: boolean;
  outsiderDayDeath: boolean;
  previousDayDeath: boolean;
  previousOutsiderDeath: boolean;
  moonchild?: Record<string, string>;
  moonchildGood?: Record<string, boolean>;
  moonchildPending?: Record<string, boolean>;
  gossip?: Record<string, boolean>;
  pacifistSaved?: Record<string, boolean>;
  mastermindId?: string;
  mastermindDay?: number;
}

export interface BMREffect {
  source: string;
  sourceRole: string;
  target: string;
  kind: string;
  untilDusk: number;
}

export interface SNVState {
  abilities: Record<string, string>;
  used: Record<string, boolean>;
  firstDay: Record<string, number>;
  curses: Record<string, SNVSelection>;
  madness: Record<string, SNVSelection>;
  twins: Record<string, string>;
  sweetheart: Record<string, string>;
  snakePoison: Record<string, boolean>;
  vigormortis: Record<string, SNVSelection>;
  reactions: Record<string, string>;
  deathImpaired: Record<string, boolean>;
  guesses: Record<string, Array<GameAssignment>>;
  guessDay: Record<string, number>;
  abnormal: Record<string, boolean>;
  abnormalDay: number;
  votes: Array<SNVSelection>;
  nominations: Array<SNVSelection>;
  fangGuJumped: boolean;
  arbitraryNight: number;
}

export interface SNVSelection {
  target: string;
  role?: string;
  source?: string;
  day: number;
}

export interface ExtraState {
  fabled?: Array<string>;
  used: Record<string, boolean>;
  daily: Record<string, number>;
  targets: Record<string, string>;
  abilities: Record<string, string>;
  tokens: Record<string, number>;
  sober?: string;
  double?: string;
  bone?: string;
  funny?: string;
  duchess?: Array<string>;
  duchessLiar?: string;
  revolutionary?: Array<string>;
  fiddler?: Array<string>;
  toymakerSkipped: boolean;
  fabledState?: FabledState;
  initialEvil?: Record<string, boolean>;
  exileReturnPhase?: string;
}

export interface FabledState {
  duchessDay: number;
  duchessResolvedDay: number;
  fibbinTarget?: string;
  fibbinKind?: string;
  fibbinAnswer?: GameInformation;
  revolutionaryAlignment?: string;
  registrationUsed: boolean;
  registrationPlayerId?: string;
  fiddlerVotes?: Record<string, Record<string, boolean>>;
}

export interface GameStatement {
  kind: "role" | "alignment" | "alive" | "executed";
  playerId: string;
  value: string;
  not?: boolean;
}

export interface GameProposal {
  kind: "review" | "rule_amendment" | "retry" | "cancel" | "end_game";
  text: string;
  status: "pending" | "accepted" | "rejected" | "failed";
  id?: string;
  reason?: string;
  eligible?: Array<string>;
  threshold?: number;
  votes?: Record<string, boolean>;
  startedAt?: string;
  expiresAt?: string;
}

export interface GameProgramDurations {
  discussionMinutes: number;
  nightTurnSeconds: number;
}

export interface GameArbitration {
  paused: boolean;
  moderator: boolean;
  resumeAllowed?: boolean;
  ready: boolean;
  message: string;
  proposals: Array<GameProposal>;
  orders: Array<GameCommand>;
  consents: Record<string, boolean>;
  note?: string;
  serverTime?: string;
  timed?: boolean;
  durations?: GameProgramDurations;
  nightInputOpen?: boolean;
  timer?: GamePhaseTimer;
  endDayVotes?: number;
  endDayThreshold?: number;
  endDayVoted?: boolean;
}

export interface CatalogNight {
  firstNight?: number;
  otherNight?: number;
}

export interface CatalogReminder {
  key: string;
  labelRu: string;
}

export interface CatalogSource {
  url: string;
}

export type CatalogAbilityType = "active" | "passive" | "mixed";

export type CatalogImplementationStatus = "implemented" | "not_implemented";

export type CatalogAdaptationLevel = "A" | "B" | "C" | "D";

export interface CatalogRole {
  id: string;
  nameEn: string;
  nameRu: string;
  edition: string;
  team: string;
  abilityType: CatalogAbilityType;
  implementationStatus?: CatalogImplementationStatus;
  adaptationLevel?: CatalogAdaptationLevel;
  abilityRu: string;
  setup: boolean;
  night: CatalogNight;
  reminders: Array<CatalogReminder>;
  exceptionsRu: Array<string>;
  source: CatalogSource;
}

export interface CatalogMechanic {
  title: string;
  text: string;
  url: string;
}

export interface RulesCatalog {
  rulesetVersion: string;
  roles: Array<CatalogRole>;
  mechanics: Array<CatalogMechanic>;
}

export interface ProfileUpdate {
  displayName: string;
  description: string;
  characterGender: "unspecified" | "female" | "male";
  avatar?: string;
}

export interface UserProfile {
  user: User;
  displayName: string;
  description: string;
  characterGender: "unspecified" | "female" | "male";
  createdAt: string;
  avatarUrl?: string;
}

export interface AccountHistoryEntry {
  room: RoomSummary;
  finishedAt: string;
  participation: "player" | "storyteller" | "spectator";
  winner: "good" | "evil";
  role?: string;
  alignment?: "good" | "evil";
}

export interface AccountHistory {
  entries: Array<AccountHistoryEntry>;
}

export interface GameNominee {
  nominatorId: string;
  nomineeId: string;
  votes: number;
  completed: boolean;
}

export interface SpectatorView {
  storytellerInvitation?: boolean;
  devMode?: boolean;
  avatarVersions?: Record<string, string>;
  room: RoomSummary;
  game: GameView;
  messages: MessageList;
}

export interface GameRoleDeal {
  taken: Record<string, number>;
  total: number;
  turnId?: string;
}
