import { api } from "./api";

export type VaultFileCategory = "image" | "audio" | "document";

export interface VaultFileMeta {
  id: string;
  filename: string;
  content_type: string;
  category: VaultFileCategory;
  size_bytes: number;
  created_at: string;
}

export async function listVaultFiles(): Promise<VaultFileMeta[]> {
  const res = await api.get<VaultFileMeta[]>("/vault/files");
  return res.data;
}

export async function uploadVaultFile(file: File): Promise<VaultFileMeta> {
  const form = new FormData();
  form.append("file", file);
  const res = await api.post<VaultFileMeta>("/vault/files", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
}

export async function fetchVaultFileBlob(id: string): Promise<Blob> {
  const res = await api.get(`/vault/files/${id}`, { responseType: "blob" });
  return res.data as Blob;
}

export async function deleteVaultFile(id: string): Promise<void> {
  await api.delete(`/vault/files/${id}`);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
