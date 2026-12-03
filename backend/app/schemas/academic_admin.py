"""Academic setup is managed by Admin; no student self-enrollment payloads."""

from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.curriculum import PatchPayload, Payload

Semester = Literal["Ganjil", "Genap"]
KodeKelas = Literal["A", "B", "C", "D", "E"]
StatusMahasiswa = Literal["Aktif", "Nonaktif"]


class AngkatanCreate(Payload):
    tahun_masuk: int = Field(ge=1900, le=9998, strict=True)
    kurikulum_id: UUID


class AngkatanPatch(PatchPayload):
    tahun_masuk: int | None = Field(default=None, ge=1900, le=9998, strict=True)
    kurikulum_id: UUID | None = None


class AngkatanResponse(AngkatanCreate):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    prodi_id: UUID


class PeriodeCreate(Payload):
    tahun_mulai: int = Field(ge=1900, le=9998, strict=True)
    semester: Semester


class PeriodePatch(PatchPayload):
    tahun_mulai: int | None = Field(default=None, ge=1900, le=9998, strict=True)
    semester: Semester | None = None


class PeriodeResponse(PeriodeCreate):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    prodi_id: UUID
    tahun_akademik: str
    status: Literal["Dibuka", "Ditutup"]


class KelasCreate(Payload):
    angkatan_id: UUID
    kode_kelas: KodeKelas
    semester_studi: int = Field(ge=1, le=8, strict=True)


class KelasPatch(Payload):
    kode_kelas: KodeKelas | None = None
    semester_studi: int | None = Field(default=None, ge=1, le=8, strict=True)

    @model_validator(mode="after")
    def validate_patch(self):
        if not self.model_fields_set:
            raise ValueError("Isi perubahan yang valid")
        for field in ("kode_kelas", "semester_studi"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} tidak boleh null")
        return self


class KelasResponse(KelasCreate):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    periode_id: UUID
    tingkat: int
    label: str


class MahasiswaLink(Payload):
    user_id: UUID


class MahasiswaResponse(BaseModel):
    id: UUID
    angkatan_id: UUID
    nim_nidn: str
    nama: str
    aktif: bool


class RosterCreate(Payload):
    mahasiswa_id: UUID
    kelas_periode_id: UUID
    status: StatusMahasiswa


class RosterPatch(PatchPayload):
    kelas_periode_id: UUID | None = None
    status: StatusMahasiswa | None = None


class RosterResponse(RosterCreate):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    periode_id: UUID


class RosterBulkItem(Payload):
    mahasiswa_id: UUID
    kelas_periode_id: UUID
    status: StatusMahasiswa = "Aktif"


class RosterBulkCreate(Payload):
    penempatan: list[RosterBulkItem] = Field(min_length=1, max_length=200)

    @model_validator(mode="after")
    def validate_unique_students(self):
        seen: set[UUID] = set()
        for item in self.penempatan:
            if item.mahasiswa_id in seen:
                raise ValueError(
                    "Setiap mahasiswa hanya boleh muncul satu kali dalam penempatan massal"
                )
            seen.add(item.mahasiswa_id)
        return self
