<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from "vue";

const props = defineProps({ supabase: { type: Object, default: null } });

const session = ref(null);
const songs = ref([]);
const albums = ref([]);
const gear = ref([]);
const artists = ref([]);
const section = ref("songs");
const selectedId = ref(null);
const selectedAlbumId = ref(null);
const selectedGearId = ref(null);
const selectedArtistId = ref(null);
const artistReturnSection = ref(null);
const isEditing = ref(true);
const search = ref("");
const artistSearch = ref("");
const artistDropdownOpen = ref(false);
const customGearControl = ref("");
const coverInput = ref(null);
const isUploadingCover = ref(false);
const isLoading = ref(false);
const isSaving = ref(false);
const error = ref("");
const notice = ref("");
const authMode = ref("signin");
const authEmail = ref("");
const authPassword = ref("");
const authBusy = ref(false);
const authMessage = ref("");
const authError = ref("");
let authSubscription;

const emptySong = () => ({
  title: "",
  artist: "",
  artist_id: "",
  album_id: "",
  amp_brand: "",
  amp_model: "",
  gear_id: "",
  guitar_name: "",
  guitar_type: "",
  voice: "",
  efx: "",
  notes: "",
  tone_settings: {
    Gain: 5,
    Volume: 5,
    Treble: 5,
    Middle: 5,
    Bass: 5,
    Param: 5,
    Master: 5,
  },
});
const emptyAlbum = () => ({ title: "", artist: "", artist_id: "", cover_url: "", year: "", notes: "" });
const emptyGear = () => ({
  name: "",
  type: "amp",
  brand: "",
  model: "",
  notes: "",
  settings: {},
});
const emptyArtist = () => ({ name: "", notes: "" });
const draft = reactive(emptySong());
const albumDraft = reactive(emptyAlbum());
const gearDraft = reactive(emptyGear());
const artistDraft = reactive(emptyArtist());
const standardAmpControls = ["Gain", "Volume", "Treble", "Middle", "Bass", "Presence", "Master", "Reverb", "Param"];
const toneSettingOrder = ["Gain", "Volume", "Treble", "Middle", "Bass", "Param", "Master"];
const orderedToneSettings = computed(() => {
  const order = new Map(toneSettingOrder.map((name, index) => [name, index]));
  return Object.entries(draft.tone_settings).sort(
    ([nameA], [nameB]) => (order.get(nameA) ?? toneSettingOrder.length) - (order.get(nameB) ?? toneSettingOrder.length),
  );
});

const filteredSongs = computed(() => {
  const query = search.value.trim().toLowerCase();
  if (!query) return songs.value;
  return songs.value.filter((song) =>
    [song.title, song.artist, song.amp_brand, song.amp_model]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(query)),
  );
});

const filteredAlbums = computed(() => {
  const query = search.value.trim().toLowerCase();
  if (!query) return albums.value;
  return albums.value.filter((album) =>
    [album.title, album.artist, album.year?.toString()].filter(Boolean)
      .some((value) => value.toLowerCase().includes(query)),
  );
});

const filteredGear = computed(() => {
  const query = search.value.trim().toLowerCase();
  if (!query) return gear.value;
  return gear.value.filter((item) =>
    [item.name, item.type, item.brand, item.model].filter(Boolean)
      .some((value) => value.toLowerCase().includes(query)),
  );
});

const filteredArtists = computed(() => {
  const query = search.value.trim().toLowerCase();
  if (!query) return artists.value;
  return artists.value.filter((artist) => artist.name.toLowerCase().includes(query));
});

const artistOptions = computed(() => {
  const query = artistSearch.value.trim().toLowerCase();
  return artists.value.filter((artist) => !query || artist.name.toLowerCase().includes(query));
});

const selectedSong = computed(() =>
  songs.value.find((song) => song.id === selectedId.value) ?? null,
);

const selectedAmp = computed(() => gear.value.find((item) => item.id === draft.gear_id && item.type === "amp") ?? null);

function setDraft(song) {
  const toneSettings = { ...(song?.tone_settings ?? {}) };
  if (Object.hasOwn(toneSettings, "Mid") && !Object.hasOwn(toneSettings, "Middle")) {
    toneSettings.Middle = toneSettings.Mid;
    delete toneSettings.Mid;
  }
  const next = song ? {
    title: song.title ?? "",
    artist: song.artist ?? "",
    artist_id: song.artist_id ?? "",
    album_id: song.album_id ?? "",
    amp_brand: song.amp_brand ?? "",
    amp_model: song.amp_model ?? "",
    gear_id: song.gear_id ?? "",
    guitar_name: song.guitar_name ?? "",
    guitar_type: song.guitar_type ?? "",
    voice: song.voice ?? "",
    efx: song.efx ?? "",
    notes: song.notes ?? "",
    tone_settings: toneSettings,
  } : emptySong();
  Object.assign(draft, next);
  artistSearch.value = song?.artist ?? "";
  artistDropdownOpen.value = false;
}

function resetMessages() {
  error.value = "";
  notice.value = "";
}

async function apiRequest(path, options = {}) {
  const token = session.value?.access_token;
  if (!token) throw new Error("Your session has expired. Please sign in again.");
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });
  const body = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(body?.error || "The request could not be completed.");
  return body;
}

async function loadSongs() {
  if (!session.value) return;
  isLoading.value = true;
  error.value = "";
  try {
    const [nextSongs, nextAlbums, nextGear, nextArtists] = await Promise.all([
      apiRequest("/api/songs"),
      apiRequest("/api/albums"),
      apiRequest("/api/gear"),
      apiRequest("/api/artists"),
    ]);
    artists.value = nextArtists;
    songs.value = nextSongs;
    albums.value = nextAlbums;
    gear.value = nextGear;
    if (selectedId.value && !songs.value.some((song) => song.id === selectedId.value)) {
      selectedId.value = null;
      setDraft(null);
    } else if (selectedId.value) {
      setDraft(selectedSong.value);
    }
  } catch (cause) {
    error.value = cause.message;
  } finally {
    isLoading.value = false;
  }
}

