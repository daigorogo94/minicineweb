import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value.trim().toUpperCase());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const publishableKeys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}");
  const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
  const anonKey = publishableKeys.default ?? Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = secretKeys.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = req.headers.get("Authorization");
  if (!url || !anonKey || !serviceKey || !authorization) {
    return json({ error: "Supabase function is not configured" }, 503);
  }

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: userError } = await userClient.auth.getUser();
  if (userError || !user) return json({ error: "Inicia sesión para continuar" }, 401);

  let body: { action?: string; code?: string; episode?: number; eventId?: string; status?: string; detail?: string };
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }

  if (body.action === "status") {
    const { data, error } = await admin.from("access_codes").select("code_hash").eq("redeemed_by", user.id).limit(1);
    if (error) return json({ error: "No se pudo comprobar el código" }, 500);
    return json({ active: Boolean(data?.length) });
  }

  if (body.action === "redeem") {
    const code = body.code?.trim() ?? "";
    if (code.length < 6 || code.length > 128) return json({ error: "Código no válido" }, 400);
    const { data, error } = await userClient.rpc("redeem_access_code", { p_code_hash: await sha256(code) });
    if (error) return json({ error: "No se pudo activar el código" }, 500);
    return data ? json({ active: true }) : json({ error: "Código inválido o ya vinculado a otra cuenta" }, 400);
  }

  if (body.action === "download") {
    const episode = Number(body.episode);
    if (!Number.isInteger(episode) || episode < 1 || episode > 12) return json({ error: "Capítulo no válido" }, 400);
    const { data: code, error: codeError } = await admin.from("access_codes").select("code_hash").eq("redeemed_by", user.id).limit(1).maybeSingle();
    if (codeError) return json({ error: "No se pudo validar el acceso" }, 500);
    if (!code) return json({ error: "Activa tu código de acceso primero" }, 403);
    const { data: prior, error: priorError } = await admin.from("download_events").select("id").eq("user_id", user.id).eq("episode_no", episode).eq("status", "completed").limit(1).maybeSingle();
    if (priorError) return json({ error: "No se pudo consultar el historial" }, 500);
    if (prior) return json({ error: "Este capítulo ya figura como descargado en la cuenta" }, 409);
    const { data: asset, error: assetError } = await admin.from("episode_assets").select("storage_path").eq("episode_no", episode).maybeSingle();
    if (assetError) return json({ error: "No se pudo consultar el capítulo" }, 500);
    if (!asset) return json({ error: "La descarga de este capítulo aún no está configurada" }, 404);
    const { data: event, error: eventError } = await admin.from("download_events").insert({ user_id: user.id, episode_no: episode, status: "requested" }).select("id").single();
    if (eventError) return json({ error: "No se pudo registrar la solicitud" }, 500);
    const { data: signed, error: signedError } = await admin.storage.from("episodes").createSignedUrl(asset.storage_path, 120, { download: `Amor-Disfrazado-T1-E${String(episode).padStart(2, "0")}.mp4` });
    if (signedError || !signed?.signedUrl) {
      await admin.from("download_events").update({ status: "failed", reported_at: new Date().toISOString(), report_detail: "No se pudo firmar el enlace" }).eq("id", event.id);
      return json({ error: "No se pudo generar el enlace de descarga" }, 500);
    }
    return json({ url: signed.signedUrl, eventId: event.id, expiresIn: 120 });
  }

  if (body.action === "report") {
    const status = body.status;
    if (!body.eventId || !["completed", "incomplete", "failed"].includes(status ?? "")) return json({ error: "Reporte no válido" }, 400);
    const { error } = await admin.from("download_events").update({ status, reported_at: new Date().toISOString(), report_detail: (body.detail ?? "").slice(0, 500) }).eq("id", body.eventId).eq("user_id", user.id);
    if (error) return json({ error: "No se pudo guardar el reporte" }, 500);
    return json({ recorded: true, note: "El estado lo reporta el navegador y no confirma por sí solo la integridad del archivo." });
  }

  return json({ error: "Acción desconocida" }, 400);
});

