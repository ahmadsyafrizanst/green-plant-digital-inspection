import { supabase } from "./supabase";

export async function submitInspection({
  checkpointId,
  teamId,
  shiftId,
  note,
  findings = []
}) {
  const { data: userData, error: userError } =
    await supabase.auth.getUser();

  if (userError || !userData.user) {
    throw new Error("Sesi login tidak ditemukan.");
  }

  const user = userData.user;
  const uploadedPaths = [];

  try {
    const payload = [];

    for (const finding of findings) {
      if (!finding.item_id) {
        throw new Error("Item temuan belum dipilih.");
      }

      if (!finding.note?.trim()) {
        throw new Error("Deskripsi abnormal wajib diisi.");
      }

      if (!finding.file) {
        throw new Error("Foto bukti wajib diunggah.");
      }

      const file = finding.file;

      const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
      ];

      if (!allowedTypes.includes(file.type)) {
        throw new Error("Format foto harus JPG, PNG, atau WebP.");
      }

      if (file.size > 5 * 1024 * 1024) {
        throw new Error("Ukuran foto maksimal 5 MB.");
      }

      const extension = file.name.split(".").pop().toLowerCase();
      const path = `${user.id}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("inspection-evidence")
        .upload(path, file, {
          contentType: file.type,
          upsert: false
        });

      if (uploadError) throw uploadError;

      uploadedPaths.push(path);

      payload.push({
        item_id: finding.item_id,
        result: "abnormal",
        note: finding.note.trim(),
        photo: {
          storage_path: path,
          original_file_name: file.name,
          mime_type: file.type,
          file_size_bytes: file.size
        }
      });
    }

    const { data, error } = await supabase.rpc(
      "submit_checkpoint_inspection",
      {
        p_checkpoint_id: checkpointId,
        p_team_id: teamId,
        p_shift_id: shiftId,
        p_operator_note: note || null,
        p_answers: payload
      }
    );

    if (error) throw error;

    return data;

  } catch (error) {
    if (uploadedPaths.length > 0) {
      const { error: cleanupError } = await supabase.storage
        .from("inspection-evidence")
        .remove(uploadedPaths);

      if (cleanupError) {
        console.error("Gagal membersihkan foto:", cleanupError);
      }
    }

    throw error;
  }
}