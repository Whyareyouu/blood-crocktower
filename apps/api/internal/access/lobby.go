package access

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"blood/apps/api/internal/auth"
	"blood/apps/api/internal/contracts"
	"blood/apps/api/internal/game"
	"github.com/alexedwards/argon2id"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var (
	ErrConflict = errors.New("состояние комнаты изменилось")
	ErrInvalid  = errors.New("некорректные данные")
)

// Ordinal используется только для пагинации внутри разрешённого потока.
// Клиент получает случайный ID, а не общий счётчик чужих сообщений.
type ChatMessage struct {
	Ordinal        uint64    `gorm:"primaryKey"`
	ID             string    `gorm:"size:128;uniqueIndex;not null"`
	RoomID         string    `gorm:"size:128;not null;index"`
	Room           Room      `gorm:"constraint:OnDelete:CASCADE"`
	ConversationID string    `gorm:"size:128;not null;index"`
	SenderID       string    `gorm:"size:64;not null;uniqueIndex:,composite:message_request"`
	Sender         auth.User `gorm:"constraint:OnDelete:RESTRICT"`
	RequestID      string    `gorm:"size:128;not null;uniqueIndex:,composite:message_request"`
	Text           string    `gorm:"size:2000;not null"`
	CreatedAt      time.Time
}

type TravellerRequest struct {
	RoomID    string    `gorm:"primaryKey;size:128"`
	Room      Room      `gorm:"constraint:OnDelete:CASCADE"`
	UserID    string    `gorm:"primaryKey;size:64"`
	User      auth.User `gorm:"constraint:OnDelete:CASCADE"`
	CreatedAt time.Time
}

var ErrActiveLobby = fmt.Errorf("%w: уже есть активное лобби", ErrConflict)

var ErrRoomPassword = errors.New("неверный пароль лобби")

func summary(r Room, count int) contracts.RoomSummary {
	return contracts.RoomSummary{Id: r.ID, Name: r.Name, Creator: contracts.User{Id: r.Creator.ID, Login: r.Creator.Login},
		Script: r.Script, Mode: r.Mode, Capacity: r.Capacity, PlayerCount: count, State: r.State,
		Private: r.PasswordHash != "", Joinable: r.State == contracts.RoomStateWaiting && count < r.Capacity}
}

func (p *Policy) Rooms(ctx context.Context) (contracts.RoomList, error) {
	result := contracts.RoomList{Rooms: []contracts.RoomSummary{}}
	var rooms []Room
	err := p.db.WithContext(ctx).Preload("Creator").Where(clause.Eq{Column: "password_hash", Value: ""}).Where(clause.Neq{Column: "state", Value: contracts.RoomStateFinished}).Order("id").Find(&rooms).Error
	if err != nil {
		return result, err
	}
	var members []Membership
	if err := p.db.WithContext(ctx).Where(map[string]any{"player": true}).Find(&members).Error; err != nil {
		return result, err
	}
	counts := map[string]int{}
	for _, m := range members {
		counts[m.RoomID]++
	}
	for _, r := range rooms {
		result.Rooms = append(result.Rooms, summary(r, counts[r.ID]))
	}
	return result, nil
}

func roomView(db *gorm.DB, r Room) (contracts.RoomView, error) {
	result := contracts.RoomView{Participants: []contracts.Participant{}, StorytellerID: r.StorytellerID, TravellerRequests: []contracts.TravellerApplication{}}
	if err := db.Preload("Creator").Where(&Room{ID: r.ID}).Take(&r).Error; err != nil {
		return result, err
	}
	var members []Membership
	if err := db.Preload("User").Where(&Membership{RoomID: r.ID}).Order("user_id").Find(&members).Error; err != nil {
		return result, err
	}
	count := 0
	userIDs := make([]string, 0, len(members))
	for _, m := range members {
		if m.Player {
			count++
		}
		userIDs = append(userIDs, m.UserID)
		result.Participants = append(result.Participants, contracts.Participant{User: contracts.User{Id: m.User.ID, Login: m.User.Login}, Seat: m.Seat, Ready: m.Ready, PublicAlive: true})
	}
	avatars, err := avatarVersions(db, userIDs)
	if err != nil {
		return result, err
	}
	if len(avatars) > 0 {
		result.AvatarVersions = &avatars
	}
	{
		var record GameRecord
		err := db.Where(&GameRecord{RoomID: r.ID}).Take(&record).Error
		if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
			return result, err
		}
		if err == nil {
			public := game.Project(record.State, "", false)
			for i := range result.Participants {
				for _, player := range public.Players {
					if player.ID == result.Participants[i].User.Id {
						result.Participants[i].PublicAlive = player.Alive
					}
				}
			}
		}
	}
	result.Room = summary(r, count)
	return result, nil
}

