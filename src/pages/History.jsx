import { useEffect, useState } from "react";
import { Download, RefreshCw, Filter } from "lucide-react";
import { supabase } from "../lib/supabase";
export default function History() {
  const [rows, setRows] = useState([]),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  async function load() {
    setBusy(true);
    setErr("");
    let q = supabase
      .from("inspection_headers")
      .select(
        "id,operational_date,inspected_at,status,operator_note,checkpoints(checkpoint_code,checkpoint_name,inspection_areas(area_name)),operator:profiles!inspection_headers_operator_id_fkey(full_name,employee_no),reviewer:profiles!inspection_headers_reviewed_by_fkey(full_name),teams(team_code,team_name),shifts(shift_code,shift_name),inspection_details(id,result,note,inspection_photos(storage_path))",
      )
      .order("inspected_at", { ascending: false })
      .limit(500);
    if (from) q = q.gte("operational_date", from);
    if (to) q = q.lte("operational_date", to);
    if (status) q = q.eq("status", status);
    const { data, error } = await q;
    if (error) setErr(error.message);
    else setRows(data || []);
    setBusy(false);
  }
  useEffect(() => {
    load();
  }, []);
  function csv() {
    const header = [
      "Tanggal",
      "Waktu",
      "Checkpoint",
      "Area",
      "Operator",
      "Tim",
      "Shift",
      "Normal",
      "Abnormal",
      "N/A",
      "Status",
      "Catatan",
    ];
    const lines = [
      header,
      ...rows.map((r) => {
        const d = r.inspection_details || [];
        return [
          r.operational_date,
          new Date(r.inspected_at).toLocaleString("id-ID"),
          r.checkpoints?.checkpoint_code,
          r.checkpoints?.inspection_areas?.area_name,
          r.operator?.full_name,
          r.teams?.team_code,
          r.shifts?.shift_code,
          d.filter((x) => x.result === "normal").length,
          d.filter((x) => x.result === "abnormal").length,
          d.filter((x) => x.result === "not_applicable").length,
          r.status,
          r.operator_note || "",
        ];
      }),
    ];
    const blob = new Blob(
      [
        "\ufeff" +
          lines
            .map((x) =>
              x
                .map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`)
                .join(","),
            )
            .join("\r\n"),
      ],
      { type: "text/csv;charset=utf-8" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "laporan-inspeksi.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }
  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">DATA & LAPORAN</span>
          <h1>Riwayat Inspeksi</h1>
          <p>Telusuri hasil inspeksi dan ekspor laporan CSV.</p>
        </div>
        <button className="btn-secondary" onClick={csv} disabled={!rows.length}>
          <Download size={17} /> Export CSV
        </button>
      </div>
      <section className="panel">
        <div className="filter-row">
          <div>
            <label>Dari tanggal</label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          <div>
            <label>Sampai tanggal</label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
          <div>
            <label>Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Semua status</option>
              <option value="submitted">Submitted</option>
              <option value="reviewed">Reviewed</option>
              <option value="needs_follow_up">Perlu tindak lanjut</option>
            </select>
          </div>
          <button className="btn-primary filter-button" onClick={load}>
            <Filter size={16} /> Terapkan
          </button>
          <button className="icon-button" onClick={load}>
            <RefreshCw size={16} />
          </button>
        </div>
        {err && <div className="alert danger">{err}</div>}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tanggal / Waktu</th>
                <th>Checkpoint</th>
                <th>Operator</th>
                <th>Tim / Shift</th>
                <th>Normal</th>
                <th>Abnormal</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const d = r.inspection_details || [];
                return (
                  <tr key={r.id}>
                    <td>
                      {r.operational_date}
                      <small className="table-sub">
                        {new Date(r.inspected_at).toLocaleTimeString("id-ID")}
                      </small>
                    </td>
                    <td>
                      <strong>{r.checkpoints?.checkpoint_code}</strong>
                      <small className="table-sub">
                        {r.checkpoints?.checkpoint_name} ·{" "}
                        {r.checkpoints?.inspection_areas?.area_name}
                      </small>
                    </td>
                    <td>
                        <strong>{r.operator?.full_name || "-"}</strong>
                        {r.reviewer?.full_name && (
                            <small className="table-sub">
                                Reviewer: {r.reviewer.full_name}
                            </small>
                        )}
                    </td>
                    <td>
                      {r.teams?.team_code} / {r.shifts?.shift_code}
                    </td>
                    <td>{d.filter((x) => x.result === "normal").length}</td>
                    <td>
                      <span
                        className={
                          d.some((x) => x.result === "abnormal")
                            ? "text-danger"
                            : "text-good"
                        }
                      >
                        {d.filter((x) => x.result === "abnormal").length}
                      </span>
                    </td>
                    <td>
                      <span className="pill">{r.status}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!rows.length && !busy && (
            <div className="empty-state">Tidak ada data pada filter ini.</div>
          )}
        </div>
      </section>
    </div>
  );
}
