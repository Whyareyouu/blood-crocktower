package auth

import (
	"bytes"
	"encoding/base64"
	"image"
	"image/png"
	"testing"
)

func TestNormalizeAvatar(t *testing.T) {
	var source bytes.Buffer
	if err := png.Encode(&source, image.NewRGBA(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatal(err)
	}
	withSuffix := append(append([]byte{}, source.Bytes()...), []byte("<script>не сохранять</script>")...)
	normalized, err := normalizeAvatar(base64.StdEncoding.EncodeToString(withSuffix))
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(normalized, []byte("script")) {
		t.Fatal("сохранены произвольные байты")
	}
	if _, err := png.Decode(bytes.NewReader(normalized)); err != nil {
		t.Fatal(err)
	}
	var oversized bytes.Buffer
	if err := png.Encode(&oversized, image.NewRGBA(image.Rect(0, 0, 1025, 1))); err != nil {
		t.Fatal(err)
	}
	for _, value := range []string{"", "не base64", base64.StdEncoding.EncodeToString([]byte("<svg/>")), base64.StdEncoding.EncodeToString(oversized.Bytes()), base64.StdEncoding.EncodeToString(source.Bytes()[:20])} {
		if _, err := normalizeAvatar(value); err == nil {
			t.Fatal("принята некорректная фотография")
		}
	}
}
