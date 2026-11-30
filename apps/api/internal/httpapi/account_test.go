package httpapi

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"image"
	"image/png"
	"strings"
	"testing"

	"blood/apps/api/internal/contracts"
)

func TestProfilePersistenceAndIsolation(t *testing.T) {
	h, _ := setup(t)
	user, other := newBrowser(), newBrowser()
	user.signIn(t, h, "profile_user", true)
	otherSession := other.signIn(t, h, "profile_other", true)
	if w := newBrowser().request(h, "GET", "/api/v1/users/me/profile", ""); w.Code != 401 {
		t.Fatal("анонимный доступ", w.Code)
	}
	var photo bytes.Buffer
	if err := png.Encode(&photo, image.NewRGBA(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatal(err)
	}
	update := contracts.ProfileUpdate{DisplayName: "  Алексей  ", Description: "Ищу Демона", CharacterGender: "male"}
	encoded := base64.StdEncoding.EncodeToString(photo.Bytes())
	update.Avatar = &encoded
	data, _ := json.Marshal(update)
	w := user.request(h, "PUT", "/api/v1/users/me/profile", string(data))
	if w.Code != 200 || contracts.Validate("UserProfile", w.Body.Bytes()) != nil {
		t.Fatal(w.Code, w.Body.String())
	}
	var profile contracts.UserProfile
	if err := json.Unmarshal(w.Body.Bytes(), &profile); err != nil {
		t.Fatal(err)
	}
	if profile.DisplayName != "Алексей" || profile.AvatarUrl == nil {
		t.Fatal("профиль не сохранён", w.Body.String())
	}
	if w := user.request(h, "GET", "/api/v1/users/me/profile", ""); !strings.Contains(w.Body.String(), "Ищу Демона") {
		t.Fatal("профиль не пережил повторный запрос")
	}
	if w := other.request(h, "GET", "/api/v1/users/me/profile?userId="+profile.User.Id, ""); strings.Contains(w.Body.String(), "Ищу Демона") {
		t.Fatal("чужое описание раскрыто")
	}
	if w := user.request(h, "GET", *profile.AvatarUrl, ""); w.Code != 200 || w.Header().Get("Content-Type") != "image/png" {
		t.Fatal("своё фото недоступно", w.Code)
	}
	if w := other.request(h, "GET", *profile.AvatarUrl, ""); w.Code != 404 {
		t.Fatal("фото другого пользователя раскрыто", w.Code)
	}
	roomData := expectLobby(t, user, h, "POST", "/api/v1/rooms", `{"name":"Стол с аватарками","mode":"human_storyteller","script":"trouble_brewing","capacity":5,"password":"table-password"}`, 201, "RoomView")
	var room contracts.RoomView
	if err := json.Unmarshal(roomData, &room); err != nil {
		t.Fatal(err)
	}
	roomPath := "/api/v1/rooms/" + room.Room.Id
	avatarPath := roomPath + "/players/" + profile.User.Id + "/avatar"
	otherAvatarPath := roomPath + "/players/" + otherSession.User.Id + "/avatar"
	expectLobby(t, other, h, "GET", avatarPath, "", 403, "APIError")
	expectLobby(t, user, h, "GET", otherAvatarPath, "", 403, "APIError")
	expectLobby(t, other, h, "PUT", roomPath+"/members/me", `{"password":"table-password"}`, 200, "RoomView")
	roomData = expectLobby(t, other, h, "GET", roomPath, "", 200, "RoomView")
	room = contracts.RoomView{}
	if err := json.Unmarshal(roomData, &room); err != nil {
		t.Fatal(err)
	}
	_, version, _ := strings.Cut(*profile.AvatarUrl, "?v=")
	if room.AvatarVersions == nil || len(*room.AvatarVersions) != 1 || (*room.AvatarVersions)[profile.User.Id] != version {
		t.Fatal("Комната должна сообщать только о существующих аватарах", string(roomData))
	}
	if w := other.request(h, "GET", avatarPath, ""); w.Code != 200 || w.Header().Get("Content-Type") != "image/png" {
		t.Fatal("аватар участника недоступен за столом", w.Code)
	}
	expectLobby(t, user, h, "GET", otherAvatarPath, "", 404, "APIError")
	update.DisplayName = "   "
	data, _ = json.Marshal(update)
	if w := user.request(h, "PUT", "/api/v1/users/me/profile", string(data)); w.Code != 400 {
		t.Fatal("пустое имя принято", w.Code)
	}
	update.DisplayName = "Мария"
	update.Avatar = nil
	data, _ = json.Marshal(update)
	oldCSRF := user.csrf
	user.csrf = ""
	if w := user.request(h, "PUT", "/api/v1/users/me/profile", string(data)); w.Code != 403 {
		t.Fatal("нет CSRF-защиты", w.Code)
	}
	user.csrf = oldCSRF
	w = user.request(h, "PUT", "/api/v1/users/me/profile", string(data))
	if w.Code != 200 || !strings.Contains(w.Body.String(), "avatarUrl") {
		t.Fatal("обновление имени удалило фото", w.Code, w.Body.String())
	}
	empty := ""
	update.Avatar = &empty
	data, _ = json.Marshal(update)
	w = user.request(h, "PUT", "/api/v1/users/me/profile", string(data))
	if w.Code != 200 || strings.Contains(w.Body.String(), "avatarUrl") {
		t.Fatal("фото не удалено", w.Code, w.Body.String())
	}
	if w := user.request(h, "GET", "/api/v1/users/me/avatar", ""); w.Code != 404 {
		t.Fatal("удалённое фото доступно", w.Code)
	}
	roomData = expectLobby(t, other, h, "GET", roomPath, "", 200, "RoomView")
	if strings.Contains(string(roomData), "avatarVersions") {
		t.Fatal("Комната сообщает об удалённом аватаре", string(roomData))
	}
}
