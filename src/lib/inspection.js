
import { supabase } from "./supabase";

export async function submitInspection({
    checkpointId,
    teamId,
    shiftId,
    note,
    answers
}) {
    const {
        data: { user },
        error: userError
    } = await supabase.auth.getUser();

    if (userError || !user) {
        throw new Error("Sesi login tidak ditemukan.");
    }

    const uploadedPaths = [];

    try {
        const payload = [];

        for (const answer of answers) {
            let photo = null;

            // =====================================
            // VALIDASI ABNORMAL
            // =====================================

            if (answer.result === "abnormal") {

                if (!answer.note?.trim()) {
                    throw new Error(
                        `Catatan wajib untuk: ${answer.item_name}`
                    );
                }

                if (!answer.file) {
                    throw new Error(
                        `Foto bukti wajib untuk: ${answer.item_name}`
                    );
                }

                if (
                    !["image/jpeg", "image/png", "image/webp"]
                        .includes(answer.file.type)
                ) {
                    throw new Error(
                        "Foto harus JPG, PNG, atau WebP."
                    );
                }

                if (answer.file.size > 5 * 1024 * 1024) {
                    throw new Error(
                        "Ukuran foto maksimal 5 MB."
                    );
                }

                const ext =
                    answer.file.type === "image/png"
                        ? "png"
                        : answer.file.type === "image/webp"
                            ? "webp"
                            : "jpg";

                const path =
                    `${user.id}/${crypto.randomUUID()}.${ext}`;

                // Upload foto abnormal
                const {
                    error: uploadError
                } = await supabase.storage
                    .from("inspection-evidence")
                    .upload(path, answer.file, {
                        contentType: answer.file.type,
                        upsert: false
                    });

                if (uploadError) {
                    throw uploadError;
                }

                uploadedPaths.push(path);

                photo = {
                    storage_path: path,
                    original_file_name: answer.file.name,
                    mime_type: answer.file.type,
                    file_size_bytes: answer.file.size
                };
            }

            // =====================================
            // SUSUN PAYLOAD
            // Foto hanya dikirim untuk abnormal
            // =====================================

            const detail = {
                item_id: answer.item_id,
                result: answer.result,
                note: answer.result === "abnormal"
                    ? answer.note.trim()
                    : null
            };

            // Jangan mengirim properti photo untuk
            // normal maupun not_applicable.
            if (answer.result === "abnormal") {
                detail.photo = photo;
            }

            payload.push(detail);
        }

        // =====================================
        // KIRIM KE DATABASE
        // =====================================

        const {
            data,
            error
        } = await supabase.rpc(
            "submit_checkpoint_inspection",
            {
                p_checkpoint_id: checkpointId,
                p_team_id: teamId,
                p_shift_id: shiftId,
                p_operator_note: note || null,
                p_answers: payload
            }
        );

        if (error) {
            throw error;
        }

        return data;

    } catch (error) {

        // =====================================
        // HAPUS FOTO JIKA TRANSAKSI GAGAL
        // =====================================

        if (uploadedPaths.length > 0) {
            const {
                error: cleanupError
            } = await supabase.storage
                .from("inspection-evidence")
                .remove(uploadedPaths);

            if (cleanupError) {
                console.error(
                    "Gagal membersihkan foto sementara:",
                    cleanupError
                );
            }
        }

        throw error;
    }
}

export async function signedPhotoUrl(path) {
    const {
        data,
        error
    } = await supabase.storage
        .from("inspection-evidence")
        .createSignedUrl(path, 300);

    if (error) {
        throw error;
    }

    return data.signedUrl;
}
