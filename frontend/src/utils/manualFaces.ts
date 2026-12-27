import i18next from "i18next";
import {
  API_BASE,
  apiFetch,
  invalidateFaceCrop,
  invalidatePersonsCache,
  readApiError,
} from "./api";

export interface NormalizedFaceRectangle {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SavedManualFace {
  face_id: number;
  cluster_id: number;
}

export async function fetchManualFacePreview(imageId: number, signal: AbortSignal) {
  const response = await apiFetch(`${API_BASE}/images/${imageId}/manual-face-preview`, { signal });
  if (!response.ok) {
    throw new Error(await readApiError(response, i18next.t("review:loadMarkPhotoFailed")));
  }
  const token = response.headers.get("X-Face-Preview");
  if (!token) throw new Error(i18next.t("review:confirmPreviewFailed"));
  return {
    blob: await response.blob(),
    token,
    originalAvailable: response.headers.get("X-Face-Preview-Original") !== "no",
  };
}

export async function saveManualFace(
  imageId: number,
  rectangle: NormalizedFaceRectangle,
  personName: string,
  previewToken: string,
  expectedHash?: string | null,
): Promise<SavedManualFace> {
  const response = await apiFetch(`${API_BASE}/images/${imageId}/manual-faces`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...rectangle,
      person_name: personName,
      preview_token: previewToken,
      expected_content_hash: expectedHash,
    }),
  });
  if (!response.ok) {
    throw new Error(await readApiError(response, i18next.t("review:saveMarkFailed")));
  }
  invalidatePersonsCache();
  return response.json();
}

export async function fetchManualFaceSuggestions(
  imageId: number,
  previewToken: string,
  signal: AbortSignal,
): Promise<NormalizedFaceRectangle[]> {
  const response = await apiFetch(`${API_BASE}/images/${imageId}/face-box-suggestions`, {
    signal,
    headers: { "X-Face-Preview": previewToken },
  });
  if (!response.ok) {
    throw new Error(await readApiError(response, i18next.t("review:loadFaceSuggestionsFailed")));
  }
  const { items } = await response.json();
  return Array.isArray(items) ? items : [];
}

export interface FaceCorrection {
  id: number;
  libraryId: string;
  original: NormalizedFaceRectangle;
}

export async function saveFaceCorrection(
  imageId: number,
  correction: FaceCorrection,
  rectangle: NormalizedFaceRectangle,
  previewToken: string,
  expectedHash?: string | null,
) {
  const response = await apiFetch(`${API_BASE}/images/${imageId}/faces/${correction.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...rectangle,
      preview_token: previewToken,
      expected_content_hash: expectedHash ?? null,
      expected_library_id: correction.libraryId,
      expected_rectangle: correction.original,
    }),
  });
  if (!response.ok) {
    throw new Error(await readApiError(response, i18next.t("review:saveBoxFailed")));
  }
  invalidateFaceCrop(correction.id);
}
