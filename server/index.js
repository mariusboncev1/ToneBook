import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createClient } from "@supabase/supabase-js";
import { validateAlbum, validateArtist, validateGear, validateSong } from "./validation.js";

const app = express();
const port = Number(process.env.PORT) || 3000;
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const currentDirectory = path.dirname(fileURLToPath(import.meta.url));

app.use(express.json({ limit: "32kb" }));

if (!supabaseUrl || !supabaseKey) {
  throw new Error("SUPABASE_URL and SUPABASE_ANON_KEY must be configured.");
}

const authClient = createClient(supabaseUrl, supabaseKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function getUserClient(token) {
  return createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

async function requireUser(req, res, next) {
  const authorization = req.get("authorization") ?? "";
  const match = authorization.match(/^Bearer ([^\s]+)$/);
  if (!match) return res.status(401).json({ error: "Sign in to access your song tones." });

  const { data, error } = await authClient.auth.getUser(match[1]);
  if (error || !data.user) {
    return res.status(401).json({ error: "Your session is invalid or expired. Please sign in again." });
  }
  req.supabase = getUserClient(match[1]);
  next();
}

function sendDatabaseError(res, error) {
  console.error("Supabase request failed:", error.message);
  return res.status(500).json({ error: "We couldn't access your library. Check your Supabase setup and try again." });
}

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

app.get("/api/songs", requireUser, async (req, res) => {
  const { data, error } = await req.supabase
    .from("songs")
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) return sendDatabaseError(res, error);
  return res.json(data);
});

app.get("/api/albums", requireUser, async (req, res) => {
  const { data, error } = await req.supabase
    .from("albums")
    .select("*")
    .order("title", { ascending: true });
  if (error) return sendDatabaseError(res, error);
  return res.json(data);
});

app.get("/api/artists", requireUser, async (req, res) => {
  const { data, error } = await req.supabase.from("artists").select("*").order("name", { ascending: true });
  if (error) return sendDatabaseError(res, error);
  return res.json(data);
});

app.get("/api/gear", requireUser, async (req, res) => {
  const { data, error } = await req.supabase
    .from("gear")
    .select("*")
    .order("name", { ascending: true });
  if (error) return sendDatabaseError(res, error);
  return res.json(data);
});

app.post("/api/artists", requireUser, async (req, res) => {
  const validation = validateArtist(req.body);
  if (validation.error) return res.status(400).json({ error: validation.error });
  const { data, error } = await req.supabase.from("artists").insert(validation.value).select("*").single();
  if (error) {
    if (error.code === "23505") return res.status(409).json({ error: "That artist is already in your library." });
    return sendDatabaseError(res, error);
  }
  return res.status(201).json(data);
});

app.put("/api/artists/:id", requireUser, async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(400).json({ error: "Invalid artist ID." });
  const validation = validateArtist(req.body);
  if (validation.error) return res.status(400).json({ error: validation.error });
  const { data, error } = await req.supabase.from("artists").update(validation.value)
    .eq("id", req.params.id).select("*").maybeSingle();
  if (error) {
    if (error.code === "23505") return res.status(409).json({ error: "That artist is already in your library." });
    return sendDatabaseError(res, error);
  }
  if (!data) return res.status(404).json({ error: "Artist not found." });
  return res.json(data);
});

app.delete("/api/artists/:id", requireUser, async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(400).json({ error: "Invalid artist ID." });
  const { data, error } = await req.supabase.from("artists").delete()
    .eq("id", req.params.id).select("id").maybeSingle();
  if (error) return sendDatabaseError(res, error);
  if (!data) return res.status(404).json({ error: "Artist not found." });
  return res.status(204).end();
});

app.post("/api/songs", requireUser, async (req, res) => {
  const validation = validateSong(req.body);
  if (validation.error) return res.status(400).json({ error: validation.error });
  const ownershipError = await validateSongReferences(req.supabase, validation.value, res);
  if (ownershipError) return ownershipError;

  const { data, error } = await req.supabase
    .from("songs")
    .insert(validation.value)
    .select("*")
    .single();
  if (error) return sendDatabaseError(res, error);
  return res.status(201).json(data);
});

app.put("/api/songs/:id", requireUser, async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(400).json({ error: "Invalid song ID." });
  const validation = validateSong(req.body);
  if (validation.error) return res.status(400).json({ error: validation.error });
  const ownershipError = await validateSongReferences(req.supabase, validation.value, res);
  if (ownershipError) return ownershipError;

  const { data, error } = await req.supabase
    .from("songs")
    .update(validation.value)
    .eq("id", req.params.id)
    .select("*")
    .maybeSingle();
  if (error) return sendDatabaseError(res, error);
  if (!data) return res.status(404).json({ error: "Song tone not found." });
  return res.json(data);
});

