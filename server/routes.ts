import type { Express, Request, Response } from "express";
import { type Server } from "http";
import { z } from "zod";
import { generateRecoveryKey, hashSecret, surveyStorage, type QuestionData, type SurveyData } from "./storage";

const themes = ["lavender", "mist", "sage", "apricot", "stone"] as const;
const optionSchema = z.object({ id: z.string().min(1).max(64), text: z.string().trim().min(1).max(240) });
const questionSchema = z.object({
  type: z.enum(["single", "multiple", "text"]), title: z.string().trim().min(1).max(500),
  options: z.array(optionSchema).max(50).optional(), required: z.boolean().optional(),
}).superRefine((value, ctx) => {
  if (value.type !== "text" && (!value.options || value.options.length < 2)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "选择题至少需要两个选项", path: ["options"] });
});
const responseSchema = z.object({
  answers: z.array(z.object({ questionId: z.string().uuid(), value: z.union([z.string().max(10_000), z.array(z.string().max(240)).max(50)]) })).max(200),
});
const createSurveySchema = z.object({ title: z.string().trim().max(200).optional(), description: z.string().trim().max(4_000).optional(), theme: z.enum(themes).optional() });
const updateSurveySchema = z.object({ title: z.string().trim().max(200), description: z.string().trim().max(4_000), theme: z.enum(themes) });

const rateBuckets = new Map<string, number[]>();
function rateLimit(action: string, limit: number, windowMs: number) {
  return (req: Request, res: Response, next: () => void) => {
    const now = Date.now(); const key = `${action}:${req.ip}`; const recent = (rateBuckets.get(key) ?? []).filter((time) => now - time < windowMs);
    if (recent.length >= limit) return res.status(429).json({ message: "操作过于频繁，请稍后再试。" });
    recent.push(now); rateBuckets.set(key, recent); next();
  };
}

