import { supabase } from "./supabase";

export async function submitInspection({ checkpointId, teamId, shiftId, note, answers }) {
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) throw new Error("Sesi login tidak ditemukan.");

  const uploadedPaths = [];
  try {
    const payload = [];
    for (const answer of answers) {
      let photo = null;
      if (answer.result === "abnormal") {
        if (!answer.note?.trim()) throw new Error(`Catatan wajib untuk: ${answer.item_name}`);
        if (!answer.file) throw new Error(`Foto bukti wajib untuk: ${answer.item_name}`);
        if (!["image/jpeg","image/png","image/webp"].includes(answer.file.type)) {
          throw new Error("Foto harus JPG, PNG, atau WebP.");
        }
        if (answer.file.size > 5 * 1024 * 1024) throw new Error("Ukuran foto maksimal 5 MB.");
        const ext = answer.file.type === "image/png" ? "png" : answer.file.type === "image/webp" ? "webp" : "jpg";
        const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from("inspection-evidence")
          .upload(path, answer.file, { contentType: answer.file.type, upsert: false });
        if (uploadError) throw uploadError;
        uploadedPaths.push(path);
        photo = { storage_path: path, original_file_name: answer.file.name, mime_type: answer.file.type, file_size_bytes: answer.file.size };
      }
      payload.push({ item_id: answer.item_id, result: answer.result, note: answer.note || null, photo });
    }

    const { data, error } = await supabase.rpc("submit_checkpoint_inspection", {
      p_checkpoint_id: checkpointId,
      p_team_id: teamId,
      p_shift_id: shiftId,
      p_operator_note: note || null,
      p_answers: payload
    });
    if (error) throw error;
    return data;
  } catch (error) {
    if (uploadedPaths.length) {
      await supabase.storage.from("inspection-evidence").remove(uploadedPaths);
    }
    throw error;
  }
}

export async function signedPhotoUrl(path) {
  const { data, error } = await supabase.storage.from("inspection-evidence").createSignedUrl(path, 300);
  if (error) throw error;
  return data.signedUrl;
}