func avatarVersions(db *gorm.DB, userIDs []string) (map[string]string, error) {
	versions := make(map[string]string)
	if len(userIDs) == 0 {
		return versions, nil
	}
	var profiles []auth.Profile
	err := db.Select("user_id", "avatar_version").
		Where(map[string]any{"user_id": userIDs}).
		Where(clause.Neq{Column: "avatar_version", Value: ""}).Find(&profiles).Error
	for _, profile := range profiles {
		versions[profile.UserID] = profile.AvatarVersion
	}
	return versions, err
}

// Все изменения одной комнаты и защищённые чтения используют одну блокировку.
// Проверка членства и операция находятся внутри одной транзакции.
func (p *Policy) withRoom(ctx context.Context, roomID string, fn func(*gorm.DB, Room) error) error {
	if roomID == "" {
		return ErrDenied
	}
	return p.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var room Room
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where(&Room{ID: roomID}).Take(&room).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrDenied
			}
			return err
		}
		return fn(tx, room)
	})
}

func membership(tx *gorm.DB, userID, roomID string) (Membership, error) {
	var member Membership
	if userID == "" {
		return member, ErrDenied
	}
	err := tx.Where(&Membership{RoomID: roomID, UserID: userID}).Take(&member).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		err = ErrDenied
	}
	return member, err
}

func (p *Policy) View(ctx context.Context, userID, roomID string) (contracts.RoomView, error) {
	var result contracts.RoomView
	err := p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		member, err := membership(tx, userID, roomID)
		if err != nil {
			return err
		}
		result, err = roomView(tx, r)
		if err == nil && p.devMode {
			result.DevMode = &p.devMode
		}
		if err == nil && p.devMode && r.CreatorID == userID && r.State == contracts.RoomStateWaiting {
			enabled := true
			result.CanFillDevLobby = &enabled
		}
		if err == nil && p.canSkipDevPhases(r, member) {
			enabled := true
			result.CanSkipDevPhases = &enabled
		}
		return err
	})
	return result, err
}

func (p *Policy) CreateRoom(ctx context.Context, userID string, c contracts.CreateRoom) (contracts.RoomView, error) {
	var result contracts.RoomView
	c.Name = strings.TrimSpace(c.Name)
	if userID == "" || utf8.RuneCountInString(c.Name) < 1 || utf8.RuneCountInString(c.Name) > 80 || c.Capacity < 5 || c.Capacity > 20 ||
		(c.Mode != contracts.ModeHumanStoryteller && c.Mode != contracts.ModeProgramStoryteller) ||
		(c.Script != contracts.ScriptTroubleBrewing && c.Script != contracts.ScriptBadMoonRising && c.Script != contracts.ScriptSectsAndViolets && c.Script != contracts.ScriptExperimental) {
		return result, ErrInvalid
	}
	var passwordHash string
	if c.Password != nil {
		length := utf8.RuneCountInString(*c.Password)
		if length < 8 || length > 128 || strings.TrimSpace(*c.Password) == "" {
			return result, ErrInvalid
		}
		var err error
		passwordHash, err = argon2id.CreateHash(*c.Password, argon2id.DefaultParams)
		if err != nil {
			return result, err
		}
	}
	err := p.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// Сериализует лимит комнат, создаваемых одним аккаунтом.
		var user auth.User
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where(&auth.User{ID: userID}).Take(&user).Error; err != nil {
			return err
		}
		var count int64
		if err := tx.Model(&Room{}).Where(&Room{CreatorID: userID}).Where(clause.Neq{Column: "state", Value: contracts.RoomStateFinished}).Count(&count).Error; err != nil {
			return err
		}
		if count >= 1 {
			return ErrActiveLobby
		}
		r := Room{PasswordHash: passwordHash, ID: auth.RandomToken(), Name: c.Name, CreatorID: userID, Mode: c.Mode, Script: c.Script, Capacity: c.Capacity, State: contracts.RoomStateWaiting}
		player := c.Mode == contracts.ModeProgramStoryteller
		if !player {
			r.StorytellerID = &userID
		}
		if err := tx.Create(&r).Error; err != nil {
			return err
		}
		member := Membership{RoomID: r.ID, UserID: userID, Player: player}
		if player {
			firstSeat := 0
			member.Seat = &firstSeat
		}
		if err := tx.Create(&member).Error; err != nil {
			return err
		}
		var err error
		result, err = roomView(tx, r)
		return err
	})
	return result, err
}

