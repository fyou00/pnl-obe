from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_serializer,
    field_validator,
    model_validator,
)

from app.schemas.curriculum import Payload
from app.schemas.grading import Score

FollowUpStatus = Literal["Dikirim", "Diserahkan", "Selesai", "Dibatalkan"]


def _validate_http_url(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if not (cleaned.startswith("http://") or cleaned.startswith("https://")):
        raise ValueError("Tautan harus diawali http:// atau https://")
    if len(cleaned) > 500:
        raise ValueError("Tautan maksimal 500 karakter")
    return cleaned


class FollowUpCreate(Payload):
    mahasiswa_id: UUID
    cpmk_id: UUID
    instrumen_id: UUID | None = None
    judul: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
    instruksi: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)
    ]
    tautan_referensi: str | None = None
    tenggat: datetime | None = None

    @field_validator("tautan_referensi")
    @classmethod
    def check_reference_url(cls, value: str | None) -> str | None:
        return _validate_http_url(value)


class FollowUpSubmit(Payload):
    tautan_hasil: str | None = None
    catatan_mahasiswa: str | None = Field(default=None, max_length=2000)

    @field_validator("tautan_hasil")
    @classmethod
    def check_result_url(cls, value: str | None) -> str | None:
        return _validate_http_url(value)

    @field_validator("catatan_mahasiswa")
    @classmethod
    def trim_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @model_validator(mode="after")
    def require_link_or_note(self):
        if not self.tautan_hasil and not self.catatan_mahasiswa:
            raise ValueError("Isi tautan hasil atau catatan pengerjaan terlebih dahulu")
        return self


class FollowUpReview(Payload):
    instrumen_id: UUID | None = None
    nilai_sesudah: Score | None = None
    catatan_dosen: str | None = Field(default=None, max_length=2000)

    @field_validator("catatan_dosen")
    @classmethod
    def trim_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class FollowUpResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    kelas_mk_id: UUID
    mahasiswa_id: UUID
    mahasiswa_nama: str
    mahasiswa_nim: str
    dosen_id: UUID
    dosen_nama: str
    periode_id: UUID
    tahun_akademik: str
    semester: str
    status_periode: str
    kode_mk: str
    nama_mk: str
    kelas: str
    cpmk_id: UUID
    kode_cpmk: str
    deskripsi_cpmk: str
    instrumen_id: UUID | None
    instrumen_nama: str | None
    instrumen_jenis: str | None
    judul: str
    instruksi: str
    tautan_referensi: str | None
    tenggat: datetime | None
    status: FollowUpStatus
    catatan_mahasiswa: str | None
    tautan_hasil: str | None
    waktu_serah: datetime | None
    nilai_sebelum: Decimal | None
    nilai_sesudah: Decimal | None
    catatan_dosen: str | None
    waktu_review: datetime | None
    created_at: datetime
    updated_at: datetime

    @field_serializer("nilai_sebelum", "nilai_sesudah")
    def serialize_score(self, value: Decimal | None):
        if value is None:
            return None
        return format(value, ".2f")


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    user_id: UUID
    jenis: str
    judul: str
    pesan: str
    tautan: str | None
    dibaca: bool
    referensi_id: UUID | None
    created_at: datetime


class NotificationFeedResponse(BaseModel):
    unread_count: int
    items: list[NotificationResponse]
