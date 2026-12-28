import { createHash, randomBytes, randomUUID } from "crypto";

export type QuestionType = "single" | "multiple" | "text";
export type AnswerValue = string | string[];

export interface SurveyData { id: string; code: string; title: string; description: string; theme: string; ownerSecretHash: string; createdAt: string; updatedAt: string; }
export interface QuestionData { id: string; surveyId: string; creatorParticipantHash: string; type: QuestionType; title: string; options: { id: string; text: string }[]; required: boolean; sortOrder: number; version: number; createdAt: string; updatedAt: string; }
export interface ResponseData { id: string; surveyId: string; participantHash: string; answers: { questionId: string; value: AnswerValue }[]; createdAt: string; updatedAt: string; }
export interface CreateSurveyInput { title?: string; description?: string; theme?: string; ownerSecret: string; }
export interface CreateQuestionInput { type: QuestionType; title: string; options?: { id: string; text: string }[]; required?: boolean; }

export interface SurveyStorage {
  healthCheck(): Promise<void>;
  createSurvey(input: CreateSurveyInput): Promise<SurveyData>;
  getSurveyByCode(code: string): Promise<SurveyData | undefined>;
  updateSurvey(survey: SurveyData, patch: Pick<SurveyData, "title" | "description" | "theme">): Promise<SurveyData>;
  deleteSurvey(survey: SurveyData): Promise<void>;
  listQuestions(surveyId: string): Promise<QuestionData[]>;
  createQuestion(surveyId: string, creatorParticipantHash: string, input: CreateQuestionInput): Promise<QuestionData>;
  updateQuestion(question: QuestionData, patch: CreateQuestionInput, expectedVersion: number): Promise<QuestionData | "conflict">;
  deleteQuestion(question: QuestionData): Promise<void>;
  getQuestion(id: string): Promise<QuestionData | undefined>;
  upsertResponse(surveyId: string, participantHash: string, answers: ResponseData["answers"]): Promise<ResponseData>;
  getResponse(surveyId: string, participantHash: string): Promise<ResponseData | undefined>;
  listResponses(surveyId: string): Promise<ResponseData[]>;
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function hashSecret(scope: string, secret: string): string { return createHash("sha256").update(`${scope}:${secret}`).digest("hex"); }
export function generateRecoveryKey(): string { return randomBytes(32).toString("base64url"); }

export class MemorySurveyStorage implements SurveyStorage {
  private surveys = new Map<string, SurveyData>(); private questions = new Map<string, QuestionData>(); private responses = new Map<string, ResponseData>();
  async healthCheck() {}
  private makeCode(): string { let code = ""; do { code = Array.from({ length: 10 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join(""); } while (this.surveys.has(code)); return code; }
  async createSurvey(input: CreateSurveyInput): Promise<SurveyData> { const now = new Date().toISOString(); const survey = { id: randomUUID(), code: this.makeCode(), title: input.title ?? "", description: input.description ?? "", theme: input.theme ?? "lavender", ownerSecretHash: hashSecret("owner", input.ownerSecret), createdAt: now, updatedAt: now }; this.surveys.set(survey.code, survey); return survey; }
  async getSurveyByCode(code: string) { return this.surveys.get(code); }
  async updateSurvey(survey: SurveyData, patch: Pick<SurveyData, "title" | "description" | "theme">) { const updated = { ...survey, ...patch, updatedAt: new Date().toISOString() }; this.surveys.set(updated.code, updated); return updated; }
  async deleteSurvey(survey: SurveyData) { this.surveys.delete(survey.code); for (const [id, q] of Array.from(this.questions.entries())) if (q.surveyId === survey.id) this.questions.delete(id); for (const [id, r] of Array.from(this.responses.entries())) if (r.surveyId === survey.id) this.responses.delete(id); }
  async listQuestions(surveyId: string) { return Array.from(this.questions.values()).filter((q) => q.surveyId === surveyId).sort((a, b) => a.sortOrder - b.sortOrder); }
  async createQuestion(surveyId: string, creatorParticipantHash: string, input: CreateQuestionInput) { const now = new Date().toISOString(); const question: QuestionData = { id: randomUUID(), surveyId, creatorParticipantHash, type: input.type, title: input.title, options: input.options ?? [], required: Boolean(input.required), sortOrder: (await this.listQuestions(surveyId)).length, version: 1, createdAt: now, updatedAt: now }; this.questions.set(question.id, question); return question; }
  async getQuestion(id: string) { return this.questions.get(id); }
  async updateQuestion(question: QuestionData, patch: CreateQuestionInput, expectedVersion: number) { if (question.version !== expectedVersion) return "conflict" as const; const updated = { ...question, type: patch.type, title: patch.title, options: patch.options ?? [], required: Boolean(patch.required), version: question.version + 1, updatedAt: new Date().toISOString() }; this.questions.set(updated.id, updated); return updated; }
  async deleteQuestion(question: QuestionData) { this.questions.delete(question.id); }
  async upsertResponse(surveyId: string, participantHash: string, answers: ResponseData["answers"]) { const key = `${surveyId}:${participantHash}`, current = this.responses.get(key), now = new Date().toISOString(); const response: ResponseData = current ? { ...current, answers, updatedAt: now } : { id: randomUUID(), surveyId, participantHash, answers, createdAt: now, updatedAt: now }; this.responses.set(key, response); return response; }
  async getResponse(surveyId: string, participantHash: string) { return this.responses.get(`${surveyId}:${participantHash}`); }
  async listResponses(surveyId: string) { return Array.from(this.responses.values()).filter((r) => r.surveyId === surveyId); }
}

function dateString(value: Date | string): string { return new Date(value).toISOString(); }
function surveyFromRow(row: any): SurveyData { return { id: row.id, code: row.code, title: row.title, description: row.description, theme: row.theme, ownerSecretHash: row.owner_secret_hash, createdAt: dateString(row.created_at), updatedAt: dateString(row.updated_at) }; }
function questionFromRow(row: any): QuestionData { return { id: row.id, surveyId: row.survey_id, creatorParticipantHash: row.creator_participant_hash, type: row.type, title: row.title, options: row.options ?? [], required: Boolean(row.required), sortOrder: row.sort_order, version: row.version, createdAt: dateString(row.created_at), updatedAt: dateString(row.updated_at) }; }
function responseFromRow(row: any): ResponseData { return { id: row.id, surveyId: row.survey_id, participantHash: row.participant_hash, answers: row.answers ?? [], createdAt: dateString(row.created_at), updatedAt: dateString(row.updated_at) }; }

class CloudBaseRequestError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) { super(message); }
}

/** Server-only CloudBase PostgreSQL client. It uses the PostgREST HTTP/RPC API,
 * so CloudBase Run never needs a VPC connection string or the pg protocol. */
export class CloudBasePostgresStorage implements SurveyStorage {
  private readonly baseUrl: string;
  constructor(private readonly accessToken: string, envId: string, region = "mainland") {
    const gateway = region === "international" ? "api.intl.tcloudbasegateway.com" : "api.tcloudbasegateway.com";
    this.baseUrl = `https://${envId}.${gateway}/v1/rdb/rest`;
  }

