import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.config import settings
from app.crypto import decrypt_bytes, encrypt_bytes
from app.database import get_db
from app.models import User, VaultFile
from app.schemas import VaultFileOut

router = APIRouter(prefix="/vault", tags=["vault"])

ALLOWED_TYPES = {
    "image/jpeg": "image",
    "image/png": "image",
    "image/gif": "image",
    "image/webp": "image",
    "audio/mpeg": "audio",
    "audio/wav": "audio",
    "audio/x-wav": "audio",
    "audio/ogg": "audio",
    "audio/mp4": "audio",
    "audio/webm": "audio",
    "application/pdf": "document",
    "application/msword": "document",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "document",
    "text/plain": "document",
}

MAX_UPLOAD_BYTES = settings.max_upload_mb * 1024 * 1024


def _user_dir(user_id: str) -> Path:
    d = Path(settings.vault_storage_dir) / user_id
    d.mkdir(parents=True, exist_ok=True)
    return d


def _get_owned_file(file_id: str, current_user: User, db: Session) -> VaultFile:
    record = db.get(VaultFile, file_id)
    if not record or record.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
    return record


@router.post("/files", response_model=VaultFileOut, status_code=status.HTTP_201_CREATED)
async def upload_file(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    content_type = file.content_type or ""
    category = ALLOWED_TYPES.get(content_type)
    if not category:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Only images, audio, and documents (pdf, doc, docx, txt) are allowed",
        )

    raw = await file.read()
    if len(raw) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File is empty")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds the {settings.max_upload_mb}MB limit",
        )

    file_id = str(uuid.uuid4())
    dest = _user_dir(current_user.id) / f"{file_id}.enc"
    dest.write_bytes(encrypt_bytes(raw))

    record = VaultFile(
        id=file_id,
        user_id=current_user.id,
        filename=file.filename or "untitled",
        content_type=content_type,
        category=category,
        size_bytes=len(raw),
        storage_path=str(dest),
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return VaultFileOut.model_validate(record)


@router.get("/files", response_model=list[VaultFileOut])
def list_files(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    files = (
        db.query(VaultFile)
        .filter(VaultFile.user_id == current_user.id)
        .order_by(VaultFile.created_at.desc())
        .all()
    )
    return [VaultFileOut.model_validate(f) for f in files]


@router.get("/files/{file_id}")
def get_file(
    file_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = _get_owned_file(file_id, current_user, db)
    path = Path(record.storage_path)
    if not path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File missing on server")

    try:
        decrypted = decrypt_bytes(path.read_bytes())
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc))

    disposition = "inline" if record.category in ("image", "audio") else "attachment"
    safe_name = record.filename.replace('"', "")
    return Response(
        content=decrypted,
        media_type=record.content_type,
        headers={"Content-Disposition": f'{disposition}; filename="{safe_name}"'},
    )


@router.delete("/files/{file_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_file(
    file_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = _get_owned_file(file_id, current_user, db)
    path = Path(record.storage_path)
    if path.exists():
        path.unlink()
    db.delete(record)
    db.commit()
    return None
