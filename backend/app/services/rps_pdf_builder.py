"""Dedicated A4 Landscape pure-Python PDF 1.4 generator for PNL RPS documents.

Intentionally separate from backend/app/services/pdf_builder.py so existing
report PDF headers/layouts remain untouched per AGENTS.md.
"""

from __future__ import annotations

import unicodedata
from decimal import Decimal

from app.schemas.rps import RpsDocumentResponse

PAGE_W = 841.89
PAGE_H = 595.28
MARGIN_X = 28.0
MARGIN_TOP = 28.0
MARGIN_BOTTOM = 34.0
CONTENT_W = PAGE_W - (2 * MARGIN_X)

RGB_HEADER = "0.855 0.835 0.902"  # Soft PNL lilac header (#DAD5E6)
RGB_SUBHEADER = "0.961 0.941 0.878"  # Soft cream section strip (#F5F0E0)
RGB_TINT = "0.976 0.973 0.957"  # Warm light fill (#F9F8F4)
RGB_EXAM = "0.914 0.902 0.945"  # Highlight strip for UTS / UAS
RGB_WHITE = "1.000 1.000 1.000"
RGB_BORDER = "0.240 0.270 0.290"
RGB_INK = "0.082 0.145 0.165"
RGB_MUTED = "0.350 0.420 0.440"


def _escape_pdf(text: str) -> bytes:
    cleaned = " ".join(str(text or "").splitlines()).strip()
    cleaned = (
        cleaned.replace("\u2013", "-")
        .replace("\u2014", "-")
        .replace("\u2192", "->")
        .replace("\u2265", ">=")
        .replace("\u2264", "<=")
    )
    out = bytearray()
    for ch in cleaned:
        try:
            encoded = ch.encode("cp1252")
        except UnicodeEncodeError:
            encoded = unicodedata.normalize("NFKD", ch).encode("cp1252", errors="replace")
        for b in encoded:
            if b in (0x5C, 0x28, 0x29):
                out.append(0x5C)
            out.append(b)
    return bytes(out)


def _lit(text: str) -> str:
    return "(" + _escape_pdf(text).decode("latin1") + ")"


def _wrap(text: str, width: float, font_size: float) -> list[str]:
    if not text:
        return [""]
    max_chars = max(4, int(width / max(font_size * 0.50, 1.0)))
    lines: list[str] = []
    for raw_para in str(text).splitlines():
        para = " ".join(raw_para.split())
        if not para:
            lines.append("")
            continue
        cur = ""
        for word in para.split(" "):
            while len(word) > max_chars:
                if cur:
                    lines.append(cur)
                    cur = ""
                lines.append(word[: max_chars - 1] + "-")
                word = word[max_chars - 1 :]
            cand = f"{cur} {word}".strip() if cur else word
            if len(cand) <= max_chars:
                cur = cand
            else:
                lines.append(cur)
                cur = word
        if cur:
            lines.append(cur)
    return lines or [""]


def _fmt_pct(value: Decimal) -> str:
    val = Decimal(value).quantize(Decimal("0.01"))
    if val == val.to_integral_value():
        return f"{int(val)}%"
    return f"{val:.2f}".replace(".", ",") + "%"


def _fmt_date(value) -> str:
    if value is None:
        return "-"
    months = [
        "",
        "Januari",
        "Februari",
        "Maret",
        "April",
        "Mei",
        "Juni",
        "Juli",
        "Agustus",
        "September",
        "Oktober",
        "November",
        "Desember",
    ]
    return f"{value.day} {months[value.month]} {value.year}"


