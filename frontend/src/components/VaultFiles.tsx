import { ChangeEvent, DragEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  VaultFileMeta,
  deleteVaultFile,
  fetchVaultFileBlob,
  formatBytes,
  listVaultFiles,
  uploadVaultFile,
} from "../lib/vaultFiles";

const ACCEPTED =
  "image/jpeg,image/png,image/gif,image/webp,audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/webm,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";

const BADGE: Record<string, string> = { image: "IMG", audio: "AUD", document: "DOC" };

function extractErrorMessage(err: unknown): string {
  const anyErr = err as { response?: { data?: { detail?: string } } };
  return anyErr?.response?.data?.detail ?? "Something went wrong. Try again.";
}

export function VaultFiles() {
  const [files, setFiles] = useState<VaultFileMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const [imagePreview, setImagePreview] = useState<{ url: string; name: string } | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setFiles(await listVaultFiles());
      setError(null);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview.url);
      if (playingUrl) URL.revokeObjectURL(playingUrl);
    };
  }, [imagePreview, playingUrl]);

  async function handleFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      for (const file of Array.from(list)) {
        const uploaded = await uploadVaultFile(file);
        setFiles((prev) => [uploaded, ...prev]);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function onInputChange(e: ChangeEvent<HTMLInputElement>) {
    handleFiles(e.target.files);
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  }

  async function handleOpen(item: VaultFileMeta) {
    setError(null);
    setBusyId(item.id);
    try {
      const blob = await fetchVaultFileBlob(item.id);
      const url = URL.createObjectURL(blob);

      if (item.category === "image") {
        setImagePreview({ url, name: item.filename });
      } else if (item.category === "audio") {
        if (playingUrl) URL.revokeObjectURL(playingUrl);
        setPlayingId(item.id);
        setPlayingUrl(url);
      } else {
        const a = document.createElement("a");
        a.href = url;
        a.download = item.filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    try {
      await deleteVaultFile(id);
      setFiles((prev) => prev.filter((f) => f.id !== id));
      if (playingId === id) {
        setPlayingId(null);
        if (playingUrl) URL.revokeObjectURL(playingUrl);
        setPlayingUrl(null);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusyId(null);
      setConfirmDeleteId(null);
    }
  }

  return (
    <div className="vault-files">
      <div className="vault-files-header">
        <div>
          <h2>Vault files</h2>
          <p>Images, audio, and documents — encrypted at rest, visible only to you.</p>
        </div>
      </div>

      {error && (
        <div className="vault-banner" role="alert">
          {error}
        </div>
      )}

      <div
        className={`dropzone${dragOver ? " drag-over" : ""}${uploading ? " uploading" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED}
          multiple
          hidden
          onChange={onInputChange}
        />
        {uploading ? (
          <>
            <span className="spinner spinner-dark" />
            <span>Encrypting and storing…</span>
          </>
        ) : (
          <>
            <span className="dropzone-title">Drop files here, or click to browse</span>
            <span className="dropzone-sub">Images, audio, PDF, Word, or .txt — up to 20MB</span>
          </>
        )}
      </div>

      {loading ? (
        <div className="vault-files-empty">Loading your files…</div>
      ) : files.length === 0 ? (
        <div className="vault-files-empty">Nothing stored yet.</div>
      ) : (
        <ul className="vault-files-list">
          {files.map((item) => (
            <li key={item.id} className="vault-file-row">
              <span className={`file-badge badge-${item.category}`}>{BADGE[item.category]}</span>
              <div className="file-info">
                <span className="file-name">{item.filename}</span>
                <span className="file-meta">
                  {formatBytes(item.size_bytes)} · {new Date(item.created_at).toLocaleDateString()}
                </span>
                {playingId === item.id && playingUrl && (
                  <audio
                    className="file-audio-player"
                    controls
                    autoPlay
                    src={playingUrl}
                    onEnded={() => setPlayingId(null)}
                  />
                )}
              </div>
              <div className="file-actions">
                <button
                  type="button"
                  className="file-action"
                  disabled={busyId === item.id}
                  onClick={() => handleOpen(item)}
                >
                  {item.category === "document" ? "Download" : "View"}
                </button>
                {confirmDeleteId === item.id ? (
                  <button
                    type="button"
                    className="file-action file-action-danger"
                    disabled={busyId === item.id}
                    onClick={() => handleDelete(item.id)}
                  >
                    Confirm
                  </button>
                ) : (
                  <button
                    type="button"
                    className="file-action"
                    onClick={() => setConfirmDeleteId(item.id)}
                  >
                    Delete
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {imagePreview && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            URL.revokeObjectURL(imagePreview.url);
            setImagePreview(null);
          }}
        >
          <img src={imagePreview.url} alt={imagePreview.name} onClick={(e) => e.stopPropagation()} />
          <span className="lightbox-caption">{imagePreview.name}</span>
        </div>
      )}
    </div>
  );
}
