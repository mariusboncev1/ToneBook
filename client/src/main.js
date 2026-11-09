import { createApp } from "vue";
import { createClient } from "@supabase/supabase-js";
import App from "./App.vue";
import "./style.css";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = url && key
  ? createClient(url, key, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;

createApp(App, { supabase }).mount("#app");
