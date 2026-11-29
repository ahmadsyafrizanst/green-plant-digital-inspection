
import { withSupabase } from "npm:@supabase/server@1";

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

// =============================================
// Handler utama dengan autentikasi Supabase
// =============================================

const authenticatedHandler = withSupabase(
    { auth: "user" },
    async (req, ctx) => {
        try {
            // Identitas pengguna dari JWT yang telah divalidasi
            const userId = ctx.userClaims?.id;

            if (!userId) {
                return jsonResponse({
                    error: "Identitas pengguna tidak ditemukan."
                }, 401);
            }

            // Client khusus Admin, melewati RLS
            const adminClient = ctx.supabaseAdmin;

            // =====================================
            // 1. Periksa hak akses Admin
            // =====================================

            const {
                data: adminProfile,
                error: profileError,
            } = await adminClient
                .from("profiles")
                .select("id, role, is_active")
                .eq("id", userId)
                .maybeSingle();

            if (profileError) {
                console.error("Admin profile error:", profileError);

                return jsonResponse({
                    error: "Gagal memeriksa hak akses Admin.",
                    detail: profileError.message,
                    code: profileError.code,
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
            // 2. Baca dan validasi input
            // =====================================

            let body;

            try {
                body = await req.json();
            } catch {
                return jsonResponse({
                    error: "Format data JSON tidak valid."
                }, 400);
            }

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

            if (
                employee_no !== undefined &&
                employee_no !== null &&
                typeof employee_no !== "string"
            ) {
                return jsonResponse({
                    error: "Nomor pegawai harus berupa teks."
                }, 400);
            }

            // =====================================
            // 3. Buat akun Authentication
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
                console.error("Create user error:", createError);

                return jsonResponse({
                    error: createError.message,
                }, 400);
            }

            // =====================================
            // 4. Update profil pengguna
            // Trigger schema.sql sudah membuat profil
            // dengan role default operator.
            // =====================================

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
                console.error("Profile update error:", updateError);

                // Hapus akun jika profil gagal disimpan
                const { error: deleteError } =
                    await adminClient.auth.admin.deleteUser(
                        created.user.id
                    );

                if (deleteError) {
                    console.error(
                        "Rollback user error:",
                        deleteError
                    );
                }

                return jsonResponse({
                    error: "Gagal menyimpan profil pengguna.",
                    detail: updateError.message,
                    code: updateError.code,
                }, 400);
            }

            // =====================================
            // 5. Berhasil
            // =====================================

            return jsonResponse({
                success: true,
                message: "Akun berhasil dibuat.",
                user_id: created.user.id,
                email: created.user.email,
                role,
            });

        } catch (error) {
            console.error("Admin create user error:", error);

            return jsonResponse({
                error: error instanceof Error
                    ? error.message
                    : "Terjadi kesalahan pada server."
            }, 500);
        }
    }
);

// =============================================
// CORS ditangani sebelum autentikasi
// =============================================

Deno.serve((req) => {
    if (req.method === "OPTIONS") {
        return new Response("ok", {
            status: 200,
            headers: corsHeaders,
        });
    }

    if (req.method !== "POST") {
        return jsonResponse({
            error: "Method not allowed."
        }, 405);
    }

    return authenticatedHandler(req);
});
