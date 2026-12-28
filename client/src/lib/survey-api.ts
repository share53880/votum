const PARTICIPANT_KEY = "votum:participant-secret:v1";
const OWNER_KEY_PREFIX = "votum:owner-recovery-key:v1:";
const NEW_RECOVERY_KEY_PREFIX = "votum:new-recovery-key:v1:";

function randomSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function getParticipantSecret() {
  let secret = localStorage.getItem(PARTICIPANT_KEY);
  if (!secret) { secret = randomSecret(); localStorage.setItem(PARTICIPANT_KEY, secret); }
  return secret;
}

export function getOwnerRecoveryKey(code: string) { return localStorage.getItem(`${OWNER_KEY_PREFIX}${code}`); }
export function saveOwnerRecoveryKey(code: string, recoveryKey: string) { localStorage.setItem(`${OWNER_KEY_PREFIX}${code}`, recoveryKey); }
export function getNewRecoveryKey(code: string) { return sessionStorage.getItem(`${NEW_RECOVERY_KEY_PREFIX}${code}`); }
export function dismissNewRecoveryKey(code: string) { sessionStorage.removeItem(`${NEW_RECOVERY_KEY_PREFIX}${code}`); }

export class SurveyApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export async function surveyRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("x-participant-secret", getParticipantSecret());
  const match = path.match(/^\/api\/surveys\/([^/?]+)/);
  if (match) {
    const key = getOwnerRecoveryKey(match[1]);
    if (key) headers.set("x-owner-recovery-key", key);
  }
  if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  const response = await fetch(path, { ...init, headers });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new SurveyApiError(body.message || "请求未能完成。", response.status);
  }
  return response.status === 204 ? (undefined as T) : response.json() as Promise<T>;
}

export async function createRemoteSurvey() {
  const result = await surveyRequest<{ survey: { code: string }; recoveryKey: string }>("/api/surveys", { method: "POST", body: JSON.stringify({ theme: "lavender" }) });
  saveOwnerRecoveryKey(result.survey.code, result.recoveryKey);
  sessionStorage.setItem(`${NEW_RECOVERY_KEY_PREFIX}${result.survey.code}`, result.recoveryKey);
  return result.survey.code;
}

export interface RemoteSurveyPayload {
  survey: { code: string; title: string; description: string; theme: "lavender" | "mist" | "sage" | "apricot" | "stone"; createdAt: string };
  questions: Array<{ id: string; type: "single" | "multiple" | "text"; title: string; options: Array<{ id: string; text: string }>; required: boolean; version: number; canEdit: boolean }>;
  myResponse: { answers: Array<{ questionId: string; value: string | string[] }>; updatedAt: string } | null;
  isOwner: boolean;
}

export async function fetchRemoteSurvey(code: string) {
  return surveyRequest<RemoteSurveyPayload>(`/api/surveys/${code.toUpperCase()}`);
}
