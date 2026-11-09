const MAX_SETTINGS = 30;

function validateSettings(settings) {
  if (typeof settings !== "object" || Array.isArray(settings)) {
    return { error: "Tone settings must be a set of named controls." };
  }
  const entries = Object.entries(settings);
  if (entries.length > MAX_SETTINGS) {
    return { error: `Add no more than ${MAX_SETTINGS} tone controls.` };
  }
  const normalizedSettings = {};
  for (const [rawName, value] of entries) {
    const name = rawName.trim();
    if (!/^[a-zA-Z][a-zA-Z0-9 _-]{0,29}$/.test(name)) {
      return { error: "Control names must start with a letter and use up to 30 letters, numbers, spaces, hyphens, or underscores." };
    }
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 10) {
      return { error: `The ${name} value must be between 0 and 10.` };
    }
    normalizedSettings[name] = value;
  }
  return { value: normalizedSettings };
}

export function validateSong(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Provide song details to save." };
  }

  const title = cleanText(input.title, 120);
  if (!title) return { error: "Song name is required." };
  if (typeof input.title !== "string" || input.title.trim().length > 120) {
    return { error: "Song name must be 120 characters or fewer." };
  }
  if (input.artist != null && typeof input.artist !== "string") {
    return { error: "Artist must be text." };
  }
  if (input.amp_brand != null && typeof input.amp_brand !== "string") {
    return { error: "Amp brand must be text." };
  }
  if (input.amp_model != null && typeof input.amp_model !== "string") {
    return { error: "Amp model must be text." };
  }
  if (input.notes != null && typeof input.notes !== "string") {
    return { error: "Notes must be text." };
  }
  if (input.voice != null && typeof input.voice !== "string") {
    return { error: "Voice must be text." };
  }
  if (input.efx != null && typeof input.efx !== "string") {
    return { error: "EFX mode must be text." };
  }
  if (input.guitar_name != null && typeof input.guitar_name !== "string") {
    return { error: "Guitar name must be text." };
  }
  if (input.guitar_type != null && typeof input.guitar_type !== "string") {
    return { error: "Guitar type must be text." };
  }
  if (typeof input.artist === "string" && input.artist.trim().length > 120) {
    return { error: "Artist must be 120 characters or fewer." };
  }
  if (typeof input.amp_brand === "string" && input.amp_brand.trim().length > 80) {
    return { error: "Amp brand must be 80 characters or fewer." };
  }
  if (typeof input.amp_model === "string" && input.amp_model.trim().length > 120) {
    return { error: "Amp model must be 120 characters or fewer." };
  }
  if (typeof input.notes === "string" && input.notes.trim().length > 1000) {
    return { error: "Notes must be 1,000 characters or fewer." };
  }
  if (typeof input.voice === "string" && input.voice.trim().length > 40) {
    return { error: "Voice must be 40 characters or fewer." };
  }
  if (typeof input.efx === "string" && input.efx.trim().length > 40) {
    return { error: "EFX mode must be 40 characters or fewer." };
  }
  if (typeof input.guitar_name === "string" && input.guitar_name.trim().length > 120) {
    return { error: "Guitar name must be 120 characters or fewer." };
  }
  if (typeof input.guitar_type === "string" && input.guitar_type.trim().length > 80) {
    return { error: "Guitar type must be 80 characters or fewer." };
  }

  const toneSettings = validateSettings(input.tone_settings ?? {});
  if (toneSettings.error) return toneSettings;
  for (const [field, label] of [["artist_id", "Artist"], ["album_id", "Album"], ["gear_id", "Gear"]]) {
    if (input[field] != null && input[field] !== "" && !isUuid(input[field])) {
      return { error: `${label} selection is invalid.` };
    }
  }
  if (!input.artist_id) return { error: "Select an artist from your artist library." };

  return {
    value: {
      title,
      artist_id: input.artist_id,
      artist: cleanText(input.artist, 120),
      amp_brand: cleanText(input.amp_brand, 80),
      amp_model: cleanText(input.amp_model, 120),
      voice: cleanText(input.voice, 40),
      efx: cleanText(input.efx, 40),
      notes: cleanText(input.notes, 1000),
      album_id: input.album_id || null,
      gear_id: input.gear_id || null,
      guitar_name: cleanText(input.guitar_name, 120),
      guitar_type: cleanText(input.guitar_type, 80),
      tone_settings: toneSettings.value,
    },
  };
}

