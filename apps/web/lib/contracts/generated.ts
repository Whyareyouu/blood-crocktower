// Сгенерировано из docs/contracts/protocol.schema.json. Не редактировать вручную.
export interface Health {
  status: "ok" | "not_ready";
}

export interface Status {
  service: "blood-api";
  stage: "game";
}

export type ErrorCode = "invalid_request" | "unauthenticated" | "forbidden" | "not_found" | "conflict" | "rate_limited" | "unsupported_version" | "internal_error";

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

export type Script = "trouble_brewing" | "bad_moon_rising" | "sects_and_violets";

export type Mode = "human_storyteller" | "program_storyteller";

export type RoomState = "waiting" | "running" | "paused" | "finished";

export interface CreateRoom {
  name: string;
  script: Script;
  mode: Mode;
  capacity: number;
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
}

export interface GamePlayer {
  id: string;
  name: string;
  seat: number;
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
}

export interface GameCommand {
  kind: "configure" | "advance" | "night_choice" | "night_resolve" | "claim" | "nominate" | "resolve_nomination" | "slayer" | "resolve_slayer" | "vote" | "count_vote";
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
  bluffs?: Array<string>;
  redHerring?: string;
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
}

export interface GamePublicPlayer {
  id: string;
  name: string;
  seat: number;
  alive: boolean;
  ghostVote: boolean;
}

export interface GameSelf {
  role: string;
  alignment: string;
  information: Array<GameInformation>;
  choice?: GameCommand;
}

export interface GameGrimoire {
  information: Record<string, Array<GameInformation>>;
  players: Array<GamePlayer>;
  nightQueue: Array<GameNightStep>;
  nightIndex: number;
  choices: Record<string, GameCommand>;
  bluffs: Array<string>;
  redHerring: string;
}

export interface GameView {
  phase: string;
  day: number;
  players: Array<GamePublicPlayer>;
  history: Array<GamePublicEvent>;
  ballot?: GameBallot;
  pending?: GamePublicAction;
  blockId?: string;
  blockVotes: number;
  tied: boolean;
  winner?: string;
  self?: GameSelf;
  grimoire?: GameGrimoire;
}

export interface StartGame {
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
