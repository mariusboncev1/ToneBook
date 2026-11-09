import test from "node:test";
import assert from "node:assert/strict";
import { validateAlbum, validateArtist, validateGear, validateSong } from "../server/validation.js";

const artistId = "00000000-0000-4000-8000-000000000001";

test("validates and normalizes song and tone details", () => {
  const result = validateSong({
    title: "  Little Wing  ",
    artist_id: artistId,
    artist: " Jimi Hendrix ",
    amp_brand: " Fender ",
    amp_model: " Deluxe Reverb ",
    voice: " LEAD ",
    efx: " REV ",
    notes: "  Neck pickup  ",
    tone_settings: { Gain: 4.5, Reverb: 3 },
  });

  assert.deepEqual(result, {
    value: {
      title: "Little Wing",
      artist_id: artistId,
      artist: "Jimi Hendrix",
      album_id: null,
      amp_brand: "Fender",
      amp_model: "Deluxe Reverb",
      gear_id: null,
      guitar_name: "",
      guitar_type: "",
      voice: "LEAD",
      efx: "REV",
      notes: "Neck pickup",
      tone_settings: { Gain: 4.5, Reverb: 3 },
    },
  });
});

test("accepts custom voice and effect names", () => {
  const result = validateSong({
    title: "Song",
    artist_id: artistId,
    voice: "Custom channel",
    efx: "Tape echo",
  });
  assert.deepEqual(result.value, {
    title: "Song",
    artist_id: artistId,
    artist: "",
    album_id: null,
    amp_brand: "",
    amp_model: "",
    gear_id: null,
    guitar_name: "",
    guitar_type: "",
    voice: "Custom channel",
    efx: "Tape echo",
    notes: "",
    tone_settings: {},
  });

});

test("validates album information and optional cover artwork", () => {
  assert.deepEqual(validateAlbum({
    title: "  Electric Ladyland ",
    artist_id: artistId,
    artist: " Jimi Hendrix ",
    cover_url: "https://example.com/cover.jpg",
    year: "1968",
    notes: " Vinyl edition ",
  }), {
    value: {
      title: "Electric Ladyland",
      artist_id: artistId,
      artist: "Jimi Hendrix",
      cover_url: "https://example.com/cover.jpg",
      year: 1968,
      notes: "Vinyl edition",
    },
  });
  assert.equal(validateAlbum({ title: "Album", artist_id: artistId, cover_url: "javascript:alert(1)" }).error,
    "Cover URL must be a valid HTTP or HTTPS URL.");
});

test("validates gear types and named amp control defaults", () => {
  assert.deepEqual(validateGear({
    name: "Studio amp",
    type: "amp",
    brand: " Fender ",
    model: " Deluxe ",
    settings: { Gain: 6, Reverb: 3.5 },
  }), {
    value: {
      name: "Studio amp",
      type: "amp",
      brand: "Fender",
      model: "Deluxe",
      notes: "",
      settings: { Gain: 6, Reverb: 3.5 },
    },
  });
  assert.match(validateGear({ name: "Unknown", type: "loudspeaker" }).error, /valid gear type/);
});

test("requires a selected artist row for songs and albums", () => {
  assert.equal(validateSong({ title: "Song" }).error, "Select an artist from your artist library.");
  assert.equal(validateAlbum({ title: "Album" }).error, "Select an artist from your artist library.");
  assert.match(validateSong({ title: "Song", artist_id: "not-an-id" }).error, /Artist selection is invalid/);
});

test("validates artist records", () => {
  assert.deepEqual(validateArtist({ name: "  Jimi Hendrix  ", notes: " Guitarist " }), {
    value: { name: "Jimi Hendrix", notes: "Guitarist" },
  });
  assert.equal(validateArtist({ name: " " }).error, "Artist name is required.");
});

test("rejects oversized voice and effect names", () => {
  assert.equal(
    validateSong({ title: "Song", voice: "v".repeat(41) }).error,
    "Voice must be 40 characters or fewer.",
  );
  assert.equal(
    validateSong({ title: "Song", efx: "e".repeat(41) }).error,
    "EFX mode must be 40 characters or fewer.",
  );
});

test("requires a song title", () => {
  assert.equal(validateSong({ title: "  " }).error, "Song name is required.");
});

test("rejects control values outside the app range", () => {
  assert.equal(
    validateSong({ title: "Song", tone_settings: { Gain: 11 } }).error,
    "The Gain value must be between 0 and 10.",
  );
});

test("rejects malformed control names", () => {
  assert.match(
    validateSong({ title: "Song", tone_settings: { "1 Gain": 5 } }).error,
    /Control names must start with a letter/,
  );
});
