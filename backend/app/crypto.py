from cryptography.fernet import Fernet, InvalidToken

from app.config import settings

_fernet = Fernet(settings.vault_encryption_key.encode())


def encrypt_bytes(data: bytes) -> bytes:
    return _fernet.encrypt(data)


def decrypt_bytes(data: bytes) -> bytes:
    try:
        return _fernet.decrypt(data)
    except InvalidToken as exc:
        raise ValueError("File could not be decrypted — wrong key or corrupted data") from exc