function startNewSong() {
  section.value = "songs";
  selectedId.value = null;
  selectedAlbumId.value = null;
  selectedGearId.value = null;
  setDraft(null);
  artistSearch.value = "";
  resetMessages();
}

function editSong(song) {
  section.value = "songs";
  selectedId.value = song.id;
  isEditing.value = false;
  setDraft(song);
  resetMessages();
}

function startNewAlbum() {
  section.value = "albums";
  selectedAlbumId.value = null;
  artistSearch.value = "";
  artistDropdownOpen.value = false;
  Object.assign(albumDraft, emptyAlbum());
  resetMessages();
}

function startNewArtist(returnSection = null) {
  section.value = "artists";
  selectedArtistId.value = null;
  artistReturnSection.value = returnSection;
  isEditing.value = true;
  artistSearch.value = "";
  artistDropdownOpen.value = false;
  Object.assign(artistDraft, emptyArtist());
  resetMessages();
}

function editArtist(artist) {
  section.value = "artists";
  selectedArtistId.value = artist.id;
  Object.assign(artistDraft, { name: artist.name ?? "", notes: artist.notes ?? "" });
  resetMessages();
}

function editAlbum(album) {
  section.value = "albums";
  selectedAlbumId.value = album.id;
  Object.assign(albumDraft, {
    title: album.title ?? "",
    artist: album.artist ?? "",
    artist_id: album.artist_id ?? "",
    cover_url: album.cover_url ?? "",
    year: album.year ?? "",
    notes: album.notes ?? "",
  });
  artistSearch.value = album.artist ?? "";
  resetMessages();
}

function startNewGear() {
  section.value = "gear";
  selectedGearId.value = null;
  customGearControl.value = "";
  Object.assign(gearDraft, emptyGear());
  resetMessages();
}

function editGear(item) {
  section.value = "gear";
  selectedGearId.value = item.id;
  Object.assign(gearDraft, {
    ...item,
    settings: { ...(item.settings ?? {}) },
  });
  resetMessages();
}

function selectAmp(event) {
  const item = gear.value.find((candidate) => candidate.id === event.target.value && candidate.type === "amp");
  draft.gear_id = item?.id ?? "";
  if (item) {
    draft.amp_brand = item.brand;
    draft.amp_model = item.model || item.name;
    draft.tone_settings = Object.fromEntries(Object.keys(item.settings ?? {}).map((name) => [name, 5]));
  }
}

function selectArtist(artist) {
  draft.artist_id = artist.id;
  draft.artist = artist.name;
  artistSearch.value = artist.name;
  artistDropdownOpen.value = false;
}

function selectAlbumArtist(artist) {
  albumDraft.artist_id = artist.id;
  albumDraft.artist = artist.name;
  artistSearch.value = artist.name;
  artistDropdownOpen.value = false;
}

function clearArtistSelection() {
  draft.artist_id = "";
  draft.artist = "";
}

function clearAlbumArtistSelection() {
  albumDraft.artist_id = "";
  albumDraft.artist = "";
}

async function uploadAlbumCover(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  resetMessages();
  if (!["image/jpeg", "image/png"].includes(file.type)) {
    error.value = "Choose a JPG or PNG image.";
    event.target.value = "";
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    error.value = "Album artwork must be 5 MB or smaller.";
    event.target.value = "";
    return;
  }
  isUploadingCover.value = true;
  try {
    const extension = file.type === "image/png" ? "png" : "jpg";
    const path = `${session.value.user.id}/${crypto.randomUUID()}.${extension}`;
    const { data, error: uploadError } = await props.supabase.storage
      .from("album-covers")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) throw uploadError;
    albumDraft.cover_url = props.supabase.storage.from("album-covers").getPublicUrl(data.path).data.publicUrl;
  } catch (cause) {
    error.value = cause.message || "Album artwork could not be uploaded.";
  } finally {
    isUploadingCover.value = false;
    event.target.value = "";
  }
}

async function saveSong() {
  resetMessages();
  isSaving.value = true;
  try {
    const payload = {
      title: draft.title.trim(),
      artist: draft.artist.trim(),
      artist_id: draft.artist_id,
      album_id: draft.album_id || null,
      amp_brand: draft.amp_brand.trim(),
      amp_model: draft.amp_model.trim(),
      gear_id: draft.gear_id || null,
      guitar_name: draft.guitar_name.trim(),
      guitar_type: draft.guitar_type.trim(),
      voice: draft.voice.trim(),
      efx: draft.efx.trim(),
      notes: draft.notes.trim(),
      tone_settings: Object.fromEntries(
        Object.entries(draft.tone_settings).map(([name, value]) => [name.trim(), value]),
      ),
    };
    const saved = await apiRequest(
      selectedId.value ? `/api/songs/${selectedId.value}` : "/api/songs",
      {
        method: selectedId.value ? "PUT" : "POST",
        body: JSON.stringify(payload),
      },
    );
    const index = songs.value.findIndex((song) => song.id === saved.id);
    if (index < 0) songs.value.unshift(saved);
    else songs.value.splice(index, 1, saved);
    selectedId.value = saved.id;
    setDraft(saved);
    isEditing.value = false;
    notice.value = "Tone saved to your library.";
  } catch (cause) {
    error.value = cause.message;
  } finally {
    isSaving.value = false;
  }
}