func resetReady(tx *gorm.DB, roomID string) error {
	return tx.Model(&Membership{}).Where(&Membership{RoomID: roomID}).Update("ready", false).Error
}

func takeFreeSeat(occupied map[int]bool, capacity int) *int {
	for seat := 0; seat < capacity; seat++ {
		if !occupied[seat] {
			occupied[seat] = true
			return &seat
		}
	}
	return nil
}

func (p *Policy) Join(ctx context.Context, userID, roomID string) error {
	return p.JoinWithPassword(ctx, userID, roomID, "")
}

func (p *Policy) JoinWithPassword(ctx context.Context, userID, roomID, password string) error {
	return p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		member, err := membership(tx, userID, roomID)
		existing := err == nil
		if existing {
			if r.State != contracts.RoomStateWaiting || !member.Player || member.Seat != nil {
				return nil
			}
		} else if !errors.Is(err, ErrDenied) {
			return err
		}
		if !existing && r.PasswordHash != "" {
			if length := utf8.RuneCountInString(password); length < 8 || length > 128 {
				return ErrRoomPassword
			}
			valid, err := argon2id.ComparePasswordAndHash(password, r.PasswordHash)
			if err != nil {
				return err
			}
			if !valid {
				return ErrRoomPassword
			}
		}
		if r.State != contracts.RoomStateWaiting {
			return ErrConflict
		}
		var players []Membership
		if err := tx.Select("seat").Where(map[string]any{"room_id": roomID, "player": true}).Find(&players).Error; err != nil {
			return err
		}
		if !existing && len(players) >= r.Capacity {
			return ErrConflict
		}
		occupied := make(map[int]bool, len(players))
		for _, player := range players {
			if player.Seat != nil {
				occupied[*player.Seat] = true
			}
		}
		seat := takeFreeSeat(occupied, r.Capacity)
		if seat == nil {
			return ErrConflict
		}
		if existing {
			return tx.Model(&member).Update("seat", *seat).Error
		}
		if err := tx.Create(&Membership{RoomID: roomID, UserID: userID, Player: true, Seat: seat}).Error; err != nil {
			return err
		}
		return resetReady(tx, roomID)
	})
}

// Выход создателя закрывает комнату ожидания. Активную партию здесь менять нельзя.
func (p *Policy) Leave(ctx context.Context, userID, roomID, target string) error {
	return p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		if _, err := membership(tx, userID, roomID); err != nil {
			return err
		}
		if target != userID && r.CreatorID != userID {
			return ErrDenied
		}
		if r.State != contracts.RoomStateWaiting {
			return ErrConflict
		}
		if _, err := membership(tx, target, roomID); err != nil {
			return err
		}
		if target == r.CreatorID {
			if target != userID {
				return ErrDenied
			}
			if err := tx.Model(&r).Update("state", contracts.RoomStateFinished).Error; err != nil {
				return err
			}
			return tx.Where(&Membership{RoomID: roomID}).Delete(&Membership{}).Error
		}
		if r.StorytellerID != nil && *r.StorytellerID == target {
			if err := tx.Model(&r).Update("storyteller_id", nil).Error; err != nil {
				return err
			}
		}
		if err := tx.Where(&Membership{RoomID: roomID, UserID: target}).Delete(&Membership{}).Error; err != nil {
			return err
		}
		return resetReady(tx, roomID)
	})
}

func (p *Policy) Ready(ctx context.Context, userID, roomID string, ready bool) error {
	return p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		m, err := membership(tx, userID, roomID)
		if err != nil {
			return err
		}
		if r.State != contracts.RoomStateWaiting || !m.Player || (ready && m.Seat == nil) {
			return ErrConflict
		}
		return tx.Model(&m).Update("ready", ready).Error
	})
}