class _LandscapeCanvas:
    def __init__(self, footer_left: str):
        self.footer_left = footer_left
        self.pages: list[list[str]] = []
        self.cursor_y = PAGE_H - MARGIN_TOP
        self.new_page()

    def new_page(self) -> None:
        self.pages.append([])
        self.cursor_y = PAGE_H - MARGIN_TOP

    @property
    def ops(self) -> list[str]:
        return self.pages[-1]

    def ensure_space(self, needed: float, on_new_page=None) -> None:
        if self.cursor_y - needed < MARGIN_BOTTOM:
            self.new_page()
            if on_new_page:
                on_new_page()

    def rect(self, x: float, y: float, w: float, h: float, *, fill: str | None = None) -> None:
        if fill:
            self.ops.append(f"{fill} rg {x:.2f} {y:.2f} {w:.2f} {h:.2f} re f")
        self.ops.append(f"{RGB_BORDER} RG 0.55 w {x:.2f} {y:.2f} {w:.2f} {h:.2f} re S")

    def text_lines(
        self,
        lines: list[str],
        x: float,
        top_y: float,
        w: float,
        *,
        font: str = "F1",
        size: float = 8.0,
        leading: float = 10.5,
        align: str = "left",
        color: str = RGB_INK,
        pad_x: float = 5.0,
        pad_top: float = 4.0,
    ) -> None:
        y = top_y - pad_top - size + 1.5
        for line in lines:
            if line:
                approx_w = len(line) * size * 0.46
                if align == "center":
                    tx = x + max(pad_x, (w - approx_w) / 2.0)
                elif align == "right":
                    tx = x + max(pad_x, w - pad_x - approx_w)
                else:
                    tx = x + pad_x
                self.ops.append(
                    f"BT /{font} {size:.2f} Tf {color} rg 1 0 0 1 {tx:.2f} {y:.2f} Tm {_lit(line)} Tj ET"
                )
            y -= leading

    def draw_row(
        self,
        cells: list[dict],
        *,
        min_height: float = 18.0,
        on_new_page=None,
    ) -> None:
        """Draw a single table row; cells carry width, text, font, size, fill, align."""
        prepared = []
        max_h = min_height
        for cell in cells:
            size = cell.get("size", 8.0)
            leading = cell.get("leading", size + 2.6)
            pad_x = cell.get("pad_x", 5.0)
            pad_y = cell.get("pad_y", 4.0)
            lines = _wrap(cell.get("text", ""), cell["width"] - 2 * pad_x, size)
            cell_h = max(min_height, len(lines) * leading + 2 * pad_y)
            if cell_h > max_h:
                max_h = cell_h
            prepared.append((cell, lines, size, leading, pad_x, pad_y))

        self.ensure_space(max_h, on_new_page=on_new_page)
        top_y = self.cursor_y
        bottom_y = top_y - max_h
        cur_x = MARGIN_X
        for cell, lines, size, leading, pad_x, pad_y in prepared:
            w = cell["width"]
            self.rect(cur_x, bottom_y, w, max_h, fill=cell.get("fill", RGB_WHITE))
            self.text_lines(
                lines,
                cur_x,
                top_y,
                w,
                font=cell.get("font", "F1"),
                size=size,
                leading=leading,
                align=cell.get("align", "left"),
                color=cell.get("color", RGB_INK),
                pad_x=pad_x,
                pad_top=pad_y,
            )
            cur_x += w
        self.cursor_y = bottom_y

    def finalize(self) -> bytes:
        total_pages = len(self.pages)
        for idx, page_ops in enumerate(self.pages, start=1):
            fy = 16.0
            page_ops.append(
                f"BT /F1 7.50 Tf {RGB_MUTED} rg 1 0 0 1 {MARGIN_X:.2f} {fy:.2f} Tm "
                f"{_lit(self.footer_left)} Tj ET"
            )
            right_lbl = f"Halaman {idx} / {total_pages}"
            rx = PAGE_W - MARGIN_X - (len(right_lbl) * 4.0)
            page_ops.append(
                f"BT /F1 7.50 Tf {RGB_MUTED} rg 1 0 0 1 {rx:.2f} {fy:.2f} Tm "
                f"{_lit(right_lbl)} Tj ET"
            )

        objects: list[bytes] = []

        def add_obj(body: bytes) -> int:
            objects.append(body)
            return len(objects)

        catalog_id = add_obj(b"")
        pages_id = add_obj(b"")
        f1_id = add_obj(
            b"<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>"
        )
        f2_id = add_obj(
            b"<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>"
        )

        page_ids: list[int] = []
        for page_ops in self.pages:
            stream = ("\n".join(page_ops) + "\n").encode("latin1")
            content_id = add_obj(
                f"<< /Length {len(stream)} >>\nstream\n".encode("ascii") + stream + b"endstream"
            )
            pid = add_obj(
                (
                    f"<< /Type /Page /Parent {pages_id} 0 R "
                    f"/MediaBox [0 0 {PAGE_W:.2f} {PAGE_H:.2f}] "
                    f"/Resources << /Font << /F1 {f1_id} 0 R /F2 {f2_id} 0 R >> >> "
                    f"/Contents {content_id} 0 R >>"
                ).encode("ascii")
            )
            page_ids.append(pid)

        kids = " ".join(f"{pid} 0 R" for pid in page_ids)
        objects[pages_id - 1] = (
            f"<< /Type /Pages /Kids [{kids}] /Count {len(page_ids)} >>"
        ).encode("ascii")
        objects[catalog_id - 1] = f"<< /Type /Catalog /Pages {pages_id} 0 R >>".encode("ascii")

        pdf = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        offsets = [0]
        for idx, body in enumerate(objects, start=1):
            offsets.append(len(pdf))
            pdf.extend(f"{idx} 0 obj\n".encode("ascii"))
            pdf.extend(body)
            pdf.extend(b"\nendobj\n")

        xref_offset = len(pdf)
        pdf.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
        pdf.extend(b"0000000000 65535 f \n")
        for off in offsets[1:]:
            pdf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
        pdf.extend(
            (
                f"trailer\n<< /Size {len(objects) + 1} /Root {catalog_id} 0 R >>\n"
                f"startxref\n{xref_offset}\n%%EOF\n"
            ).encode("ascii")
        )
        return bytes(pdf)


