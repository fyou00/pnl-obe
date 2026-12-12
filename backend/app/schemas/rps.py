"""Pydantic v2 schemas for RPS (Rencana Pembelajaran Semester) matching PNL TI 2024."""

from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.curriculum import Payload

JenisMK = Literal["Teori", "Praktek", "Teori & Praktek"]
StatusRPS = Literal["Draft", "Diajukan", "Perlu Revisi", "Disahkan"]
TipePertemuan = Literal["Reguler", "UTS", "UAS"]
AksiTinjauRPS = Literal["sahkan", "minta_revisi"]

SCL_METHODS: tuple[str, ...] = (
    "Small Group Discussion",
    "Role-Play & Simulation",
    "Discovery Learning",
    "Self-Directed Learning",
    "Cooperative Learning",
    "Collaborative Learning",
    "Contextual Instruction",
    "Project Based Learning",
    "Problem Based Learning",
    "Inquiry Based Learning",
)


def _clean_optional_text(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None


def _clean_string_list(values: list[str] | None) -> list[str]:
    if not values:
        return []
    return [item.strip() for item in values if isinstance(item, str) and item.strip()]


class RpsPertemuanInput(Payload):
    minggu_mulai: int = Field(ge=1, le=16, strict=True)
    minggu_selesai: int = Field(ge=1, le=16, strict=True)
    tipe_pertemuan: TipePertemuan = "Reguler"
    sub_cpmk_id: UUID | None = None
    kemampuan_akhir: str | None = None
    indikator: list[str] = Field(default_factory=list, max_length=30)
    kriteria_bentuk: str | None = None
    metode_scl: list[str] = Field(default_factory=list, max_length=15)
    pengalaman_belajar_luring: str | None = None
    estimasi_waktu: str | None = Field(default=None, max_length=80)
    media_daring: str | None = None
    materi_pembelajaran: str | None = None

    @field_validator(
        "kemampuan_akhir",
        "kriteria_bentuk",
        "pengalaman_belajar_luring",
        "estimasi_waktu",
        "media_daring",
        "materi_pembelajaran",
    )
    @classmethod
    def strip_text(cls, value: str | None) -> str | None:
        return _clean_optional_text(value)

    @field_validator("indikator", "metode_scl")
    @classmethod
    def clean_list(cls, value: list[str]) -> list[str]:
        return _clean_string_list(value)

    @model_validator(mode="after")
    def validate_range(self):
        if self.minggu_selesai < self.minggu_mulai:
            raise ValueError("minggu_selesai tidak boleh lebih kecil dari minggu_mulai")
        return self


class RpsDocumentUpsert(Payload):
    kode_dokumen: str | None = Field(default=None, max_length=50)
    rumpun_mk: str | None = Field(default=None, max_length=100)
    jenis_mk: JenisMK = "Teori"
    tanggal_penyusunan: date | None = None
    ketua_rmk_nama: str | None = Field(default=None, max_length=120)
    ketua_prodi_nama: str | None = Field(default=None, max_length=120)
    deskripsi_singkat: str | None = None
    bahan_kajian: list[str] = Field(default_factory=list, max_length=50)
    pustaka_utama: list[str] = Field(default_factory=list, max_length=50)
    pustaka_pendukung: list[str] = Field(default_factory=list, max_length=50)
    mata_kuliah_syarat: str | None = None
    pertemuan: list[RpsPertemuanInput] = Field(default_factory=list, max_length=16)

    @field_validator(
        "kode_dokumen",
        "rumpun_mk",
        "ketua_rmk_nama",
        "ketua_prodi_nama",
        "deskripsi_singkat",
        "mata_kuliah_syarat",
    )
    @classmethod
    def strip_text(cls, value: str | None) -> str | None:
        return _clean_optional_text(value)

    @field_validator("bahan_kajian", "pustaka_utama", "pustaka_pendukung")
    @classmethod
    def clean_lists(cls, value: list[str]) -> list[str]:
        return _clean_string_list(value)

    @model_validator(mode="after")
    def validate_meetings(self):
        occupied: set[int] = set()
        uts_count = 0
        uas_count = 0
        for row in self.pertemuan:
            if row.tipe_pertemuan == "UTS":
                uts_count += 1
            elif row.tipe_pertemuan == "UAS":
                uas_count += 1
            for week in range(row.minggu_mulai, row.minggu_selesai + 1):
                if week in occupied:
                    raise ValueError(f"Minggu ke-{week} tumpang tindih pada jadwal pertemuan RPS")
                occupied.add(week)
        if uts_count > 1:
            raise ValueError(
                "Jadwal RPS maksimal memiliki satu baris Evaluasi Tengah Semester (UTS)"
            )
        if uas_count > 1:
            raise ValueError(
                "Jadwal RPS maksimal memiliki satu baris Evaluasi Akhir Semester (UAS)"
            )
        return self


class RpsReviewAction(Payload):
    aksi: AksiTinjauRPS
    catatan_revisi: str | None = Field(default=None, max_length=1000)

    @field_validator("catatan_revisi")
    @classmethod
    def strip_note(cls, value: str | None) -> str | None:
        return _clean_optional_text(value)

    @model_validator(mode="after")
    def require_note_on_revision(self):
        if self.aksi == "minta_revisi" and not self.catatan_revisi:
            raise ValueError("Catatan revisi wajib diisi saat mengembalikan RPS ke dosen")
        return self


class RpsCplItem(BaseModel):
    id: UUID
    kode_cpl: str
    kategori: str
    deskripsi: str
    urutan_rps: int | None


class RpsSubCpmkItem(BaseModel):
    id: UUID
    cpmk_id: UUID
    kode_cpmk: str
    kode_sub: str
    deskripsi: str
    bobot_reguler: Decimal
    bobot_total: Decimal


class RpsCpmkItem(BaseModel):
    id: UUID
    kode_cpmk: str
    deskripsi: str
    cpl_ids: list[UUID]
    kode_cpl_list: list[str]
    sub_cpmk: list[RpsSubCpmkItem]


class RpsPertemuanView(BaseModel):
    id: UUID | None = None
    urutan: int
    minggu_mulai: int
    minggu_selesai: int
    minggu_label: str
    tipe_pertemuan: TipePertemuan
    sub_cpmk_id: UUID | None
    kode_sub: str | None
    kode_cpmk: str | None
    kemampuan_akhir: str | None
    kemampuan_akhir_tampil: str
    indikator: list[str]
    kriteria_bentuk: str | None
    metode_scl: list[str]
    pengalaman_belajar_luring: str | None
    estimasi_waktu: str | None
    media_daring: str | None
    materi_pembelajaran: str | None
    bobot_penilaian: Decimal


class RpsKelasInfo(BaseModel):
    kelas_mk_id: UUID
    label: str
    semester_studi: int


class RpsDocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID | None = None
    tersimpan: bool
    rancangan_id: UUID
    periode_id: UUID
    tahun_akademik: str
    semester_periode: str
    status_periode: str
    kurikulum_id: UUID
    kode_kurikulum: str
    nama_kurikulum: str
    kurikulum_mk_id: UUID
    prodi_kode: str
    prodi_nama: str
    prodi_jenjang: str
    kode_mk: str
    nama_mk: str
    sks: int
    jam_per_minggu: int | None
    semester_mk: int
    dosen_id: UUID
    dosen_nama: str
    kelas_pengguna: list[RpsKelasInfo]

    kode_dokumen: str | None
    rumpun_mk: str | None
    jenis_mk: JenisMK
    tanggal_penyusunan: date | None
    ketua_rmk_nama: str | None
    ketua_prodi_nama: str | None
    deskripsi_singkat: str | None
    bahan_kajian: list[str]
    pustaka_utama: list[str]
    pustaka_pendukung: list[str]
    mata_kuliah_syarat: str | None

    status_rps: StatusRPS
    catatan_revisi: str | None
    disahkan_oleh: UUID | None
    disahkan_oleh_nama: str | None
    disahkan_pada: datetime | None
    diperbarui_pada: datetime | None

    dapat_diedit: bool
    dapat_diajukan: bool
    dapat_ditinjau: bool
    rancangan_siap: bool
    ada_nilai: bool

    cpl_dibebankan: list[RpsCplItem]
    cpmk: list[RpsCpmkItem]
    sub_cpmk_tersedia: list[RpsSubCpmkItem]
    pertemuan: list[RpsPertemuanView]
    total_bobot_pertemuan: Decimal
    total_bobot_rancangan: Decimal


class RpsAdminListItem(BaseModel):
    rancangan_id: UUID
    rps_id: UUID | None
    tersimpan: bool
    kode_mk: str
    nama_mk: str
    semester_mk: int
    sks: int
    dosen_id: UUID
    dosen_nama: str
    kelas_labels: list[str]
    status_rps: StatusRPS
    jumlah_pertemuan: int
    total_bobot_pertemuan: Decimal
    rancangan_siap: bool
    catatan_revisi: str | None
    disahkan_pada: datetime | None
    diperbarui_pada: datetime | None