export function validateAlbum(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Provide album details to save." };
  }
  const title = cleanText(input.title, 120);
  if (!title) return { error: "Album name is required." };
  if (typeof input.title !== "string" || input.title.trim().length > 120) {
    return { error: "Album name must be 120 characters or fewer." };
  }
  if (input.artist != null && typeof input.artist !== "string") {
    return { error: "Artist must be text." };
  }
  if (input.artist_id != null && input.artist_id !== "" && !isUuid(input.artist_id)) {
    return { error: "Artist selection is invalid." };
  }
  if (!input.artist_id) return { error: "Select an artist from your artist library." };
  if (input.cover_url != null && typeof input.cover_url !== "string") {
    return { error: "Cover URL must be text." };
  }
  if (input.year != null && input.year !== "" && (!Number.isInteger(Number(input.year)) || Number(input.year) < 1000 || Number(input.year) > 9999)) {
    return { error: "Year must be a four-digit year." };
  }
  const coverUrl = cleanText(input.cover_url, 2048);
  if (coverUrl) {
    try {
      const parsed = new URL(coverUrl);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
    } catch {
      return { error: "Cover URL must be a valid HTTP or HTTPS URL." };
    }
  }
  if (typeof input.artist === "string" && input.artist.trim().length > 120) {
    return { error: "Artist must be 120 characters or fewer." };
  }
  return {
    value: {
      title,
      artist_id: input.artist_id,
      artist: cleanText(input.artist, 120),
      cover_url: coverUrl,
      year: input.year == null || input.year === "" ? null : Number(input.year),
      notes: cleanText(input.notes, 1000),
    },
  };
}

export function validateArtist(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Provide artist details to save." };
  }
  const name = cleanText(input.name, 120);
  if (!name) return { error: "Artist name is required." };
  if (typeof input.name !== "string" || input.name.trim().length > 120) {
    return { error: "Artist name must be 120 characters or fewer." };
  }
  if (input.notes != null && typeof input.notes !== "string") {
    return { error: "Notes must be text." };
  }
  if (typeof input.notes === "string" && input.notes.trim().length > 1000) {
    return { error: "Notes must be 1,000 characters or fewer." };
  }
  return { value: { name, notes: cleanText(input.notes, 1000) } };
}

export function validateGear(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Provide gear details to save." };
  }
  const name = cleanText(input.name, 120);
  if (!name) return { error: "Gear name is required." };
  if (typeof input.name !== "string" || input.name.trim().length > 120) {
    return { error: "Gear name must be 120 characters or fewer." };
  }
  const type = cleanText(input.type, 20);
  if (!["amp", "guitar", "pedal", "other"].includes(type)) {
    return { error: "Choose a valid gear type." };
  }
  for (const [field, label, max] of [["brand", "Brand", 80], ["model", "Model", 120], ["notes", "Notes", 1000]]) {
    if (input[field] != null && typeof input[field] !== "string") {
      return { error: `${label} must be text.` };
    }
    if (typeof input[field] === "string" && input[field].trim().length > max) {
      return { error: `${label} must be ${max.toLocaleString()} characters or fewer.` };
    }
  }
  const settings = validateSettings(input.settings ?? {});
  if (settings.error) return settings;
  return {
    value: {
      name,
      type,
      brand: cleanText(input.brand, 80),
      model: cleanText(input.model, 120),
      notes: cleanText(input.notes, 1000),
      settings: settings.value,
    },
  };
}

function cleanText(value, limit) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function isUuid(value) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