app.delete("/api/songs/:id", requireUser, async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(400).json({ error: "Invalid song ID." });
  const { data, error } = await req.supabase
    .from("songs")
    .delete()
    .eq("id", req.params.id)
    .select("id")
    .maybeSingle();
  if (error) return sendDatabaseError(res, error);
  if (!data) return res.status(404).json({ error: "Song tone not found." });
  return res.status(204).end();
});

app.post("/api/albums", requireUser, async (req, res) => {
  const validation = validateAlbum(req.body);
  if (validation.error) return res.status(400).json({ error: validation.error });
  const ownershipError = await validateArtistReference(req.supabase, validation.value, res);
  if (ownershipError) return ownershipError;
  const { data, error } = await req.supabase.from("albums").insert(validation.value).select("*").single();
  if (error) return sendDatabaseError(res, error);
  return res.status(201).json(data);
});

app.put("/api/albums/:id", requireUser, async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(400).json({ error: "Invalid album ID." });
  const validation = validateAlbum(req.body);
  if (validation.error) return res.status(400).json({ error: validation.error });
  const ownershipError = await validateArtistReference(req.supabase, validation.value, res);
  if (ownershipError) return ownershipError;
  const { data, error } = await req.supabase.from("albums").update(validation.value)
    .eq("id", req.params.id).select("*").maybeSingle();
  if (error) return sendDatabaseError(res, error);
  if (!data) return res.status(404).json({ error: "Album not found." });
  return res.json(data);
});

app.delete("/api/albums/:id", requireUser, async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(400).json({ error: "Invalid album ID." });
  const { data, error } = await req.supabase.from("albums").delete()
    .eq("id", req.params.id).select("id").maybeSingle();
  if (error) return sendDatabaseError(res, error);
  if (!data) return res.status(404).json({ error: "Album not found." });
  return res.status(204).end();
});

app.post("/api/gear", requireUser, async (req, res) => {
  const validation = validateGear(req.body);
  if (validation.error) return res.status(400).json({ error: validation.error });
  const { data, error } = await req.supabase.from("gear").insert(validation.value).select("*").single();
  if (error) return sendDatabaseError(res, error);
  return res.status(201).json(data);
});

app.put("/api/gear/:id", requireUser, async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(400).json({ error: "Invalid gear ID." });
  const validation = validateGear(req.body);
  if (validation.error) return res.status(400).json({ error: validation.error });
  const { data, error } = await req.supabase.from("gear").update(validation.value)
    .eq("id", req.params.id).select("*").maybeSingle();
  if (error) return sendDatabaseError(res, error);
  if (!data) return res.status(404).json({ error: "Gear item not found." });
  return res.json(data);
});

app.delete("/api/gear/:id", requireUser, async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(400).json({ error: "Invalid gear ID." });
  const { data, error } = await req.supabase.from("gear").delete()
    .eq("id", req.params.id).select("id").maybeSingle();
  if (error) return sendDatabaseError(res, error);
  if (!data) return res.status(404).json({ error: "Gear item not found." });
  return res.status(204).end();
});

async function validateSongReferences(client, song, res) {
  const artistError = await validateArtistReference(client, song, res);
  if (artistError) return artistError;
  for (const [table, id, label] of [["albums", song.album_id, "Album"], ["gear", song.gear_id, "Gear"]]) {
    if (!id) continue;
    const { data, error } = await client.from(table).select("id").eq("id", id).maybeSingle();
    if (error) return sendDatabaseError(res, error);
    if (!data) return res.status(400).json({ error: `Selected ${label.toLowerCase()} is not in your library.` });
  }
  return null;
}

async function validateArtistReference(client, record, res) {
  const { data, error } = await client.from("artists").select("id,name").eq("id", record.artist_id).maybeSingle();
  if (error) return sendDatabaseError(res, error);
  if (!data) return res.status(400).json({ error: "Selected artist is not in your library." });
  record.artist = data.name;
  return null;
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

app.use("/api", (_req, res) => res.status(404).json({ error: "API route not found." }));
app.use(express.static(path.resolve(currentDirectory, "../client/dist")));
app.use((req, res, next) => {
  if (req.method !== "GET") return next();
  res.sendFile(path.resolve(currentDirectory, "../client/dist/index.html"), (error) => {
    if (error) next(error);
  });
});
app.use((error, _req, res, _next) => {
  console.error("Request failed:", error.message);
  if (res.headersSent) return;
  if (error.status === 400) return res.status(400).json({ error: "Request body is invalid JSON." });
  return res.status(500).json({ error: "The request could not be completed." });
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  app.listen(port, () => {
    console.log(`Tonebook server listening on http://localhost:${port}`);
  });
}

export default app;