async function saveAlbum() {
  resetMessages();
  isSaving.value = true;
  try {
    const payload = {
      title: albumDraft.title.trim(),
      artist: albumDraft.artist.trim(),
      artist_id: albumDraft.artist_id,
      cover_url: albumDraft.cover_url.trim(),
      year: albumDraft.year === "" ? null : Number(albumDraft.year),
      notes: albumDraft.notes.trim(),
    };
    const saved = await apiRequest(
      selectedAlbumId.value ? `/api/albums/${selectedAlbumId.value}` : "/api/albums",
      { method: selectedAlbumId.value ? "PUT" : "POST", body: JSON.stringify(payload) },
    );
    const index = albums.value.findIndex((album) => album.id === saved.id);
    if (index < 0) albums.value.push(saved);
    else albums.value.splice(index, 1, saved);
    selectedAlbumId.value = saved.id;
    editAlbum(saved);
    notice.value = "Album saved to your library.";
  } catch (cause) {
    error.value = cause.message;
  } finally {
    isSaving.value = false;
  }
}

async function saveArtist() {
  resetMessages();
  isSaving.value = true;
  try {
    const payload = { name: artistDraft.name.trim(), notes: artistDraft.notes.trim() };
    const saved = await apiRequest(
      selectedArtistId.value ? `/api/artists/${selectedArtistId.value}` : "/api/artists",
      { method: selectedArtistId.value ? "PUT" : "POST", body: JSON.stringify(payload) },
    );
    const index = artists.value.findIndex((artist) => artist.id === saved.id);
    if (index < 0) artists.value.push(saved);
    else artists.value.splice(index, 1, saved);
    selectedArtistId.value = saved.id;
    songs.value = songs.value.map((song) => song.artist_id === saved.id ? { ...song, artist: saved.name } : song);
    albums.value = albums.value.map((album) => album.artist_id === saved.id ? { ...album, artist: saved.name } : album);
    if (artistReturnSection.value === "songs") {
      artistReturnSection.value = null;
      section.value = "songs";
      selectArtist(saved);
      notice.value = "Artist saved and selected.";
      return;
    }
    if (artistReturnSection.value === "albums") {
      artistReturnSection.value = null;
      section.value = "albums";
      selectAlbumArtist(saved);
      notice.value = "Artist saved and selected.";
      return;
    }
    artistReturnSection.value = null;
    editArtist(saved);
    notice.value = "Artist saved to your library.";
  } catch (cause) {
    error.value = cause.message;
  } finally {
    isSaving.value = false;
  }
}

async function saveGear() {
  resetMessages();
  isSaving.value = true;
  try {
    const payload = {
      ...gearDraft,
      name: gearDraft.name.trim(),
      brand: gearDraft.brand.trim(),
      model: gearDraft.model.trim(),
      notes: gearDraft.notes.trim(),
      settings: Object.fromEntries(
        Object.entries(gearDraft.settings).map(([name, value]) => [name.trim(), value]),
      ),
    };
    const saved = await apiRequest(
      selectedGearId.value ? `/api/gear/${selectedGearId.value}` : "/api/gear",
      { method: selectedGearId.value ? "PUT" : "POST", body: JSON.stringify(payload) },
    );
    const index = gear.value.findIndex((item) => item.id === saved.id);
    if (index < 0) gear.value.push(saved);
    else gear.value.splice(index, 1, saved);
    selectedGearId.value = saved.id;
    editGear(saved);
    notice.value = "Gear saved to your library.";
  } catch (cause) {
    error.value = cause.message;
  } finally {
    isSaving.value = false;
  }
}

async function deleteSong() {
  if (!selectedId.value || !window.confirm(`Delete "${draft.title}" from your library?`)) return;
  resetMessages();
  try {
    await apiRequest(`/api/songs/${selectedId.value}`, { method: "DELETE" });
    songs.value = songs.value.filter((song) => song.id !== selectedId.value);
    startNewSong();
    notice.value = "Tone deleted.";
  } catch (cause) {
    error.value = cause.message;
  }
}

async function deleteAlbum() {
  if (!selectedAlbumId.value || !window.confirm(`Delete "${albumDraft.title}" from your library?`)) return;
  resetMessages();
  try {
    await apiRequest(`/api/albums/${selectedAlbumId.value}`, { method: "DELETE" });
    albums.value = albums.value.filter((album) => album.id !== selectedAlbumId.value);
    songs.value = songs.value.map((song) => song.album_id === selectedAlbumId.value ? { ...song, album_id: null } : song);
    startNewAlbum();
    notice.value = "Album deleted. Its tones are still in your library.";
  } catch (cause) {
    error.value = cause.message;
  }
}

async function deleteArtist() {
  if (!selectedArtistId.value || !window.confirm(`Delete "${artistDraft.name}" from your library?`)) return;
  resetMessages();
  try {
    await apiRequest(`/api/artists/${selectedArtistId.value}`, { method: "DELETE" });
    artists.value = artists.value.filter((artist) => artist.id !== selectedArtistId.value);
    songs.value = songs.value.map((song) => song.artist_id === selectedArtistId.value
      ? { ...song, artist_id: null } : song);
    albums.value = albums.value.map((album) => album.artist_id === selectedArtistId.value
      ? { ...album, artist_id: null } : album);
    startNewArtist();
    notice.value = "Artist deleted. Existing tones and albums were kept.";
  } catch (cause) {
    error.value = cause.message;
  }
}

async function deleteGear() {
  if (!selectedGearId.value || !window.confirm(`Delete "${gearDraft.name}" from your library?`)) return;
  resetMessages();
  try {
    await apiRequest(`/api/gear/${selectedGearId.value}`, { method: "DELETE" });
    gear.value = gear.value.filter((item) => item.id !== selectedGearId.value);
    songs.value = songs.value.map((song) => song.gear_id === selectedGearId.value ? { ...song, gear_id: null } : song);
    startNewGear();
    notice.value = "Gear deleted. Saved tones are still in your library.";
  } catch (cause) {
    error.value = cause.message;
  }
}