function code(req: Request) { return String(req.params.code || "").toUpperCase(); }
function participantHash(req: Request, survey: SurveyData) {
  const secret = req.header("x-participant-secret");
  return secret && secret.length >= 32 && secret.length <= 256 ? hashSecret(`participant:${survey.id}`, secret) : undefined;
}
function isOwner(req: Request, survey: SurveyData) {
  const key = req.header("x-owner-recovery-key");
  return Boolean(key && hashSecret("owner", key) === survey.ownerSecretHash);
}
function publicSurvey(survey: SurveyData) {
  const { ownerSecretHash: _secret, ...safe } = survey;
  return safe;
}
function publicQuestion(question: QuestionData, canEdit: boolean) {
  const { creatorParticipantHash: _creator, ...safe } = question;
  return { ...safe, canEdit };
}
function publicResponse(response: { answers: unknown; createdAt: string; updatedAt: string }) {
  return { answers: response.answers, createdAt: response.createdAt, updatedAt: response.updatedAt };
}
async function findSurvey(req: Request, res: Response) {
  const survey = await surveyStorage.getSurveyByCode(code(req));
  if (!survey) { res.status(404).json({ message: "未找到该问卷。" }); return undefined; }
  return survey;
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  app.post("/api/surveys", rateLimit("create-survey", 5, 60_000), async (req, res) => {
    const parsed = createSurveySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "问卷信息格式不正确。" });
    const recoveryKey = generateRecoveryKey();
    const survey = await surveyStorage.createSurvey({ ...parsed.data, ownerSecret: recoveryKey });
    res.status(201).json({ survey: publicSurvey(survey), recoveryKey });
  });

  app.get("/api/surveys/:code", async (req, res) => {
    const survey = await findSurvey(req, res); if (!survey) return;
    const participant = participantHash(req, survey); const owner = isOwner(req, survey);
    const questions = await surveyStorage.listQuestions(survey.id);
    const response = participant ? await surveyStorage.getResponse(survey.id, participant) : undefined;
    res.json({ survey: publicSurvey(survey), questions: questions.map((q) => publicQuestion(q, owner || q.creatorParticipantHash === participant)), myResponse: response ? { answers: response.answers, updatedAt: response.updatedAt } : null, isOwner: owner });
  });

  app.patch("/api/surveys/:code", async (req, res) => {
    const survey = await findSurvey(req, res); if (!survey) return;
    if (!isOwner(req, survey)) return res.status(403).json({ message: "只有问卷发起人可以修改问卷设置。" });
    const parsed = updateSurveySchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ message: "问卷信息格式不正确。" });
    res.json({ survey: publicSurvey(await surveyStorage.updateSurvey(survey, parsed.data)) });
  });

  app.delete("/api/surveys/:code", async (req, res) => {
    const survey = await findSurvey(req, res); if (!survey) return;
    if (!isOwner(req, survey)) return res.status(403).json({ message: "只有问卷发起人可以删除整个问卷。" });
    await surveyStorage.deleteSurvey(survey); res.status(204).end();
  });

  app.post("/api/surveys/:code/questions", rateLimit("write-question", 30, 60_000), async (req, res) => {
    const survey = await findSurvey(req, res); if (!survey) return;
    const participant = participantHash(req, survey); if (!participant) return res.status(401).json({ message: "需要本浏览器的匿名身份才能创建问题。" });
    const parsed = questionSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message ?? "题目格式不正确。" });
    res.status(201).json({ question: publicQuestion(await surveyStorage.createQuestion(survey.id, participant, parsed.data), true) });
  });

  app.patch("/api/surveys/:code/questions/:questionId", rateLimit("write-question", 30, 60_000), async (req, res) => {
    const survey = await findSurvey(req, res); if (!survey) return;
    const question = await surveyStorage.getQuestion(req.params.questionId); if (!question || question.surveyId !== survey.id) return res.status(404).json({ message: "未找到该题目。" });
    const participant = participantHash(req, survey); const owner = isOwner(req, survey);
    if (!owner && question.creatorParticipantHash !== participant) return res.status(403).json({ message: "只能修改自己创建的问题。" });
    const parsed = questionSchema.safeParse(req.body); const version = z.number().int().positive().safeParse(req.body?.version);
    if (!parsed.success || !version.success) return res.status(400).json({ message: "题目或版本格式不正确。" });
    const updated = await surveyStorage.updateQuestion(question, parsed.data, version.data);
    if (updated === "conflict") return res.status(409).json({ message: "该题目刚被其他设计者修改，请刷新后再编辑。" });
    res.json({ question: publicQuestion(updated, true) });
  });

  app.delete("/api/surveys/:code/questions/:questionId", async (req, res) => {
    const survey = await findSurvey(req, res); if (!survey) return;
    const question = await surveyStorage.getQuestion(req.params.questionId); if (!question || question.surveyId !== survey.id) return res.status(404).json({ message: "未找到该题目。" });
    const participant = participantHash(req, survey); if (!isOwner(req, survey) && question.creatorParticipantHash !== participant) return res.status(403).json({ message: "只能删除自己创建的问题。" });
    await surveyStorage.deleteQuestion(question); res.status(204).end();
  });

  app.put("/api/surveys/:code/my-response", rateLimit("submit-response", 20, 60_000), async (req, res) => {
    const survey = await findSurvey(req, res); if (!survey) return;
    const participant = participantHash(req, survey); if (!participant) return res.status(401).json({ message: "需要本浏览器的匿名身份才能提交答案。" });
    const parsed = responseSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ message: "答案格式不正确。" });
    const questions = await surveyStorage.listQuestions(survey.id); const byId = new Map(questions.map((q) => [q.id, q]));
    const seen = new Set<string>();
    for (const answer of parsed.data.answers) {
      const question = byId.get(answer.questionId); if (!question || seen.has(answer.questionId)) return res.status(400).json({ message: "答案中含有无效或重复的题目。" });
      seen.add(answer.questionId);
      const values = Array.isArray(answer.value) ? answer.value : [answer.value];
      if (question.type === "text" ? Array.isArray(answer.value) : values.some((value) => !question.options.some((option) => option.id === value))) return res.status(400).json({ message: "答案选项不属于当前题目。" });
    }
    if (questions.some((question) => {
      if (!question.required) return false;
      const answer = parsed.data.answers.find((item) => item.questionId === question.id);
      return !answer || (Array.isArray(answer.value) ? answer.value.length === 0 : answer.value.trim() === "");
    })) return res.status(400).json({ message: "请完成所有必答题。" });
    res.json({ response: publicResponse(await surveyStorage.upsertResponse(survey.id, participant, parsed.data.answers)) });
  });

  app.get("/api/surveys/:code/results", async (req, res) => {
    const survey = await findSurvey(req, res); if (!survey) return;
    const questions = await surveyStorage.listQuestions(survey.id); const responses = await surveyStorage.listResponses(survey.id);
    const questionResults = questions.map((question) => {
      if (question.type === "text") return { questionId: question.id, type: question.type, responseCount: responses.filter((r) => r.answers.some((a) => a.questionId === question.id && a.value !== "")).length };
      const counts: Record<string, number> = Object.fromEntries(question.options.map((option) => [option.id, 0]));
      for (const response of responses) { const answer = response.answers.find((item) => item.questionId === question.id); for (const value of Array.isArray(answer?.value) ? answer!.value : answer?.value ? [answer.value] : []) if (value in counts) counts[value] += 1; }
      return { questionId: question.id, type: question.type, counts };
    });
    res.json({ participantCount: responses.length, questions: questionResults });
  });

  app.get("/api/surveys/:code/export", async (req, res) => {
    const survey = await findSurvey(req, res); if (!survey) return;
    if (!isOwner(req, survey)) return res.status(403).json({ message: "只有问卷发起人可以导出原始数据。" });
    const questions = await surveyStorage.listQuestions(survey.id);
    const responses = await surveyStorage.listResponses(survey.id);
    res.json({ survey: publicSurvey(survey), questions: questions.map((q) => publicQuestion(q, true)), responses: responses.map(publicResponse) });
  });

  return httpServer;
}