func (p *Policy) Seat(ctx context.Context, userID, roomID, target string, seat int) error {
	return p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		if _, err := membership(tx, userID, roomID); err != nil {
			return err
		}
		if target != userID && r.CreatorID != userID {
			return ErrDenied
		}
		m, err := membership(tx, target, roomID)
		if err != nil {
			return err
		}
		if r.State != contracts.RoomStateWaiting || !m.Player || seat < 0 || seat >= r.Capacity {
			return ErrConflict
		}
		if m.Seat != nil && *m.Seat == seat {
			return nil
		}
		var count int64
		if err := tx.Model(&Membership{}).Where(map[string]any{"room_id": roomID, "seat": seat}).Count(&count).Error; err != nil {
			return err
		}
		if count > 0 {
			return ErrConflict
		}
		if err := tx.Model(&m).Update("seat", seat).Error; err != nil {
			return err
		}
		return resetReady(tx, roomID)
	})
}

func (p *Policy) Storyteller(ctx context.Context, userID, roomID, target string) error {
	return p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		if _, err := membership(tx, userID, roomID); err != nil {
			return err
		}
		if r.CreatorID != userID {
			return ErrDenied
		}
		if r.State != contracts.RoomStateWaiting || r.Mode != contracts.ModeHumanStoryteller {
			return ErrConflict
		}
		nextStoryteller, err := membership(tx, target, roomID)
		if err != nil {
			return err
		}
		if r.StorytellerID != nil && *r.StorytellerID == target {
			return nil
		}
		var count int64
		if err := tx.Model(&Membership{}).Where(map[string]any{"room_id": roomID, "player": true}).Count(&count).Error; err != nil {
			return err
		}
		// При замене Рассказчика число игроков не меняется; при первом назначении уменьшается.
		if r.StorytellerID != nil && count > int64(r.Capacity) {
			return ErrConflict
		}
		if err := tx.Model(&Membership{}).Where(&Membership{RoomID: roomID, UserID: target}).Updates(map[string]any{"player": false, "seat": nil}).Error; err != nil {
			return err
		}
		if r.StorytellerID != nil {
			if err := tx.Model(&Membership{}).Where(&Membership{RoomID: roomID, UserID: *r.StorytellerID}).
				Updates(map[string]any{"player": true, "seat": nextStoryteller.Seat}).Error; err != nil {
				return err
			}
		}
		if err := tx.Model(&r).Update("storyteller_id", target).Error; err != nil {
			return err
		}
		return resetReady(tx, roomID)
	})
}

func (p *Policy) ApplyTraveller(ctx context.Context, userID, roomID string, cancel bool) error {
	return p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		if r.PasswordHash != "" {
			return ErrDenied
		}
		if !cancel || (r.State != contracts.RoomStateRunning && r.State != contracts.RoomStatePaused) {
			return ErrConflict
		}
		if _, err := membership(tx, userID, roomID); err == nil {
			return ErrConflict
		} else if !errors.Is(err, ErrDenied) {
			return err
		}
		request := TravellerRequest{RoomID: roomID, UserID: userID}
		return tx.Where(&request).Delete(&TravellerRequest{}).Error
	})
}

func (p *Policy) MyTravellerRequests(ctx context.Context, userID string) (contracts.TravellerRequestList, error) {
	result := contracts.TravellerRequestList{RoomIds: []string{}}
	if userID == "" {
		return result, ErrDenied
	}
	err := p.db.WithContext(ctx).Model(&TravellerRequest{}).Where(&TravellerRequest{UserID: userID}).Order("room_id").Pluck("room_id", &result.RoomIds).Error
	return result, err
}