def build_rps_pdf(rps: RpsDocumentResponse) -> bytes:
    """Render an official PNL A4 Landscape RPS PDF from an RpsDocumentResponse."""
    footer_text = (
        f"Dokumen RPS - {rps.kode_mk} {rps.nama_mk} | "
        f"{rps.tahun_akademik} {rps.semester_periode} | Status: {rps.status_rps}"
    )
    canvas = _LandscapeCanvas(footer_text)

    # 1. Kop Institusi + Kode Dokumen
    kop_left_w = CONTENT_W * 0.72
    kop_right_w = CONTENT_W - kop_left_w
    canvas.draw_row(
        [
            {
                "width": kop_left_w,
                "text": (
                    "POLITEKNIK NEGERI LHOKSEUMAWE\n"
                    "JURUSAN TEKNOLOGI INFORMASI DAN KOMPUTER\n"
                    f"PROGRAM STUDI {rps.prodi_jenjang.upper()} {rps.prodi_nama.upper()}"
                ),
                "font": "F2",
                "size": 9.5,
                "leading": 12.5,
                "fill": RGB_HEADER,
                "pad_y": 6.0,
            },
            {
                "width": kop_right_w,
                "text": f"Kode Dokumen\n{rps.kode_dokumen or '-'}",
                "font": "F2",
                "size": 8.5,
                "leading": 12.0,
                "align": "center",
                "fill": RGB_HEADER,
                "pad_y": 6.0,
            },
        ],
        min_height=42.0,
    )

    # Judul RPS Strip
    canvas.draw_row(
        [
            {
                "width": CONTENT_W,
                "text": f"RENCANA PEMBELAJARAN SEMESTER (RPS) - {rps.jenis_mk.upper()}",
                "font": "F2",
                "size": 9.0,
                "align": "center",
                "fill": RGB_SUBHEADER,
                "pad_y": 4.0,
            }
        ],
        min_height=18.0,
    )

    # 2. Identitas MK (6 kolom)
    id_cols = [
        CONTENT_W * 0.24,
        CONTENT_W * 0.12,
        CONTENT_W * 0.18,
        CONTENT_W * 0.14,
        CONTENT_W * 0.12,
        CONTENT_W * 0.20,
    ]
    canvas.draw_row(
        [
            {
                "width": id_cols[0],
                "text": "MATA KULIAH (MK)",
                "font": "F2",
                "size": 7.5,
                "align": "center",
                "fill": RGB_TINT,
            },
            {
                "width": id_cols[1],
                "text": "KODE MK",
                "font": "F2",
                "size": 7.5,
                "align": "center",
                "fill": RGB_TINT,
            },
            {
                "width": id_cols[2],
                "text": "RUMPUN MK (RMK)",
                "font": "F2",
                "size": 7.5,
                "align": "center",
                "fill": RGB_TINT,
            },
            {
                "width": id_cols[3],
                "text": "BOBOT (SKS)",
                "font": "F2",
                "size": 7.5,
                "align": "center",
                "fill": RGB_TINT,
            },
            {
                "width": id_cols[4],
                "text": "SEMESTER",
                "font": "F2",
                "size": 7.5,
                "align": "center",
                "fill": RGB_TINT,
            },
            {
                "width": id_cols[5],
                "text": "TANGGAL PENYUSUNAN",
                "font": "F2",
                "size": 7.5,
                "align": "center",
                "fill": RGB_TINT,
            },
        ],
        min_height=18.0,
    )
    sks_text = (
        f"{rps.sks} SKS ({rps.jam_per_minggu} jam/mg)" if rps.jam_per_minggu else f"{rps.sks} SKS"
    )
    canvas.draw_row(
        [
            {
                "width": id_cols[0],
                "text": rps.nama_mk,
                "font": "F2",
                "size": 8.0,
                "align": "center",
            },
            {
                "width": id_cols[1],
                "text": rps.kode_mk,
                "font": "F1",
                "size": 8.0,
                "align": "center",
            },
            {
                "width": id_cols[2],
                "text": rps.rumpun_mk or "-",
                "font": "F1",
                "size": 8.0,
                "align": "center",
            },
            {"width": id_cols[3], "text": sks_text, "font": "F1", "size": 8.0, "align": "center"},
            {
                "width": id_cols[4],
                "text": f"Semester {rps.semester_mk}",
                "font": "F1",
                "size": 8.0,
                "align": "center",
            },
            {
                "width": id_cols[5],
                "text": _fmt_date(rps.tanggal_penyusunan),
                "font": "F1",
                "size": 8.0,
                "align": "center",
            },
        ],
        min_height=22.0,
    )

    # 3. Blok OTORISASI
    ot_left = CONTENT_W * 0.16
    ot_each = (CONTENT_W - ot_left) / 3.0
    canvas.draw_row(
        [
            {
                "width": ot_left,
                "text": "OTORISASI",
                "font": "F2",
                "size": 8.0,
                "align": "center",
                "fill": RGB_TINT,
            },
            {
                "width": ot_each,
                "text": "Dosen Pengembang RPS",
                "font": "F2",
                "size": 7.5,
                "align": "center",
                "fill": RGB_TINT,
            },
            {
                "width": ot_each,
                "text": "Ketua RMK",
                "font": "F2",
                "size": 7.5,
                "align": "center",
                "fill": RGB_TINT,
            },
            {
                "width": ot_each,
                "text": "Ketua Prodi",
                "font": "F2",
                "size": 7.5,
                "align": "center",
                "fill": RGB_TINT,
            },
        ],
        min_height=18.0,
    )
    kaprodi_val = rps.ketua_prodi_nama or "-"
    if rps.status_rps == "Disahkan" and rps.disahkan_pada:
        kaprodi_val = f"{kaprodi_val}\n(Disahkan: {_fmt_date(rps.disahkan_pada.date())})"
    canvas.draw_row(
        [
            {
                "width": ot_left,
                "text": f"Status: {rps.status_rps}",
                "font": "F1",
                "size": 7.5,
                "align": "center",
                "fill": RGB_WHITE,
            },
            {
                "width": ot_each,
                "text": rps.dosen_nama,
                "font": "F1",
                "size": 8.0,
                "align": "center",
            },
            {
                "width": ot_each,
                "text": rps.ketua_rmk_nama or "-",
                "font": "F1",
                "size": 8.0,
                "align": "center",
            },
            {"width": ot_each, "text": kaprodi_val, "font": "F1", "size": 8.0, "align": "center"},
        ],
        min_height=24.0,
    )

    # 4. Capaian Pembelajaran (CPL, CPMK, Sub-CPMK)
    lbl_w = CONTENT_W * 0.16
    code_w = CONTENT_W * 0.12
    desc_w = CONTENT_W - lbl_w - code_w

    canvas.draw_row(
        [
            {
                "width": lbl_w,
                "text": "Capaian Pembelajaran (CP)",
                "font": "F2",
                "size": 8.0,
                "align": "center",
                "fill": RGB_TINT,
            },
            {
                "width": code_w + desc_w,
                "text": "CPL-Prodi yang dibebankan kepada MK",
                "font": "F2",
                "size": 8.0,
                "align": "center",
                "fill": RGB_SUBHEADER,
            },
        ],
        min_height=18.0,
    )
    if rps.cpl_dibebankan:
        for cpl in rps.cpl_dibebankan:
            canvas.draw_row(
                [
                    {"width": lbl_w, "text": "", "fill": RGB_TINT},
                    {
                        "width": code_w,
                        "text": f"{cpl.kode_cpl} ({cpl.kategori})",
                        "font": "F2",
                        "size": 7.5,
                        "align": "center",
                    },
                    {"width": desc_w, "text": cpl.deskripsi, "font": "F1", "size": 7.8},
                ],
                min_height=18.0,
            )
    else:
        canvas.draw_row(
            [
                {"width": lbl_w, "text": "", "fill": RGB_TINT},
                {
                    "width": code_w + desc_w,
                    "text": "Belum ada CPL yang dibebankan pada MK ini.",
                    "size": 7.8,
                    "color": RGB_MUTED,
                },
            ],
            min_height=18.0,
        )

    canvas.draw_row(
        [
            {"width": lbl_w, "text": "", "fill": RGB_TINT},
            {
                "width": code_w + desc_w,
                "text": "Capaian Pembelajaran Mata Kuliah (CPMK)",
                "font": "F2",
                "size": 8.0,
                "align": "center",
                "fill": RGB_SUBHEADER,
            },
        ],
        min_height=18.0,
    )
    if rps.cpmk:
        for cpmk in rps.cpmk:
            cpl_suffix = f" [CPL: {', '.join(cpmk.kode_cpl_list)}]" if cpmk.kode_cpl_list else ""
            canvas.draw_row(
                [
                    {"width": lbl_w, "text": "", "fill": RGB_TINT},
                    {
                        "width": code_w,
                        "text": cpmk.kode_cpmk,
                        "font": "F2",
                        "size": 7.5,
                        "align": "center",
                    },
                    {
                        "width": desc_w,
                        "text": f"{cpmk.deskripsi}{cpl_suffix}",
                        "font": "F1",
                        "size": 7.8,
                    },
                ],
                min_height=18.0,
            )
    else:
        canvas.draw_row(
            [
                {"width": lbl_w, "text": "", "fill": RGB_TINT},
                {
                    "width": code_w + desc_w,
                    "text": "Belum ada CPMK yang disusun.",
                    "size": 7.8,
                    "color": RGB_MUTED,
                },
            ],
            min_height=18.0,
        )

    canvas.draw_row(
        [
            {"width": lbl_w, "text": "", "fill": RGB_TINT},
            {
                "width": code_w + desc_w,
                "text": "Kemampuan akhir tiap tahapan belajar (Sub-CPMK)",
                "font": "F2",
                "size": 8.0,
                "align": "center",
                "fill": RGB_SUBHEADER,
            },
        ],
        min_height=18.0,
    )
    if rps.sub_cpmk_tersedia:
        for sub in rps.sub_cpmk_tersedia:
            canvas.draw_row(
                [
                    {"width": lbl_w, "text": "", "fill": RGB_TINT},
                    {
                        "width": code_w,
                        "text": sub.kode_sub,
                        "font": "F2",
                        "size": 7.5,
                        "align": "center",
                    },
                    {
                        "width": desc_w,
                        "text": f"{sub.deskripsi} ({sub.kode_cpmk})",
                        "font": "F1",
                        "size": 7.8,
                    },
                ],
                min_height=18.0,
            )
    else:
        canvas.draw_row(
            [
                {"width": lbl_w, "text": "", "fill": RGB_TINT},
                {
                    "width": code_w + desc_w,
                    "text": "Belum ada Sub-CPMK yang disusun.",
                    "size": 7.8,
                    "color": RGB_MUTED,
                },
            ],
            min_height=18.0,
        )

    # 5. Deskripsi Singkat, Bahan Kajian, Pustaka, Dosen Pengampu, MK Syarat
    info_val_w = CONTENT_W - lbl_w
    bahan_text = (
        "\n".join(f"{idx}. {item}" for idx, item in enumerate(rps.bahan_kajian, start=1))
        if rps.bahan_kajian
        else "-"
    )
    utama_text = (
        "\n".join(f"{idx}. {item}" for idx, item in enumerate(rps.pustaka_utama, start=1))
        if rps.pustaka_utama
        else "-"
    )
    pendukung_text = (
        "\n".join(f"{idx}. {item}" for idx, item in enumerate(rps.pustaka_pendukung, start=1))
        if rps.pustaka_pendukung
        else "-"
    )
    kelas_str = ", ".join(k.label for k in rps.kelas_pengguna)
    dosen_line = f"{rps.dosen_nama} (Kelas: {kelas_str})" if kelas_str else rps.dosen_nama

    for label, value in [
        ("Deskripsi Singkat Mata Kuliah", rps.deskripsi_singkat or "-"),
        ("Bahan Kajian: Materi Pembelajaran", bahan_text),
        ("Pustaka Utama", utama_text),
        ("Pustaka Pendukung", pendukung_text),
        ("Dosen Pengampu", dosen_line),
        ("Mata Kuliah Syarat", rps.mata_kuliah_syarat or "-"),
    ]:
        canvas.draw_row(
            [
                {"width": lbl_w, "text": label, "font": "F2", "size": 7.8, "fill": RGB_TINT},
                {"width": info_val_w, "text": value, "font": "F1", "size": 7.8},
            ],
            min_height=20.0,
        )

    # 6. Matriks Rencana Pembelajaran Mingguan (8 Kolom sesuai hal. 100-104 PDF)
    canvas.cursor_y -= 10.0
    col_w = [40.0, 126.0, 138.0, 88.0, 122.0, 94.0, 124.0, CONTENT_W - 732.0]

    def draw_weekly_header() -> None:
        canvas.draw_row(
            [
                {
                    "width": col_w[0],
                    "text": "Mg Ke-",
                    "font": "F2",
                    "size": 7.3,
                    "align": "center",
                    "fill": RGB_HEADER,
                },
                {
                    "width": col_w[1],
                    "text": "Kemampuan Akhir Tiap Tahapan Belajar (Sub-CPMK)",
                    "font": "F2",
                    "size": 7.3,
                    "align": "center",
                    "fill": RGB_HEADER,
                },
                {
                    "width": col_w[2] + col_w[3],
                    "text": "Penilaian (Indikator | Kriteria & Bentuk)",
                    "font": "F2",
                    "size": 7.3,
                    "align": "center",
                    "fill": RGB_HEADER,
                },
                {
                    "width": col_w[4] + col_w[5],
                    "text": "Bentuk, Metode Pembelajaran, Penugasan & Estimasi Waktu",
                    "font": "F2",
                    "size": 7.3,
                    "align": "center",
                    "fill": RGB_HEADER,
                },
                {
                    "width": col_w[6],
                    "text": "Materi Pembelajaran [Pustaka]",
                    "font": "F2",
                    "size": 7.3,
                    "align": "center",
                    "fill": RGB_HEADER,
                },
                {
                    "width": col_w[7],
                    "text": "Bobot (%)",
                    "font": "F2",
                    "size": 7.3,
                    "align": "center",
                    "fill": RGB_HEADER,
                },
            ],
            min_height=22.0,
        )
        canvas.draw_row(
            [
                {
                    "width": col_w[0],
                    "text": "(1)",
                    "font": "F2",
                    "size": 7.2,
                    "align": "center",
                    "fill": RGB_SUBHEADER,
                },
                {
                    "width": col_w[1],
                    "text": "(2)",
                    "font": "F2",
                    "size": 7.2,
                    "align": "center",
                    "fill": RGB_SUBHEADER,
                },
                {
                    "width": col_w[2],
                    "text": "Indikator (3)",
                    "font": "F2",
                    "size": 7.2,
                    "align": "center",
                    "fill": RGB_SUBHEADER,
                },
                {
                    "width": col_w[3],
                    "text": "Kriteria & Bentuk (4)",
                    "font": "F2",
                    "size": 7.2,
                    "align": "center",
                    "fill": RGB_SUBHEADER,
                },
                {
                    "width": col_w[4],
                    "text": "Luring / Pengalaman (5)",
                    "font": "F2",
                    "size": 7.2,
                    "align": "center",
                    "fill": RGB_SUBHEADER,
                },
                {
                    "width": col_w[5],
                    "text": "Media / Daring (6)",
                    "font": "F2",
                    "size": 7.2,
                    "align": "center",
                    "fill": RGB_SUBHEADER,
                },
                {
                    "width": col_w[6],
                    "text": "(7)",
                    "font": "F2",
                    "size": 7.2,
                    "align": "center",
                    "fill": RGB_SUBHEADER,
                },
                {
                    "width": col_w[7],
                    "text": "(8)",
                    "font": "F2",
                    "size": 7.2,
                    "align": "center",
                    "fill": RGB_SUBHEADER,
                },
            ],
            min_height=16.0,
        )

    canvas.ensure_space(64.0)
    draw_weekly_header()

    if rps.pertemuan:
        for row in rps.pertemuan:
            if row.tipe_pertemuan in ("UTS", "UAS"):
                canvas.draw_row(
                    [
                        {
                            "width": col_w[0],
                            "text": row.minggu_label,
                            "font": "F2",
                            "size": 7.8,
                            "align": "center",
                            "fill": RGB_EXAM,
                        },
                        {
                            "width": sum(col_w[1:7]),
                            "text": row.kemampuan_akhir_tampil,
                            "font": "F2",
                            "size": 8.0,
                            "align": "center",
                            "fill": RGB_EXAM,
                        },
                        {
                            "width": col_w[7],
                            "text": _fmt_pct(row.bobot_penilaian),
                            "font": "F2",
                            "size": 7.8,
                            "align": "center",
                            "fill": RGB_EXAM,
                        },
                    ],
                    min_height=20.0,
                    on_new_page=draw_weekly_header,
                )
                continue

            sub_prefix = f"[{row.kode_sub}] " if row.kode_sub else ""
            ind_text = "\n".join(row.indikator) if row.indikator else "-"
            luring_parts: list[str] = []
            if row.metode_scl:
                luring_parts.append(f"Metode: {', '.join(row.metode_scl)}")
            if row.pengalaman_belajar_luring:
                luring_parts.append(row.pengalaman_belajar_luring)
            if row.estimasi_waktu:
                luring_parts.append(f"[{row.estimasi_waktu}]")
            luring_text = "\n".join(luring_parts) if luring_parts else "-"

            canvas.draw_row(
                [
                    {
                        "width": col_w[0],
                        "text": row.minggu_label,
                        "font": "F2",
                        "size": 7.6,
                        "align": "center",
                    },
                    {
                        "width": col_w[1],
                        "text": f"{sub_prefix}{row.kemampuan_akhir_tampil or '-'}",
                        "size": 7.5,
                    },
                    {"width": col_w[2], "text": ind_text, "size": 7.4},
                    {"width": col_w[3], "text": row.kriteria_bentuk or "-", "size": 7.4},
                    {"width": col_w[4], "text": luring_text, "size": 7.4},
                    {"width": col_w[5], "text": row.media_daring or "-", "size": 7.4},
                    {"width": col_w[6], "text": row.materi_pembelajaran or "-", "size": 7.4},
                    {
                        "width": col_w[7],
                        "text": _fmt_pct(row.bobot_penilaian),
                        "font": "F2",
                        "size": 7.6,
                        "align": "center",
                    },
                ],
                min_height=24.0,
                on_new_page=draw_weekly_header,
            )
    else:
        canvas.draw_row(
            [
                {
                    "width": CONTENT_W,
                    "text": "Belum ada jadwal pertemuan mingguan yang tersimpan.",
                    "align": "center",
                    "size": 8.0,
                    "color": RGB_MUTED,
                }
            ],
            min_height=22.0,
            on_new_page=draw_weekly_header,
        )

    # Baris Total Bobot
    canvas.draw_row(
        [
            {
                "width": sum(col_w[:7]),
                "text": "Total Bobot Penilaian RPS (Sinkron Otomatis OBE)",
                "font": "F2",
                "size": 7.8,
                "align": "right",
                "fill": RGB_TINT,
            },
            {
                "width": col_w[7],
                "text": _fmt_pct(rps.total_bobot_pertemuan),
                "font": "F2",
                "size": 8.0,
                "align": "center",
                "fill": RGB_SUBHEADER,
            },
        ],
        min_height=20.0,
        on_new_page=draw_weekly_header,
    )

    return canvas.finalize()