function addSetting(target = draft.tone_settings) {
  let name = "New control";
  let suffix = 2;
  while (Object.hasOwn(target, name)) {
    name = `New control ${suffix}`;
    suffix += 1;
  }
  target[name] = 5;
}

function renameSetting(target, oldName, event) {
  const nextName = event.target.value.trim();
  if (!nextName || nextName === oldName || Object.hasOwn(target, nextName)) {
    event.target.value = oldName;
    return;
  }
  const entries = Object.entries(target).map(([name, value]) =>
    [name === oldName ? nextName : name, value],
  );
  const updated = Object.fromEntries(entries);
  if (target === draft.tone_settings) draft.tone_settings = updated;
  else gearDraft.settings = updated;
}

function removeSetting(target, name) {
  const settings = { ...target };
  delete settings[name];
  if (target === draft.tone_settings) draft.tone_settings = settings;
  else gearDraft.settings = settings;
}

function toggleGearControl(name, event) {
  const settings = { ...gearDraft.settings };
  if (event.target.checked) settings[name] = 5;
  else delete settings[name];
  gearDraft.settings = settings;
}

function addGearControl() {
  const name = customGearControl.value.trim();
  if (!name || Object.hasOwn(gearDraft.settings, name)) return;
  if (!/^[a-zA-Z][a-zA-Z0-9 _-]{0,29}$/.test(name)) {
    error.value = "Control names must start with a letter and use up to 30 letters, numbers, spaces, hyphens, or underscores.";
    return;
  }
  gearDraft.settings[name] = 5;
  customGearControl.value = "";
}

async function submitAuth() {
  if (!props.supabase) return;
  authBusy.value = true;
  authError.value = "";
  authMessage.value = "";
  try {
    if (authMode.value === "signup") {
      const { data, error: cause } = await props.supabase.auth.signUp({
        email: authEmail.value.trim(),
        password: authPassword.value,
      });
      if (cause) throw cause;
      if (data.session) session.value = data.session;
      else authMessage.value = "Check your email to confirm your account, then sign in.";
    } else {
      const { data, error: cause } = await props.supabase.auth.signInWithPassword({
        email: authEmail.value.trim(),
        password: authPassword.value,
      });
      if (cause) throw cause;
      session.value = data.session;
    }
  } catch (cause) {
    authError.value = cause.message;
  } finally {
    authBusy.value = false;
  }
}

async function signOut() {
  const { error: cause } = await props.supabase.auth.signOut();
  if (cause) {
    error.value = cause.message;
    return;
  }
  session.value = null;
  songs.value = [];
  albums.value = [];
  gear.value = [];
  startNewSong();
}

onMounted(async () => {
  if (!props.supabase) return;
  const { data } = await props.supabase.auth.getSession();
  session.value = data.session;
  const { data: subscription } = props.supabase.auth.onAuthStateChange((_event, nextSession) => {
    session.value = nextSession;
  });
  authSubscription = subscription;
});

onUnmounted(() => authSubscription?.unsubscribe());

import { watch } from "vue";
watch(session, (current) => {
  if (current) void loadSongs();
});
</script>

