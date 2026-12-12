"""RPS (Rencana Pembelajaran Semester) routes for Dosen, Admin/Kaprodi, and Mahasiswa."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Response

from app.api.dependencies import DB, CurrentUser, require_roles
from app.models import User
from app.schemas.rps import (
    RpsAdminListItem,
    RpsDocumentResponse,
    RpsDocumentUpsert,
    RpsReviewAction,
    StatusRPS,
)
from app.services import rps as service
from app.services.rps_pdf_builder import build_rps_pdf

Admin = Annotated[User, Depends(require_roles("Admin"))]
Dosen = Annotated[User, Depends(require_roles("Dosen"))]
router = APIRouter(tags=["rps"])


def _pdf_response(rps_doc: RpsDocumentResponse) -> Response:
    content = build_rps_pdf(rps_doc)
    safe_code = "".join(ch if ch.isalnum() or ch in "-_" else "_" for ch in rps_doc.kode_mk)
    filename = (
        f"RPS_{safe_code}_{rps_doc.tahun_akademik.replace('/', '-')}_{rps_doc.semester_periode}.pdf"
    )
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/rancangan/{rancangan_id}/rps", response_model=RpsDocumentResponse)
def get_rancangan_rps(db: DB, user: CurrentUser, rancangan_id: UUID):
    return service.get_rps_for_design(db, user, rancangan_id)


@router.put("/rancangan/{rancangan_id}/rps", response_model=RpsDocumentResponse)
def upsert_rancangan_rps(db: DB, user: Dosen, rancangan_id: UUID, payload: RpsDocumentUpsert):
    return service.upsert_rps_document(db, user, rancangan_id, payload)


@router.post("/rancangan/{rancangan_id}/rps/ajukan", response_model=RpsDocumentResponse)
def submit_rancangan_rps(db: DB, user: Dosen, rancangan_id: UUID):
    return service.submit_rps(db, user, rancangan_id)


@router.post("/rancangan/{rancangan_id}/rps/tinjau", response_model=RpsDocumentResponse)
def review_rancangan_rps(db: DB, user: Admin, rancangan_id: UUID, payload: RpsReviewAction):
    return service.review_rps(db, user, rancangan_id, payload)


@router.get("/rancangan/{rancangan_id}/rps/pdf")
def export_rancangan_rps_pdf(db: DB, user: CurrentUser, rancangan_id: UUID):
    rps_doc = service.get_rps_for_design(db, user, rancangan_id)
    return _pdf_response(rps_doc)


@router.get("/periode-akademik/{periode_id}/rps", response_model=list[RpsAdminListItem])
def list_period_rps(
    db: DB,
    user: Admin,
    periode_id: UUID,
    status_rps: StatusRPS | None = None,
):
    return service.list_period_rps(db, user, periode_id, status_rps=status_rps)


@router.get("/kelas-mk/{kelas_mk_id}/rps", response_model=RpsDocumentResponse)
def get_kelas_mk_rps(db: DB, user: CurrentUser, kelas_mk_id: UUID):
    return service.get_rps_for_kelas_mk(db, user, kelas_mk_id)


@router.get("/kelas-mk/{kelas_mk_id}/rps/pdf")
def export_kelas_mk_rps_pdf(db: DB, user: CurrentUser, kelas_mk_id: UUID):
    rps_doc = service.get_rps_for_kelas_mk(db, user, kelas_mk_id)
    return _pdf_response(rps_doc)
