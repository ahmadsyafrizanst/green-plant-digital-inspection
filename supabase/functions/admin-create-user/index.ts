import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const authHeader = req.headers.get("Authorization") || "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const caller = createClient(supabaseUrl, anon, { global: { headers: { Authorization: authHeader } } });
  const { data: { user } } = await caller.auth.getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const adminClient = createClient(supabaseUrl, service);
  const { data: profile } = await adminClient.from("profiles").select("role,is_active").eq("id", user.id).single();
  if (profile?.role !== "admin" || !profile.is_active) return Response.json({ error: "Akses admin diperlukan." }, { status: 403 });

  const body = await req.json();
  const { email, password, full_name, employee_no, role } = body;
  if (!email || !password || !full_name || password.length < 8 || !["admin","supervisor","operator"].includes(role)) {
    return Response.json({ error: "Data tidak lengkap atau password minimal 8 karakter." }, { status: 400 });
  }
  const { data, error } = await adminClient.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name }
  });
  if (error) return Response.json({ error: error.message }, { status: 400 });
  const { error: updateError } = await adminClient.from("profiles").update({
    full_name, employee_no: employee_no || null, role, is_active: true
  }).eq("id", data.user.id);
  if (updateError) {
    await adminClient.auth.admin.deleteUser(data.user.id);
    return Response.json({ error: updateError.message }, { status: 400 });
  }
  return Response.json({ user_id: data.user.id, email: data.user.email });
});
