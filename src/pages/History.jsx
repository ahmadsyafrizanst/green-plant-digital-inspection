import { useEffect, useState } from "react";
import {
  Download,
  RefreshCw,
  Filter,
  Eye,
  EyeOff,
  Image,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  FileImage,
} from "lucide-react";

import { supabase } from "../lib/supabase";

export default function History() {
  const [rows, setRows] = useState([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState("");

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // Detail inspeksi
  const [expandedId, setExpandedId] = useState(null);

  // Signed URL foto
  const [photoUrls, setPhotoUrls] = useState({});
  const [photoLoading, setPhotoLoading] = useState({});

  /* =========================================================
     LOAD HISTORY
  ========================================================= */

  async function load() {
    setBusy(true);
    setErr("");

    let q = supabase
      .from("inspection_headers")
      .select(
        `
        id,
        operational_date,
        inspected_at,
        status,
        operator_note,

        checkpoints (
          checkpoint_code,
          checkpoint_name,
          inspection_areas (
            area_name
          )
        ),

        operator:profiles!inspection_headers_operator_id_fkey (
          full_name,
          employee_no
        ),

        reviewer:profiles!inspection_headers_reviewed_by_fkey (
          full_name
        ),

        teams (
          team_code,
          team_name
        ),

        shifts (
          shift_code,
          shift_name
        ),

        inspection_details (
          id,
          result,
          note,

          inspection_items (
            item_code,
            item_name
          ),

          inspection_photos (
            id,
            storage_path,
            original_file_name,
            mime_type,
            file_size_bytes
          )
        )
      `,
      )
      .order("inspected_at", { ascending: false })
      .limit(500);

    if (from) {
      q = q.gte("operational_date", from);
    }

    if (to) {
      q = q.lte("operational_date", to);
    }

    if (status) {
      q = q.eq("status", status);
    }

    const { data, error } = await q;

    if (error) {
      setErr(error.message);
    } else {
      setRows(data || []);
      setExpandedId(null);
    }

    setBusy(false);
  }

  useEffect(() => {
    load();
  }, []);

  /* =========================================================
     FOTO BUKTI - PRIVATE STORAGE
  ========================================================= */

  async function loadPhoto(path) {
    if (!path || photoUrls[path] || photoLoading[path]) {
      return;
    }

    try {
      setPhotoLoading((prev) => ({
        ...prev,
        [path]: true,
      }));

      const { data, error } = await supabase.storage
        .from("inspection-evidence")
        .createSignedUrl(path, 3600);

      if (error) throw error;

      setPhotoUrls((prev) => ({
        ...prev,
        [path]: data.signedUrl,
      }));
    } catch (error) {
      console.error("Gagal membuka foto:", error);

      setErr("Foto bukti tidak dapat dibuka: " + error.message);
    } finally {
      setPhotoLoading((prev) => ({
        ...prev,
        [path]: false,
      }));
    }
  }

  /* =========================================================
     TOGGLE DETAIL
  ========================================================= */

  function toggleDetail(id) {
    setExpandedId((prev) => (prev === id ? null : id));
  }

  /* =========================================================
     CSV EXPORT
  ========================================================= */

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
      "Detail Temuan",
    ];

    const lines = [
      header,
      ...rows.map((r) => {
        const d = r.inspection_details || [];

        const abnormalDescriptions = d
          .filter((x) => x.result === "abnormal")
          .map((x) => {
            const item = x.inspection_items?.item_name || "-";
            return `${item}: ${x.note || "-"}`;
          })
          .join(" | ");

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
          getStatusInfo(r.status).label,
          r.operator_note || "",
          abnormalDescriptions,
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
    const url = URL.createObjectURL(blob);

    a.href = url;
    a.download = "laporan-inspeksi.csv";
    a.click();

    URL.revokeObjectURL(url);
  }

  /* =========================================================
     FORMAT
  ========================================================= */

  function formatTime(value) {
    if (!value) return "-";

    return new Date(value).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      timeZone: "Asia/Jakarta",
    });
  }

  function abnormalCount(record) {
    return (record.inspection_details || []).filter(
      (x) => x.result === "abnormal",
    ).length;
  }

  function getStatusInfo(status) {
    const statuses = {
      submitted: {
        label: "Submitted",
        className: "history-status-submitted",
      },
      needs_follow_up: {
        label: "Perlu Tindak Lanjut",
        className: "history-status-follow-up",
      },
      reviewed: {
        label: "Reviewed",
        className: "history-status-reviewed",
      },
    };

    return (
      statuses[status] || {
        label: status || "-",
        className: "history-status-default",
      }
    );
  }

  /* =========================================================
     RENDER
  ========================================================= */

  return (
    <div className="page">
      {/* HEADER */}
      <div className="page-heading">
        <div>
          <span className="eyebrow">DATA & LAPORAN</span>
          <h1>Riwayat Inspeksi</h1>
          <p>
            Telusuri hasil inspeksi, temuan abnormal, foto bukti, dan ekspor
            laporan CSV.
          </p>
        </div>

        <button className="btn-secondary" onClick={csv} disabled={!rows.length}>
          <Download size={17} />
          Export CSV
        </button>
      </div>

      {/* FILTER */}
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

          <button
            className="btn-primary filter-button"
            onClick={load}
            disabled={busy}
          >
            {busy ? (
              <Loader2 size={16} className="history-spin" />
            ) : (
              <Filter size={16} />
            )}
            Terapkan
          </button>

          <button
            className="icon-button"
            onClick={load}
            disabled={busy}
            title="Refresh"
          >
            <RefreshCw size={16} className={busy ? "history-spin" : ""} />
          </button>
        </div>

        {err && <div className="alert danger">{err}</div>}

        {/* TABLE */}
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
                <th>Detail</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((r) => {
                const d = r.inspection_details || [];

                const normalCount = d.filter(
                  (x) => x.result === "normal",
                ).length;

                const abnormal = abnormalCount(r);

                const isExpanded = expandedId === r.id;

                return (
                  <>
                    {/* BARIS UTAMA */}
                    <tr key={r.id}>
                      <td>
                        {r.operational_date}

                        <small className="table-sub">
                          {formatTime(r.inspected_at)} WIB
                        </small>
                      </td>

                      <td>
                        <strong>{r.checkpoints?.checkpoint_code}</strong>

                        <small className="table-sub">
                          {r.checkpoints?.checkpoint_name}
                          {" · "}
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
                        {r.teams?.team_code || "-"}
                        {" / "}
                        {r.shifts?.shift_code || "-"}
                      </td>

                      <td>{normalCount}</td>

                      <td>
                        <span
                          className={abnormal > 0 ? "text-danger" : "text-good"}
                        >
                          {abnormal}
                        </span>
                      </td>

                      <td>
                        {(() => {
                          const statusInfo = getStatusInfo(r.status);

                          return (
                            <span
                              className={`history-status-pill ${statusInfo.className}`}
                            >
                              {statusInfo.label}
                            </span>
                          );
                        })()}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="history-detail-btn"
                          onClick={() => toggleDetail(r.id)}
                        >
                          {isExpanded ? (
                            <>
                              <EyeOff size={15} />
                              Tutup
                            </>
                          ) : (
                            <>
                              <Eye size={15} />
                              Detail
                            </>
                          )}
                        </button>
                      </td>
                    </tr>

                    {/* BARIS DETAIL */}
                    {isExpanded && (
                      <tr key={`${r.id}-detail`}>
                        <td colSpan={8}>
                          <div className="history-detail-panel">
                            <div className="history-detail-heading">
                              <div>
                                <span className="eyebrow">DETAIL INSPEKSI</span>

                                <h3>{r.checkpoints?.checkpoint_name}</h3>
                              </div>

                              {abnormal > 0 ? (
                                <span className="history-abnormal-badge">
                                  <AlertTriangle size={15} />
                                  {abnormal} Temuan Abnormal
                                </span>
                              ) : (
                                <span className="history-normal-badge">
                                  <CheckCircle2 size={15} />
                                  Tidak Ada Temuan
                                </span>
                              )}
                            </div>

                            {/* TEMUAN */}
                            <div className="history-findings">
                              <h4>
                                <AlertTriangle size={17} />
                                Daftar Temuan Abnormal
                              </h4>

                              {abnormal === 0 ? (
                                <div className="history-empty">
                                  <CheckCircle2 size={20} />

                                  <div>
                                    <strong>
                                      Tidak ditemukan kondisi abnormal
                                    </strong>

                                    <p>
                                      Operator telah menyelesaikan inspeksi
                                      tanpa mencatat temuan abnormal.
                                    </p>
                                  </div>
                                </div>
                              ) : (
                                d
                                  .filter(
                                    (detail) => detail.result === "abnormal",
                                  )
                                  .map((detail, index) => (
                                    <div
                                      className="history-finding-card"
                                      key={detail.id}
                                    >
                                      <div className="history-finding-top">
                                        <span className="history-finding-number">
                                          {index + 1}
                                        </span>

                                        <div>
                                          <strong>
                                            {detail.inspection_items?.item_code
                                              ? `${detail.inspection_items.item_code} - `
                                              : ""}
                                            {detail.inspection_items
                                              ?.item_name ||
                                              "Item tidak diketahui"}
                                          </strong>

                                          <small>Kondisi Abnormal</small>
                                        </div>
                                      </div>

                                      <div className="history-finding-description">
                                        <label>Deskripsi Temuan</label>

                                        <p>{detail.note || "-"}</p>
                                      </div>

                                      {/* FOTO */}
                                      {detail.inspection_photos?.length > 0 && (
                                        <div className="history-photos">
                                          <label>
                                            <Image size={15} />
                                            Foto Bukti
                                          </label>

                                          <div className="history-photo-grid">
                                            {detail.inspection_photos.map(
                                              (photo) => (
                                                <div
                                                  className="history-photo-item"
                                                  key={photo.id}
                                                >
                                                  {photoUrls[
                                                    photo.storage_path
                                                  ] ? (
                                                    <a
                                                      href={
                                                        photoUrls[
                                                          photo.storage_path
                                                        ]
                                                      }
                                                      target="_blank"
                                                      rel="noreferrer"
                                                      className="history-photo-link"
                                                    >
                                                      <img
                                                        src={
                                                          photoUrls[
                                                            photo.storage_path
                                                          ]
                                                        }
                                                        alt={
                                                          photo.original_file_name ||
                                                          "Foto bukti abnormal"
                                                        }
                                                      />
                                                      <span>
                                                        <Eye size={14} />
                                                        Buka foto
                                                      </span>
                                                    </a>
                                                  ) : (
                                                    <button
                                                      type="button"
                                                      className="history-photo-load"
                                                      onClick={() =>
                                                        loadPhoto(
                                                          photo.storage_path,
                                                        )
                                                      }
                                                      disabled={
                                                        photoLoading[
                                                          photo.storage_path
                                                        ]
                                                      }
                                                    >
                                                      {photoLoading[
                                                        photo.storage_path
                                                      ] ? (
                                                        <Loader2
                                                          size={22}
                                                          className="history-spin"
                                                        />
                                                      ) : (
                                                        <FileImage size={24} />
                                                      )}

                                                      <span>
                                                        {photoLoading[
                                                          photo.storage_path
                                                        ]
                                                          ? "Memuat foto..."
                                                          : "Lihat Foto Bukti"}
                                                      </span>
                                                    </button>
                                                  )}

                                                  <small>
                                                    {photo.original_file_name ||
                                                      "Foto inspeksi"}
                                                  </small>

                                                  {photo.file_size_bytes && (
                                                    <small>
                                                      {(
                                                        photo.file_size_bytes /
                                                        1024 /
                                                        1024
                                                      ).toFixed(2)}{" "}
                                                      MB
                                                    </small>
                                                  )}
                                                </div>
                                              ),
                                            )}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  ))
                              )}
                            </div>

                            {/* CATATAN OPERATOR */}
                            {r.operator_note && (
                              <div className="history-operator-note">
                                <strong>
                                  <FileImage size={16} />
                                  Catatan Operator
                                </strong>

                                <p>{r.operator_note}</p>
                              </div>
                            )}

                            {/* INFO TAMBAHAN */}
                            <div className="history-meta">
                              <div>
                                <small>Tim</small>
                                <strong>{r.teams?.team_name || "-"}</strong>
                              </div>

                              <div>
                                <small>Shift</small>
                                <strong>{r.shifts?.shift_name || "-"}</strong>
                              </div>

                              <div>
                                <small>Operator</small>
                                <strong>{r.operator?.full_name || "-"}</strong>
                              </div>

                              <div>
                                <small>Status</small>
                                <strong
                                  className={getStatusInfo(r.status).className}
                                >
                                  {getStatusInfo(r.status).label}
                                </strong>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>

          {!rows.length && !busy && (
            <div className="empty-state">Tidak ada data pada filter ini.</div>
          )}

          {busy && (
            <div className="history-loading">
              <Loader2 size={20} className="history-spin" />
              Memuat riwayat inspeksi...
            </div>
          )}
        </div>
      </section>

      {/* STYLE */}
      <style>{`
        .history-detail-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 7px 11px;
          border: 1px solid #c9dfcf;
          border-radius: 7px;
          background: #f2f8f3;
          color: #34764b;
          font-size: 12px;
          font-weight: 650;
          cursor: pointer;
          white-space: nowrap;
        }

        .history-detail-btn:hover {
          background: #e4f1e7;
        }

        .history-detail-panel {
          padding: 20px;
          background: #f8faf8;
          border: 1px solid #e2eae4;
          border-radius: 12px;
          min-width: 0;
        }

        .history-detail-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 22px;
        }

        .history-detail-heading h3 {
          margin: 5px 0 0;
          font-size: 17px;
          color: #294435;
        }

        .history-abnormal-badge,
        .history-normal-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 7px 11px;
          border-radius: 20px;
          font-size: 11px;
          font-weight: 700;
        }

        .history-abnormal-badge {
          background: #fff0ed;
          color: #c44b40;
        }

        .history-normal-badge {
          background: #eaf6ed;
          color: #398052;
        }

        .history-findings h4 {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 15px;
          font-size: 14px;
          color: #385744;
        }

        .history-finding-card {
          padding: 17px;
          margin-bottom: 13px;
          background: #fff;
          border: 1px solid #e5eae6;
          border-radius: 11px;
        }

        .history-finding-top {
          display: flex;
          align-items: center;
          gap: 11px;
        }

        .history-finding-number {
          width: 30px;
          height: 30px;
          display: grid;
          place-items: center;
          border-radius: 8px;
          background: #fff0ed;
          color: #c44b40;
          font-size: 12px;
          font-weight: 800;
          flex-shrink: 0;
        }

        .history-finding-top strong {
          display: block;
          color: #344a3b;
          font-size: 13px;
        }

        .history-finding-top small {
          display: block;
          margin-top: 4px;
          color: #c44b40;
          font-size: 11px;
        }

        .history-finding-description {
          margin-top: 17px;
        }

        .history-finding-description label,
        .history-photos > label {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-bottom: 7px;
          color: #7a897f;
          font-size: 11px;
          font-weight: 700;
        }

        .history-finding-description p {
          margin: 0;
          color: #48584e;
          font-size: 13px;
          line-height: 1.65;
          white-space: pre-wrap;
        }

        .history-photos {
          margin-top: 19px;
        }

        .history-photo-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 13px;
        }

        .history-photo-item {
          width: 180px;
          max-width: 100%;
          display: flex;
          flex-direction: column;
          gap: 5px;
        }

        .history-photo-link {
          display: block;
          position: relative;
          overflow: hidden;
          border-radius: 9px;
          border: 1px solid #dfe7e1;
          background: #f0f4f0;
        }

        .history-photo-link img {
          display: block;
          width: 100%;
          height: 135px;
          object-fit: cover;
        }

        .history-photo-link span {
          position: absolute;
          inset: auto 0 0;
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 5px;
          padding: 7px;
          color: white;
          background: rgba(25, 50, 34, .75);
          font-size: 11px;
        }

        .history-photo-load {
          width: 100%;
          height: 135px;
          border: 1px dashed #b9cbbd;
          border-radius: 9px;
          background: #f4f8f4;
          color: #477c56;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 9px;
          cursor: pointer;
          font-size: 11px;
        }

        .history-photo-load:hover {
          background: #eaf4ec;
        }

        .history-photo-item > small {
          color: #77867c;
          font-size: 10px;
          overflow-wrap: anywhere;
        }

        .history-empty {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 16px;
          border: 1px solid #d7e9db;
          border-radius: 10px;
          background: #f0f8f1;
          color: #398052;
        }

        .history-empty strong {
          font-size: 13px;
        }

        .history-empty p {
          margin: 4px 0 0;
          color: #718779;
          font-size: 11px;
        }

        .history-operator-note {
          margin-top: 18px;
          padding: 14px;
          border: 1px solid #e2e8e3;
          border-radius: 10px;
          background: #fff;
        }

        .history-operator-note strong {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #496653;
          font-size: 12px;
        }

        .history-operator-note p {
          margin: 8px 0 0;
          color: #647269;
          font-size: 12px;
          white-space: pre-wrap;
        }

        .history-meta {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
          margin-top: 18px;
          padding-top: 17px;
          border-top: 1px solid #e4eae5;
        }

        .history-meta div {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }

        .history-meta small {
          color: #87938b;
          font-size: 10px;
        }

        .history-meta strong {
          color: #405647;
          font-size: 12px;
        }

        .history-loading {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 22px;
          color: #718779;
          font-size: 12px;
        }

        .history-spin {
          animation: history-rotate 1s linear infinite;
        }

        /* =================================
          HISTORY STATUS BADGE
        ================================= */

        .history-status-pill {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 6px 11px;
            border-radius: 20px;
            font-size: 11px;
            font-weight: 700;
            white-space: nowrap;
        }

        .history-status-submitted {
            background: #dcfce7;
            color: #166534;
        }

        .history-status-follow-up {
            background: #fee2e2;
            color: #b91c1c;
        }

        .history-status-reviewed {
            background: #dbeafe;
            color: #1d4ed8;
        }

        .history-status-default {
            background: #f1f5f9;
            color: #475569;
        }

        @keyframes history-rotate {
          to { transform: rotate(360deg); }
        }

        @media (max-width: 768px) {
          .history-detail-panel {
            padding: 13px;
          }

          .history-meta {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .history-photo-item {
            width: 145px;
          }
        }

        @media (max-width: 480px) {
          .history-detail-heading {
            align-items: flex-start;
          }

          .history-photo-item {
            width: 100%;
          }

          .history-photo-link img,
          .history-photo-load {
            height: 180px;
          }
        }
      `}</style>
    </div>
  );
}