func conversationList(tx *gorm.DB, userID, roomID string) (contracts.ConversationList, error) {
	result := contracts.ConversationList{Conversations: []contracts.Conversation{}}
	var own []ConversationMember
	if err := tx.Preload("Conversation").Where(&ConversationMember{UserID: userID}).Order("conversation_id").Find(&own).Error; err != nil {
		return result, err
	}
	conversationIDs := make([]string, 0, len(own))
	for _, m := range own {
		if m.Conversation.RoomID != roomID {
			continue
		}
		var members []ConversationMember
		if err := tx.Preload("User").Where(&ConversationMember{ConversationID: m.ConversationID}).Order("user_id").Find(&members).Error; err != nil {
			return result, err
		}
		c := contracts.Conversation{Id: m.ConversationID, RoomID: roomID, Members: []contracts.User{}}
		for _, member := range members {
			c.Members = append(c.Members, contracts.User{Id: member.User.ID, Login: member.User.Login})
		}
		result.Conversations = append(result.Conversations, c)
		conversationIDs = append(conversationIDs, c.Id)
	}
	if len(conversationIDs) == 0 {
		return result, nil
	}
	// Метаданные нужны только для бесед участника. Снимок не содержит тексты и порядковые номера.
	var ordinals []uint64
	if err := tx.Model(&ChatMessage{}).Select("MAX(ordinal)").
		Where(map[string]any{"room_id": roomID, "conversation_id": conversationIDs}).
		Where(clause.Neq{Column: "sender_id", Value: userID}).
		Group("conversation_id").Scan(&ordinals).Error; err != nil {
		return result, err
	}
	if len(ordinals) == 0 {
		return result, nil
	}
	var latest []ChatMessage
	if err := tx.Select("id", "conversation_id").Where(map[string]any{"ordinal": ordinals}).Find(&latest).Error; err != nil {
		return result, err
	}
	incoming := make(map[string]*string, len(latest))
	for _, message := range latest {
		incoming[message.ConversationID] = &message.ID
	}
	for i := range result.Conversations {
		c := &result.Conversations[i]
		c.LatestIncomingMessageID = incoming[c.Id]
	}
	return result, nil
}

func (p *Policy) Conversations(ctx context.Context, userID, roomID string) (contracts.ConversationList, error) {
	var result contracts.ConversationList
	err := p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		if _, err := membership(tx, userID, roomID); err != nil {
			return err
		}
		var err error
		result, err = conversationList(tx, userID, roomID)
		return err
	})
	return result, err
}

func (p *Policy) CreateConversation(ctx context.Context, userID, roomID, target string) (contracts.Conversation, error) {
	var result contracts.Conversation
	err := p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		if target == userID {
			return ErrInvalid
		}
		if _, err := membership(tx, userID, roomID); err != nil {
			return err
		}
		if _, err := membership(tx, target, roomID); err != nil {
			return err
		}
		if err := privateWhisperAccess(tx, roomID, userID, target); err != nil {
			return err
		}
		list, err := conversationList(tx, userID, roomID)
		if err != nil {
			return err
		}
		for _, c := range list.Conversations {
			for _, u := range c.Members {
				if u.Id == target {
					result = c
					return nil
				}
			}
		}
		c := Conversation{ID: auth.RandomToken(), RoomID: roomID}
		if err := tx.Create(&c).Error; err != nil {
			return err
		}
		if err := tx.Create(&[]ConversationMember{{ConversationID: c.ID, UserID: userID}, {ConversationID: c.ID, UserID: target}}).Error; err != nil {
			return err
		}
		list, err = conversationList(tx, userID, roomID)
		if err != nil {
			return err
		}
		for _, item := range list.Conversations {
			if item.Id == c.ID {
				result = item
			}
		}
		return nil
	})
	return result, err
}

func (p *Policy) conversationRoom(ctx context.Context, userID, conversationID string) (string, error) {
	if err := p.Conversation(ctx, userID, conversationID); err != nil {
		return "", err
	}
	var c Conversation
	err := p.db.WithContext(ctx).Where(&Conversation{ID: conversationID}).Take(&c).Error
	return c.RoomID, err
}

// Членство беседы повторно проверяется под той же блокировкой, что исключение из комнаты.
func chatAccess(tx *gorm.DB, userID, roomID, conversationID string) error {
	if _, err := membership(tx, userID, roomID); err != nil {
		return err
	}
	if conversationID != "" {
		var member ConversationMember
		if err := tx.Where(&ConversationMember{ConversationID: conversationID, UserID: userID}).Take(&member).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrDenied
			}
			return err
		}
	}
	return nil
}

func messageDTO(m ChatMessage) contracts.Message {
	return contracts.Message{Id: m.ID, Sender: contracts.User{Id: m.Sender.ID, Login: m.Sender.Login}, Text: m.Text, SentAt: m.CreatedAt.UTC().Format(time.RFC3339Nano)}
}