<template>
  <main v-if="!props.supabase" class="setup-screen">
    <div class="setup-card">
      <div class="brand-mark">T<span>°</span></div>
      <p class="eyebrow">YOUR PERSONAL TONE ARCHIVE</p>
      <h1>One less thing<br />to forget at rehearsal.</h1>
      <p class="muted">Add your Supabase project URL and publishable key to <code>.env</code> to get started.</p>
    </div>
  </main>

  <main v-else-if="!session" class="auth-screen">
    <section class="auth-card">
      <a class="brand" href="/" aria-label="Tonebook home"><span class="brand-mark">T<span>°</span></span> tonebook</a>
      <p class="eyebrow">YOUR PERSONAL TONE ARCHIVE</p>
      <h1>{{ authMode === "signin" ? "Welcome back." : "Start your library." }}</h1>
      <p class="muted">Keep your favorite guitar sounds ready for the next time you plug in.</p>
      <form class="auth-form" @submit.prevent="submitAuth">
        <label>Email address<input v-model="authEmail" type="email" autocomplete="email" required /></label>
        <label>Password<input v-model="authPassword" type="password" :autocomplete="authMode === 'signin' ? 'current-password' : 'new-password'" minlength="6" required /></label>
        <p v-if="authError" class="form-message error-message" role="alert">{{ authError }}</p>
        <p v-if="authMessage" class="form-message success-message" role="status">{{ authMessage }}</p>
        <button class="button button-primary auth-submit" type="submit" :disabled="authBusy">
          {{ authBusy ? "Please wait…" : authMode === "signin" ? "Sign in" : "Create account" }}
        </button>
      </form>
      <p class="auth-switch">
        {{ authMode === "signin" ? "New to Tonebook?" : "Already have an account?" }}
        <button type="button" @click="authMode = authMode === 'signin' ? 'signup' : 'signin'; authError = ''; authMessage = ''">
          {{ authMode === "signin" ? "Create an account" : "Sign in" }}
        </button>
      </p>
      <p class="auth-footnote">Your saved tones are private to your account.</p>
    </section>
  </main>

  <div v-else class="app-shell">
    <aside class="sidebar">
      <a class="brand" href="/" aria-label="Tonebook home"><span class="brand-mark">T<span>°</span></span> tonebook</a>
      <div class="sidebar-label">LIBRARY</div>
      <button class="sidebar-link" :class="{ active: section === 'songs' }" type="button" @click="section = 'songs'; resetMessages()">
        <span class="nav-icon">♫</span> Song tones <span class="count">{{ songs.length }}</span>
      </button>
      <button class="sidebar-link" :class="{ active: section === 'albums' }" type="button" @click="section = 'albums'; resetMessages()">
        <span class="nav-icon">▣</span> Albums <span class="count">{{ albums.length }}</span>
      </button>
      <button class="sidebar-link" :class="{ active: section === 'gear' }" type="button" @click="section = 'gear'; resetMessages()">
        <span class="nav-icon">⌁</span> Gear <span class="count">{{ gear.length }}</span>
      </button>
      <button class="sidebar-link" :class="{ active: section === 'artists' }" type="button" @click="artistReturnSection = null; section = 'artists'; resetMessages()">
        <span class="nav-icon">♙</span> Artists <span class="count">{{ artists.length }}</span>
      </button>
      <div class="sidebar-bottom">
        <div class="sidebar-tip">
          <span class="tip-icon">✳</span>
          <p><strong>Good tones are worth keeping.</strong><br />Save the settings, skip the guessing next time.</p>
        </div>
        <div class="profile">
          <span class="avatar">{{ session.user.email?.slice(0, 1).toUpperCase() }}</span>
          <span class="profile-email">{{ session.user.email }}</span>
          <button class="icon-button signout" type="button" aria-label="Sign out" title="Sign out" @click="signOut">↗</button>
        </div>
      </div>
    </aside>

    <section class="main-area">
      <header class="topbar">
        <div class="breadcrumb">Your library <span>/</span> <strong>{{ section === "songs" ? "Song tones" : section === "albums" ? "Albums" : section === "artists" ? "Artists" : "Gear" }}</strong></div>
        <button class="button button-primary top-add" type="button" @click="section === 'songs' ? startNewSong() : section === 'albums' ? startNewAlbum() : section === 'artists' ? startNewArtist() : startNewGear()">
          ＋ <span>{{ section === "songs" ? "New tone" : section === "albums" ? "New album" : section === "artists" ? "New artist" : "Add gear" }}</span>
        </button>
      </header>
      <div class="workspace">
        <section class="library-pane">
          <div class="page-heading">
            <p class="eyebrow">{{ section === "songs" ? "THE SOUND OF YOUR SONGS" : section === "albums" ? "YOUR RECORD COLLECTION" : section === "artists" ? "YOUR ARTIST DIRECTORY" : "YOUR PERSONAL RIG" }}</p>
            <h1>{{ section === "songs" ? "Your tones" : section === "albums" ? "Your albums" : section === "artists" ? "Your artists" : "Your gear" }}<span class="heading-dot">.</span></h1>
            <p class="muted">{{ section === "songs" ? "A little memory for the sounds you love." : section === "albums" ? "Keep records and their guitar tones together." : section === "artists" ? "Keep names consistent across tones and albums." : "Save the instruments and amps behind your sound." }}</p>
          </div>
          <label class="search-box">
            <span aria-hidden="true">⌕</span>
            <input v-model="search" type="search" :placeholder="section === 'songs' ? 'Find a song or artist…' : section === 'albums' ? 'Find an album or artist…' : section === 'artists' ? 'Find an artist…' : 'Find gear…'" :aria-label="`Search ${section}`" />
          </label>
          <template v-if="section === 'songs'">
            <div class="list-heading"><span>YOUR SONGS</span><span>{{ filteredSongs.length }} {{ filteredSongs.length === 1 ? "TONE" : "TONES" }}</span></div>
            <div v-if="isLoading" class="list-state">Loading your library…</div>
            <div v-else-if="filteredSongs.length" class="song-list">
            <button
              v-for="song in filteredSongs"
              :key="song.id"
              class="song-row"
              :class="{ selected: selectedId === song.id }"
              type="button"
              @click="editSong(song)"
            >
              <span class="song-art">
                <img v-if="albums.find((album) => album.id === song.album_id)?.cover_url" :src="albums.find((album) => album.id === song.album_id).cover_url" alt="" />
                <span v-else>♫</span>
              </span>
              <span class="song-copy"><strong>{{ song.title }}</strong><small>{{ song.artist || "Artist not set" }}</small></span>
              <span class="song-arrow">›</span>
            </button>
          </div>
          <div v-else class="empty-list">
            <span class="empty-note">♫</span>
            <strong>{{ search ? "No matches just yet." : "Your first tone starts here." }}</strong>
            <span>{{ search ? "Try another song or artist." : "Save the amp settings that make a song feel like itself." }}</span>
            <button v-if="!search" class="text-button" type="button" @click="startNewSong">Add your first tone <span>→</span></button>
          </div>
          </template>
          <template v-else-if="section === 'albums'">
            <div class="list-heading"><span>YOUR ALBUMS</span><span>{{ filteredAlbums.length }} {{ filteredAlbums.length === 1 ? "ALBUM" : "ALBUMS" }}</span></div>
            <div v-if="isLoading" class="list-state">Loading your library…</div>
            <div v-else-if="filteredAlbums.length" class="song-list">
              <button v-for="album in filteredAlbums" :key="album.id" class="song-row" :class="{ selected: selectedAlbumId === album.id }" type="button" @click="editAlbum(album)">
                <span class="song-art album-art">
                  <img v-if="album.cover_url" :src="album.cover_url" alt="" />
                  <span v-else>▣</span>
                </span>
                <span class="song-copy"><strong>{{ album.title }}</strong><small>{{ album.artist || "Artist not set" }}{{ album.year ? ` · ${album.year}` : "" }}</small></span>
                <span class="song-arrow">›</span>
              </button>
            </div>
            <div v-else class="empty-list">
              <span class="empty-note">▣</span>
              <strong>{{ search ? "No matching albums." : "Your collection starts here." }}</strong>
              <span>Add album details and artwork, then link tones to the record.</span>
              <button v-if="!search" class="text-button" type="button" @click="startNewAlbum">Add your first album <span>→</span></button>
            </div>
          </template>
          <template v-else-if="section === 'artists'">
            <div class="list-heading"><span>YOUR ARTISTS</span><span>{{ filteredArtists.length }} {{ filteredArtists.length === 1 ? "ARTIST" : "ARTISTS" }}</span></div>
            <div v-if="isLoading" class="list-state">Loading your library…</div>
            <div v-else-if="filteredArtists.length" class="song-list">
              <button v-for="artist in filteredArtists" :key="artist.id" class="song-row" :class="{ selected: selectedArtistId === artist.id }" type="button" @click="editArtist(artist)">
                <span class="song-art artist-art">{{ artist.name.slice(0, 1).toUpperCase() }}</span>
                <span class="song-copy"><strong>{{ artist.name }}</strong><small>{{ artist.notes || "Artist" }}</small></span>
                <span class="song-arrow">›</span>
              </button>
            </div>
            <div v-else class="empty-list">
              <span class="empty-note">♙</span>
              <strong>{{ search ? "No matching artists." : "Add your first artist." }}</strong>
              <span>Artists can then be selected from the searchable tone and album fields.</span>
              <button v-if="!search" class="text-button" type="button" @click="startNewArtist">Add an artist <span>→</span></button>
            </div>
          </template>
          <template v-else>
            <div class="list-heading"><span>YOUR RIG</span><span>{{ filteredGear.length }} {{ filteredGear.length === 1 ? "ITEM" : "ITEMS" }}</span></div>
            <div v-if="isLoading" class="list-state">Loading your library…</div>
            <div v-else-if="filteredGear.length" class="song-list">
              <button v-for="item in filteredGear" :key="item.id" class="song-row" :class="{ selected: selectedGearId === item.id }" type="button" @click="editGear(item)">
                <span class="song-art gear-art">{{ item.type === "amp" ? "⌁" : item.type === "guitar" ? "♬" : "◇" }}</span>
                <span class="song-copy"><strong>{{ item.name }}</strong><small>{{ item.brand }}{{ item.model ? ` · ${item.model}` : ` · ${item.type}` }}</small></span>
                <span class="song-arrow">›</span>
              </button>
            </div>
            <div v-else class="empty-list">
              <span class="empty-note">⌁</span>
              <strong>{{ search ? "No matching gear." : "Build your rig library." }}</strong>
              <span>Configure an amp and save its controls as defaults for new tones.</span>
              <button v-if="!search" class="text-button" type="button" @click="startNewGear">Add your first gear <span>→</span></button>
            </div>
          </template>
        </section>

        <section v-if="section === 'songs'" class="editor-pane">
          <div class="editor-topline">
            <div><span class="status-dot"></span> {{ selectedId ? "SAVED TONE" : "NEW TONE" }}</div>
            <button v-if="selectedId && !isEditing" class="edit-button" type="button" @click="isEditing = true">Edit tone</button>
            <button v-if="selectedId" class="delete-button" type="button" @click="deleteSong">Delete tone</button>
          </div>
          <form class="tone-form" @submit.prevent="saveSong">
            <div class="form-title-row">
              <div>
                <p class="eyebrow">{{ selectedId ? "EDIT YOUR SETTINGS" : "CAPTURE A SOUND" }}</p>
                <h2>{{ selectedId ? "Make it yours." : "New song tone." }}</h2>
              </div>
              <span class="record-glyph">◉</span>
            </div>
            <fieldset class="editor-fields" :disabled="selectedId && !isEditing">
            <div class="field-grid song-fields">
              <label class="field wide-field">SONG NAME <span class="required">*</span>
                <input v-model="draft.title" maxlength="120" placeholder="e.g. Little Wing" required />
              </label>
              <label class="field artist-field">ARTIST <span class="required">*</span>
                <input
                  v-model="artistSearch"
                  type="search"
                  autocomplete="off"
                  placeholder="Search and select an artist"
                  required
                  @focus="artistDropdownOpen = true"
                  @input="clearArtistSelection(); artistDropdownOpen = true"
                />
                <div v-if="artistDropdownOpen && artistOptions.length" class="artist-options" role="listbox" aria-label="Artist results">
                  <button v-for="artist in artistOptions" :key="artist.id" type="button" role="option" @click="selectArtist(artist)">{{ artist.name }}</button>
                </div>
                <span v-if="artistSearch && !draft.artist_id" class="artist-hint">Choose an artist from the results.</span>
                <button class="artist-create-link" type="button" @click="startNewArtist('songs')">＋ Add a new artist</button>
              </label>
              <label class="field">ALBUM
                <select v-model="draft.album_id">
                  <option value="">No album linked</option>
                  <option v-for="album in albums" :key="album.id" :value="album.id">{{ album.title }}{{ album.artist ? ` — ${album.artist}` : "" }}</option>
                </select>
              </label>
            </div>
            <div class="form-divider"><span>YOUR RIG</span><i></i></div>
            <div class="field-grid amp-fields">
              <label class="field">AMP PRESET
                <select :value="draft.gear_id" @change="selectAmp">
                  <option value="">Custom amp details</option>
                  <option v-for="item in gear.filter((candidate) => candidate.type === 'amp')" :key="item.id" :value="item.id">{{ item.name }}</option>
                </select>
              </label>
              <label class="field">AMP BRAND
                <input v-model="draft.amp_brand" maxlength="80" placeholder="e.g. Harley Benton" />
              </label>
              <label class="field">AMP MODEL / NAME
                <input v-model="draft.amp_model" maxlength="120" placeholder="e.g. HB-20 MFX" />
              </label>
              <label class="field">GUITAR NAME
                <input v-model="draft.guitar_name" maxlength="120" placeholder="e.g. Player Stratocaster" />
              </label>
              <label class="field">GUITAR TYPE
                <input v-model="draft.guitar_type" maxlength="80" placeholder="e.g. S-style, humbuckers" />
              </label>
            </div>
            <div class="form-divider settings-divider"><span>VOICE &amp; EFX</span><i></i></div>
            <div class="field-grid amp-fields">
              <label class="field">VOICE
                <input v-model="draft.voice" list="voice-presets" maxlength="40" placeholder="Choose or enter a voice" />
                <datalist id="voice-presets">
                  <option value="CLN">Clean</option>
                  <option value="CRH">Crunch</option>
                  <option value="LEAD">Lead</option>
                  <option value="OD1">Overdrive 1</option>
                  <option value="OD2">Overdrive 2</option>
                </datalist>
              </label>
              <label class="field">EFX MODE
                <input v-model="draft.efx" list="efx-presets" maxlength="40" placeholder="Choose or enter an effect" />
                <datalist id="efx-presets">
                  <option value="OFF">Off</option>
                  <option value="REV">Reverb</option>
                  <option value="DLY">Delay</option>
                  <option value="CRS">Chorus</option>
                  <option value="TRM">Tremolo</option>
                  <option value="PHR">Phaser</option>
                </datalist>
              </label>
            </div>
            <div class="form-divider settings-divider"><span>TONE SETTINGS</span><i></i><small>0 — 10</small></div>
            <div v-if="Object.keys(draft.tone_settings).length" class="settings-list">
              <div v-for="([name, value]) in orderedToneSettings" :key="name" class="setting-row">
                <input class="setting-name" :value="name" :aria-label="`${name} control name`" maxlength="30" @change="renameSetting(draft.tone_settings, name, $event)" />
                <input
                  v-model.number="draft.tone_settings[name]"
                  class="setting-range"
                  type="range"
                  min="0"
                  max="10"
                  step="0.5"
                  :aria-label="`${name} value`"
                  :style="{ '--range-progress': `${Number(value) * 10}%` }"
                />
                <input v-model.number="draft.tone_settings[name]" class="setting-value" type="number" min="0" max="10" step="0.5" :aria-label="`${name} value as number`" />
                <button class="remove-setting" type="button" :aria-label="`Remove ${name} control`" @click="removeSetting(draft.tone_settings, name)">×</button>
              </div>
            </div>
            <button class="add-setting" type="button" @click="addSetting"><span>＋</span> Add a control</button>
            <label class="field notes-field">NOTES <span class="optional">OPTIONAL</span>
              <textarea v-model="draft.notes" maxlength="1000" rows="2" placeholder="Pick, tuning, pedals, or anything you want to remember…"></textarea>
            </label>
            <p v-if="error" class="form-message error-message" role="alert">{{ error }}</p>
            <p v-if="notice" class="form-message success-message" role="status">{{ notice }}</p>
            <div class="save-row">
              <span class="save-hint"><span>◈</span> Private to your library</span>
              <button class="button button-primary save-button" type="submit" :disabled="isSaving || (selectedId && !isEditing)">
                {{ isSaving ? "Saving…" : selectedId ? "Save changes" : "Save tone" }} <span>→</span>
              </button>
            </div>
            </fieldset>
          </form>
        </section>

        <section v-else-if="section === 'albums'" class="editor-pane">
          <div class="editor-topline">
            <div><span class="status-dot"></span> {{ selectedAlbumId ? "SAVED ALBUM" : "NEW ALBUM" }}</div>
            <button v-if="selectedAlbumId" class="delete-button" type="button" @click="deleteAlbum">Delete album</button>
          </div>
          <form class="tone-form" @submit.prevent="saveAlbum">
            <div class="form-title-row">
              <div><p class="eyebrow">{{ selectedAlbumId ? "EDIT YOUR COLLECTION" : "ADD A RECORD" }}</p><h2>{{ selectedAlbumId ? "Album details." : "New album." }}</h2></div>
              <span class="record-glyph">▣</span>
            </div>
            <div class="album-preview">
              <img v-if="albumDraft.cover_url" :src="albumDraft.cover_url" alt="Album cover preview" />
              <span v-else>ALBUM<br />ARTWORK</span>
            </div>
            <div class="field-grid">
              <label class="field wide-field">ALBUM NAME <span class="required">*</span>
                <input v-model="albumDraft.title" maxlength="120" placeholder="e.g. Are You Experienced" required />
              </label>
              <label class="field">ARTIST
                <input
                  v-model="artistSearch"
                  type="search"
                  autocomplete="off"
                  placeholder="Search and select an artist"
                  required
                  @focus="artistDropdownOpen = true"
                  @input="clearAlbumArtistSelection(); artistDropdownOpen = true"
                />
                <div v-if="artistDropdownOpen && artistOptions.length" class="artist-options" role="listbox" aria-label="Artist results">
                  <button v-for="artist in artistOptions" :key="artist.id" type="button" role="option" @click="selectAlbumArtist(artist)">{{ artist.name }}</button>
                </div>
                <span v-if="artistSearch && !albumDraft.artist_id" class="artist-hint">Choose an artist from the results.</span>
                <button class="artist-create-link" type="button" @click="startNewArtist('albums')">＋ Add a new artist</button>
              </label>
              <label class="field">RELEASE YEAR
                <input v-model="albumDraft.year" type="number" min="1000" max="9999" placeholder="1967" />
              </label>
              <label class="field wide-field">COVER IMAGE URL
                <input v-model="albumDraft.cover_url" type="text" inputmode="url" autocomplete="url" maxlength="2048" placeholder="Paste a direct image URL (https://…)" />
              </label>
              <label class="field wide-field cover-upload">OR UPLOAD A COVER
                <input ref="coverInput" type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" :disabled="isSaving || isUploadingCover" @change="uploadAlbumCover" />
                <span class="upload-hint">JPG or PNG, up to 5 MB. {{ albumDraft.cover_url ? "Uploading replaces the current cover URL." : "" }}</span>
              </label>
              <label class="field wide-field">NOTES
                <textarea v-model="albumDraft.notes" maxlength="1000" rows="3" placeholder="Edition, label, or anything else to remember…"></textarea>
              </label>
            </div>
            <p v-if="error" class="form-message error-message" role="alert">{{ error }}</p>
            <p v-if="notice" class="form-message success-message" role="status">{{ notice }}</p>
            <div class="save-row">
              <span class="save-hint">Link tones using the album selector.</span>
              <button class="button button-primary save-button" type="submit" :disabled="isSaving || isUploadingCover">{{ isUploadingCover ? "Uploading…" : isSaving ? "Saving…" : selectedAlbumId ? "Save changes" : "Save album" }} <span>→</span></button>
            </div>
          </form>
        </section>

        <section v-else-if="section === 'artists'" class="editor-pane">
          <div class="editor-topline">
            <div><span class="status-dot"></span> {{ selectedArtistId ? "SAVED ARTIST" : "NEW ARTIST" }}</div>
            <button v-if="selectedArtistId" class="delete-button" type="button" @click="deleteArtist">Delete artist</button>
          </div>
          <form class="tone-form" @submit.prevent="saveArtist">
            <div class="form-title-row">
              <div><p class="eyebrow">{{ selectedArtistId ? "EDIT YOUR DIRECTORY" : "ADD AN ARTIST" }}</p><h2>{{ selectedArtistId ? "Artist details." : "New artist." }}</h2></div>
              <span class="record-glyph">♙</span>
            </div>
            <div class="field-grid">
              <label class="field wide-field">ARTIST NAME <span class="required">*</span>
                <input v-model="artistDraft.name" maxlength="120" placeholder="e.g. Jimi Hendrix" required />
              </label>
              <label class="field wide-field">NOTES
                <textarea v-model="artistDraft.notes" maxlength="1000" rows="3" placeholder="Optional notes…"></textarea>
              </label>
            </div>
            <p v-if="error" class="form-message error-message" role="alert">{{ error }}</p>
            <p v-if="notice" class="form-message success-message" role="status">{{ notice }}</p>
            <div class="save-row">
              <span class="save-hint">Select this artist when creating tones and albums.</span>
              <button class="button button-primary save-button" type="submit" :disabled="isSaving">{{ isSaving ? "Saving…" : selectedArtistId ? "Save changes" : "Save artist" }} <span>→</span></button>
            </div>
          </form>
        </section>

        <section v-else class="editor-pane">
          <div class="editor-topline">
            <div><span class="status-dot"></span> {{ selectedGearId ? "SAVED GEAR" : "NEW GEAR" }}</div>
            <button v-if="selectedGearId" class="delete-button" type="button" @click="deleteGear">Delete gear</button>
          </div>
          <form class="tone-form" @submit.prevent="saveGear">
            <div class="form-title-row">
              <div><p class="eyebrow">{{ selectedGearId ? "EDIT YOUR RIG" : "CONFIGURE YOUR RIG" }}</p><h2>{{ selectedGearId ? "Gear settings." : "Add to your rig." }}</h2></div>
              <span class="record-glyph">⌁</span>
            </div>
            <div class="field-grid">
              <label class="field wide-field">GEAR NAME <span class="required">*</span>
                <input v-model="gearDraft.name" maxlength="120" placeholder="e.g. Studio Deluxe" required />
              </label>
              <label class="field">TYPE
                <select v-model="gearDraft.type">
                  <option value="amp">Amplifier</option>
                  <option value="guitar">Guitar</option>
                  <option value="pedal">Pedal</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label class="field">BRAND
                <input v-model="gearDraft.brand" maxlength="80" placeholder="e.g. Fender" />
              </label>
              <label class="field wide-field">MODEL
                <input v-model="gearDraft.model" maxlength="120" placeholder="e.g. Deluxe Reverb" />
              </label>
            </div>
            <template v-if="gearDraft.type === 'amp'">
              <div class="form-divider settings-divider"><span>AMP CONTROLS TO SHOW ON TONES</span><i></i></div>
              <p class="gear-hint">Choose which controls this amp has. Set their values when you create or edit a tone.</p>
              <div class="gear-control-options">
                <label v-for="name in standardAmpControls" :key="name" class="gear-control-option">
                  <input type="checkbox" :checked="Object.hasOwn(gearDraft.settings, name)" @change="toggleGearControl(name, $event)" />
                  <span>{{ name }}</span>
                </label>
              </div>
              <div v-if="Object.keys(gearDraft.settings).some((name) => !standardAmpControls.includes(name))" class="gear-control-options custom-gear-controls">
                <label v-for="name in Object.keys(gearDraft.settings).filter((control) => !standardAmpControls.includes(control))" :key="name" class="gear-control-option">
                  <input type="checkbox" checked @change="toggleGearControl(name, $event)" />
                  <span>{{ name }}</span>
                </label>
              </div>
              <div class="add-gear-control">
                <input v-model="customGearControl" maxlength="30" placeholder="Add a custom amp control" @keydown.enter.prevent="addGearControl" />
                <button class="button button-secondary" type="button" @click="addGearControl">Add control</button>
              </div>
            </template>
            <label class="field notes-field">NOTES
              <textarea v-model="gearDraft.notes" maxlength="1000" rows="3" placeholder="Setup details, pickups, or other things to remember…"></textarea>
            </label>
            <p v-if="error" class="form-message error-message" role="alert">{{ error }}</p>
            <p v-if="notice" class="form-message success-message" role="status">{{ notice }}</p>
            <div class="save-row">
              <span class="save-hint">Private to your library.</span>
              <button class="button button-primary save-button" type="submit" :disabled="isSaving">{{ isSaving ? "Saving…" : selectedGearId ? "Save changes" : "Save gear" }} <span>→</span></button>
            </div>
          </form>
        </section>
      </div>
    </section>
  </div>
</template>