  private async request<T>(method: string, path: string, options: { body?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, { method, headers: { Authorization: `Bearer ${this.accessToken}`, "Content-Type": "application/json", ...options.headers }, body: options.body === undefined ? undefined : JSON.stringify(options.body) });
    const text = await response.text(); let body: any = undefined;
    try { body = text ? JSON.parse(text) : undefined; } catch { body = text; }
    if (!response.ok) throw new CloudBaseRequestError(body?.message ?? body?.hint ?? `CloudBase database request failed (${response.status})`, response.status, body?.code);
    return body as T;
  }
  private table(table: string, query = "") { return `/${table}${query ? `?${query}` : ""}`; }
  private eq(column: string, value: string) { return `${encodeURIComponent(column)}=eq.${encodeURIComponent(value)}`; }
  private async one<T>(method: string, path: string, body?: unknown, headers?: Record<string, string>): Promise<T> { const rows = await this.request<T[]>(method, path, { body, headers: { Prefer: "return=representation", ...headers } }); if (!rows[0]) throw new Error("CloudBase database did not return the updated record"); return rows[0]; }
  async healthCheck() { await this.request<unknown[]>("GET", this.table("surveys", "select=id&limit=1")); }
  private uniqueCode() { return Array.from({ length: 10 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join(""); }
  async createSurvey(input: CreateSurveyInput): Promise<SurveyData> {
    for (let attempt = 0; attempt < 5; attempt++) try { return surveyFromRow(await this.one<any>("POST", this.table("surveys"), { id: randomUUID(), code: this.uniqueCode(), title: input.title ?? "", description: input.description ?? "", theme: input.theme ?? "lavender", owner_secret_hash: hashSecret("owner", input.ownerSecret) })); } catch (error) { if (!(error instanceof CloudBaseRequestError) || error.code !== "23505") throw error; }
    throw new Error("Could not allocate a unique survey code");
  }
  async getSurveyByCode(code: string) { const rows = await this.request<any[]>("GET", this.table("surveys", `${this.eq("code", code)}&deleted_at=is.null&limit=1`)); return rows[0] ? surveyFromRow(rows[0]) : undefined; }
  async updateSurvey(survey: SurveyData, patch: Pick<SurveyData, "title" | "description" | "theme">) { return surveyFromRow(await this.one<any>("PATCH", this.table("surveys", this.eq("id", survey.id)), { title: patch.title, description: patch.description, theme: patch.theme, updated_at: new Date().toISOString() })); }
  async deleteSurvey(survey: SurveyData) { await this.request("DELETE", this.table("surveys", this.eq("id", survey.id))); }
  async listQuestions(surveyId: string) { return (await this.request<any[]>("GET", this.table("questions", `${this.eq("survey_id", surveyId)}&order=sort_order.asc,created_at.asc`))).map(questionFromRow); }
  async createQuestion(surveyId: string, creatorParticipantHash: string, input: CreateQuestionInput) { const row = await this.request<any>("POST", "/rpc/votum_create_question", { body: { p_id: randomUUID(), p_survey_id: surveyId, p_creator_participant_hash: creatorParticipantHash, p_type: input.type, p_title: input.title, p_options: input.options ?? [], p_required: Boolean(input.required) } }); return questionFromRow(Array.isArray(row) ? row[0] : row); }
  async getQuestion(id: string) { const rows = await this.request<any[]>("GET", this.table("questions", `${this.eq("id", id)}&limit=1`)); return rows[0] ? questionFromRow(rows[0]) : undefined; }
  async updateQuestion(question: QuestionData, patch: CreateQuestionInput, expectedVersion: number) { const row = await this.request<any[]>("PATCH", this.table("questions", `${this.eq("id", question.id)}&version=eq.${expectedVersion}`), { body: { type: patch.type, title: patch.title, options: patch.options ?? [], required: patch.required ? 1 : 0, version: expectedVersion + 1, updated_at: new Date().toISOString() }, headers: { Prefer: "return=representation" } }); return row[0] ? questionFromRow(row[0]) : "conflict" as const; }
  async deleteQuestion(question: QuestionData) { await this.request("DELETE", this.table("questions", this.eq("id", question.id))); }
  async upsertResponse(surveyId: string, participantHash: string, answers: ResponseData["answers"]) { return responseFromRow(await this.one<any>("POST", this.table("responses", "on_conflict=survey_id,participant_hash"), { id: randomUUID(), survey_id: surveyId, participant_hash: participantHash, answers, updated_at: new Date().toISOString() }, { Prefer: "return=representation,resolution=merge-duplicates" })); }
  async getResponse(surveyId: string, participantHash: string) { const rows = await this.request<any[]>("GET", this.table("responses", `${this.eq("survey_id", surveyId)}&${this.eq("participant_hash", participantHash)}&limit=1`)); return rows[0] ? responseFromRow(rows[0]) : undefined; }
  async listResponses(surveyId: string) { return (await this.request<any[]>("GET", this.table("responses", `${this.eq("survey_id", surveyId)}&order=created_at.asc`))).map(responseFromRow); }
}

function cloudBaseConfig() {
  const envId = process.env.CLOUDBASE_ENV_ID;
  // CLOUDBASE_APIKEY is CloudBase's documented server SDK name; the two aliases
  // make local/CloudBase Run configuration explicit without ever exposing a token.
  const accessToken = process.env.CLOUDBASE_APIKEY ?? process.env.CLOUDBASE_API_KEY ?? process.env.CLOUDBASE_PG_ACCESS_TOKEN;
  return envId && accessToken ? { envId, accessToken, region: process.env.CLOUDBASE_REGION } : undefined;
}

const cloudbase = cloudBaseConfig();
if (process.env.NODE_ENV === "production" && !cloudbase) throw new Error("Production requires CLOUDBASE_ENV_ID and a server-only CLOUDBASE_APIKEY; memory storage and DATABASE_URL are not permitted.");
if (process.env.NODE_ENV === "production" && process.env.DATABASE_URL) throw new Error("DATABASE_URL direct PostgreSQL connections are not permitted in CloudBase production.");
export const surveyStorage: SurveyStorage = cloudbase ? new CloudBasePostgresStorage(cloudbase.accessToken, cloudbase.envId, cloudbase.region) : new MemorySurveyStorage();