func (p *Policy) Messages(ctx context.Context, userID, roomID, conversationID, cursor string, limits ...int) (contracts.MessageList, error) {
	result := contracts.MessageList{Messages: []contracts.Message{}}
	pageSize := 50
	if len(limits) > 0 {
		pageSize = limits[0]
	}
	if pageSize < 1 || pageSize > 100 {
		return result, ErrInvalid
	}
	if conversationID != "" {
		var err error
		roomID, err = p.conversationRoom(ctx, userID, conversationID)
		if err != nil {
			return result, err
		}
	}
	err := p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		if err := chatAccess(tx, userID, roomID, conversationID); err != nil {
			return err
		}
		query := tx.Where(map[string]any{"room_id": roomID, "conversation_id": conversationID})
		var before ChatMessage
		if cursor != "" {
			if err := query.Where(&ChatMessage{ID: cursor}).Take(&before).Error; err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					return ErrInvalid
				}
				return err
			}
			query = tx.Where(map[string]any{"room_id": roomID, "conversation_id": conversationID}).Where(clause.Lt{Column: "ordinal", Value: before.Ordinal})
		}
		var messages []ChatMessage
		if err := query.Preload("Sender").Order("ordinal DESC").Limit(pageSize + 1).Find(&messages).Error; err != nil {
			return err
		}
		if len(messages) > pageSize {
			messages = messages[:pageSize]
			result.NextCursor = &messages[pageSize-1].ID
		}
		for i := len(messages) - 1; i >= 0; i-- {
			result.Messages = append(result.Messages, messageDTO(messages[i]))
		}
		return nil
	})
	return result, err
}

func (p *Policy) Send(ctx context.Context, userID, roomID, conversationID, text, key string) (contracts.Message, error) {
	var result contracts.Message
	text = strings.TrimSpace(text)
	if text == "" || utf8.RuneCountInString(text) > 2000 {
		return result, ErrInvalid
	}
	if key == "" {
		key = auth.RandomToken()
	}
	if len(key) > 128 {
		return result, ErrInvalid
	}
	if conversationID != "" {
		var err error
		roomID, err = p.conversationRoom(ctx, userID, conversationID)
		if err != nil {
			return result, err
		}
	}
	err := p.withRoom(ctx, roomID, func(tx *gorm.DB, r Room) error {
		if err := chatAccess(tx, userID, roomID, conversationID); err != nil {
			return err
		}
		var old ChatMessage
		err := tx.Preload("Sender").Where(&ChatMessage{SenderID: userID, RequestID: key}).Take(&old).Error
		if err == nil {
			if old.RoomID != roomID || old.ConversationID != conversationID || old.Text != text {
				return ErrConflict
			}
			result = messageDTO(old)
			return nil
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		if conversationID != "" {
			var members []ConversationMember
			if err := tx.Where(&ConversationMember{ConversationID: conversationID}).Find(&members).Error; err != nil {
				return err
			}
			for _, recipient := range members {
				if recipient.UserID != userID {
					if err := privateWhisperAccess(tx, roomID, userID, recipient.UserID); err != nil {
						return err
					}
				}
			}
		}
		m := ChatMessage{ID: auth.RandomToken(), RoomID: roomID, ConversationID: conversationID, SenderID: userID, RequestID: key, Text: text}
		if err := tx.Create(&m).Error; err != nil {
			return err
		}
		if conversationID == "" && r.State == contracts.RoomStateRunning && r.Script == contracts.ScriptExperimental && r.Mode == contracts.ModeHumanStoryteller {
			if err := recordPublicRoleMessage(tx, roomID, &m); err != nil {
				return err
			}
		}
		if err := tx.Preload("Sender").Where(&ChatMessage{ID: m.ID}).Take(&m).Error; err != nil {
			return err
		}
		result = messageDTO(m)
		return nil
	})
	return result, err
}

func recordPublicRoleMessage(tx *gorm.DB, roomID string, message *ChatMessage) error {
	var record GameRecord
	if err := tx.Where(&GameRecord{RoomID: roomID}).Take(&record).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil
		}
		return err
	}
	if !record.State.RecordPublicRoleMessage(message.SenderID, message.Text) {
		return nil
	}
	return saveGameTransition(tx, &record, "public_role_message", message.SenderID, message.RequestID, map[string]string{"messageId": message.ID})
}

// Матрона ограничивает новые приватные разговоры соседними местами, но не
// стирает ранее полученные сообщения. Проверка выполняется под блокировкой
// комнаты вместе с отправкой и использует фактические способности движка.
// Источник: https://wiki.bloodontheclocktower.com/Matron (How to Run).
func privateWhisperAccess(tx *gorm.DB, roomID, first, second string) error {
	var record GameRecord
	if err := tx.Where(&GameRecord{RoomID: roomID}).Take(&record).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil
		}
		return err
	}
	if !game.PrivateChatAllowed(record.State, first, second) {
		return ErrConflict
	}
	return nil
}
