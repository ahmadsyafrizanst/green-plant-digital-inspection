
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers":
        "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
        },
    });
}

Deno.serve(async (req) => {
    // CORS preflight
    if (req.method === "OPTIONS") {
        return new Response("ok", {
            status: 200,
            headers: corsHeaders,
        });
    }

    if (req.method !== "POST") {
        return jsonResponse(
            { error: "Method not allowed" },
            405
        );
    }

    try {
        const supabaseUrl = Deno.env.get("SUPABASE_URL");
        const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
        const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

        if (!supabaseUrl || !anonKey || !serviceKey) {
            return jsonResponse({
                error: "Konfigurasi Supabase server belum lengkap."
            }, 500);
        }

        // =====================================
        // 1. Validasi pengguna yang memanggil
        // =====================================

        const authHeader = req.headers.get("Authorization");

        if (!authHeader) {
            return jsonResponse({
                error: "Authorization token tidak ditemukan."
            }, 401);
        }

        const caller = createClient(
            supabaseUrl,
            anonKey,
            {
                global: {
                    headers: {
                        Authorization: authHeader,
                    },
                },
                auth: {
                    persistSession: false,
                    autoRefreshToken: false,
                },
            }
        );

        const {
            data: { user },
            error: authError,
        } = await caller.auth.getUser();

        if (authError || !user) {
            return jsonResponse({
                error: "Sesi login tidak valid. Silakan login kembali."
            }, 401);
        }

        // =====================================
        // 2. Admin client
        // =====================================

        const adminClient = createClient(
            supabaseUrl,
            serviceKey,
            {
                auth: {
                    persistSession: false,
                    autoRefreshToken: false,
                },
            }
        );

        // =====================================
        // 3. Periksa role Admin
        // =====================================

        const {
            data: adminProfile,
            error: profileError,
        } = await adminClient
            .from("profiles")
            .select("role,is_active")
            .eq("id", user.id)
            .maybeSingle();

        if (profileError) {
            return jsonResponse({
                error: "Gagal memeriksa hak akses Admin."
            }, 500);
        }

        if (
            adminProfile?.role !== "admin" ||
            adminProfile?.is_active !== true
        ) {
            return jsonResponse({
                error: "Akses Admin diperlukan."
            }, 403);
        }

        // =====================================
        // 4. Validasi input
        // =====================================

        const body = await req.json();

        const {
            email,
            password,
            full_name,
            employee_no,
            role,
        } = body;

        if (
            typeof email !== "string" ||
            !email.trim() ||
            typeof password !== "string" ||
            password.length < 8 ||
            typeof full_name !== "string" ||
            !full_name.trim() ||
            !["admin", "supervisor", "operator"].includes(role)
        ) {
            return jsonResponse({
                error: "Data tidak lengkap atau password minimal 8 karakter."
            }, 400);
        }

        // =====================================
        // 5. Buat akun Authentication
        // =====================================

        const {
            data: created,
            error: createError,
        } = await adminClient.auth.admin.createUser({
            email: email.trim(),
            password,
            email_confirm: true,
            user_metadata: {
                full_name: full_name.trim(),
            },
        });

        if (createError) {
            return jsonResponse({
                error: createError.message
            }, 400);
        }

        // Trigger schema.sql otomatis membuat
        // profil dengan role operator.
        // Selanjutnya kita update role dan data.
        
        const {
            error: updateError,
        } = await adminClient
            .from("profiles")
            .update({
                full_name: full_name.trim(),
                employee_no: employee_no?.trim() || null,
                role,
                is_active: true,
            })
            .eq("id", created.user.id);

        if (updateError) {
            // Bersihkan akun jika profil gagal diperbarui
            await adminClient.auth.admin.deleteUser(
                created.user.id
            );

            return jsonResponse({
                error: updateError.message
            }, 400);
        }

        // =====================================
        // 6. Berhasil
        // =====================================

        return jsonResponse({
            success: true,
            message: "Akun berhasil dibuat.",
            user_id: created.user.id,
            email: created.user.email,
        });

    } catch (error) {
        console.error("Admin create user error:", error);

        return jsonResponse({
            error: error instanceof Error
                ? error.message
                : "Terjadi kesalahan pada server."
        }, 500);
    }
});
