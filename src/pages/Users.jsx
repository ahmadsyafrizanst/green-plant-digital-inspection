import { useEffect, useState } from "react";
import { Plus, RefreshCw, UserRound, X } from "lucide-react";
import { supabase } from "../lib/supabase";
export default function Users() {
  const [rows, setRows] = useState([]),
    [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  const [form, setForm] = useState({
    email: "",
    password: "",
    full_name: "",
    employee_no: "",
    role: "operator",
  });
  async function load() {
    setBusy(true);
    const { data, error } = await supabase
      .from("profiles")
      .select("id,full_name,employee_no,role,is_active,created_at")
      .order("created_at", { ascending: false });
    if (error) setErr(error.message);
    else setRows(data || []);
    setBusy(false);
  }
  useEffect(() => {
    load();
  }, []);

async function create(e) {
    e.preventDefault();

    setBusy(true);
    setErr("");

    try {
        const { data, error } = await supabase.functions.invoke(
            "admin-create-user",
            {
                body: {
                    email: form.email.trim(),
                    password: form.password,
                    full_name: form.full_name.trim(),
                    employee_no: form.employee_no.trim(),
                    role: form.role,
                },
            }
        );

        if (error) {
            console.error("Edge Function error:", error);

            let serverMessage = error.message;

            // Ambil pesan asli dari response Edge Function
            if (error.context) {
                try {
                    const response = error.context;

                    if (typeof response.json === "function") {
                        const responseData = await response.json();

                        serverMessage =
                            responseData.error ||
                            responseData.message ||
                            JSON.stringify(responseData);
                    }
                } catch (parseError) {
                    console.error("Gagal membaca response:", parseError);
                }
            }

            throw new Error(serverMessage);
        }

        if (data?.error) {
            throw new Error(data.error);
        }

        if (!data?.success) {
            throw new Error("Server tidak mengembalikan status keberhasilan.");
        }

        setOpen(false);

        setForm({
            email: "",
            password: "",
            full_name: "",
            employee_no: "",
            role: "operator",
        });

        await load();

        setErr("");

    } catch (error) {
        console.error("Gagal membuat pengguna:", error);
        setErr(error.message || "Gagal membuat akun.");
    } finally {
        setBusy(false);
    }
}

  async function update(row, patch) {
    const { error } = await supabase
      .from("profiles")
      .update(patch)
      .eq("id", row.id);
    if (error) setErr(error.message);
    else load();
  }
  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">ADMINISTRASI</span>
          <h1>Manajemen Pengguna</h1>
          <p>Buat akun, atur peran, dan aktif/nonaktifkan akses pengguna.</p>
        </div>
        <button className="btn-primary" onClick={() => setOpen(true)}>
          <Plus size={17} /> Tambah pengguna
        </button>
      </div>
      {err && <div className="alert danger">{err}</div>}
      <section className="panel">
        <div className="panel-heading">
          <h2>
            <UserRound size={18} /> Daftar pengguna
          </h2>
          <button className="icon-button" onClick={load}>
            <RefreshCw size={16} />
          </button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>No. Pegawai</th>
                <th>Role</th>
                <th>Status</th>
                <th>Ubah role</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.full_name}</td>
                  <td>{r.employee_no || "—"}</td>
                  <td>
                    <span className="pill">{r.role}</span>
                  </td>
                  <td>
                    <span
                      className={`pill ${r.is_active ? "success" : "muted-pill"}`}
                    >
                      {r.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td className="actions">
                    <select
                      value={r.role}
                      onChange={(e) => update(r, { role: e.target.value })}
                    >
                      <option value="operator">Operator</option>
                      <option value="supervisor">Supervisor</option>
                      <option value="admin">Admin</option>
                    </select>
                    <button
                      className="btn-small"
                      onClick={() => update(r, { is_active: !r.is_active })}
                    >
                      {r.is_active ? "Nonaktifkan" : "Aktifkan"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && !busy && (
            <div className="empty-state">Belum ada pengguna.</div>
          )}
        </div>
      </section>
      {open && (
        <div className="modal-backdrop">
          <form className="modal-card" onSubmit={create}>
            <div className="modal-heading">
              <h2>Tambah pengguna</h2>
              <button
                type="button"
                className="icon-button"
                onClick={() => setOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            {["full_name", "employee_no", "email", "password"].map((k) => (
              <div className="field" key={k}>
                <label>
                  {
                    {
                      full_name: "Nama lengkap",
                      employee_no: "Nomor pegawai",
                      email: "Email",
                      password: "Password sementara",
                    }[k]
                  }
                </label>
                <input
                  required={k !== "employee_no"}
                  type={
                    k === "password"
                      ? "password"
                      : k === "email"
                        ? "email"
                        : "text"
                  }
                  minLength={k === "password" ? 8 : undefined}
                  value={form[k]}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              </div>
            ))}
            <div className="field">
              <label>Role</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="operator">Operator</option>
                <option value="supervisor">Supervisor</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <p className="muted small">
              Akun dibuat melalui Supabase Edge Function menggunakan service
              role di server. Password minimal 8 karakter.
            </p>
            {err && <p className="form-error">{err}</p>}
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setOpen(false)}
              >
                Batal
              </button>
              <button className="btn-primary" disabled={busy}>
                {busy ? "Membuat..." : "Buat akun"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
