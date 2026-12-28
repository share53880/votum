import { create } from 'zustand';
import type { Lang } from './i18n';
import type { ThemeId } from './themes';

export type QuestionType = 'single' | 'multiple' | 'text';

export interface Option {
  id: string;
  text: string;
}

export interface Question {
  id: string;
  type: QuestionType;
  title: string;
  options?: Option[];
  required: boolean;
  version?: number;
  canEdit?: boolean;
}

export interface Answer {
  questionId: string;
  value: string | string[];
}

export interface Response {
  id: string;
  answers: Answer[];
  timestamp: number;
}

export interface Survey {
  code: string;
  title: string;
  description: string;
  questions: Question[];
  responses: Response[];
  createdAt: number;
  theme: ThemeId;
  isOwner?: boolean;
}

interface SurveysState {
  surveys: Record<string, Survey>;
  lang: Lang;
  setLang: (lang: Lang) => void;
  createSurvey: () => string;
  setSurveyTitle: (code: string, title: string) => void;
  setSurveyDescription: (code: string, desc: string) => void;
  setSurveyTheme: (code: string, theme: ThemeId) => void;
  addQuestion: (code: string, question: Question) => void;
  updateQuestion: (code: string, id: string, updates: Partial<Question>) => void;
  deleteQuestion: (code: string, id: string) => void;
  addResponse: (code: string, response: Response) => void;
  replaceSurvey: (survey: Survey) => void;
}

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

const DEMO_CODE = 'DEMO01';
const demoSurvey: Survey = {
  code: DEMO_CODE,
  title: '2025 全球时尚趋势调查',
  description: '这是一份关于个人风格与时尚偏好的匿名调查。',
  createdAt: Date.now() - 200000,
  theme: 'lavender',
  questions: [
    {
      id: 'q1', type: 'single', title: '您最喜欢的时尚风格是？', required: true,
      options: [
        { id: 'o1', text: '极简主义 (Minimalist)' },
        { id: 'o2', text: '复古 (Vintage)' },
        { id: 'o3', text: '街头 (Streetwear)' },
        { id: 'o4', text: '前卫 (Avant-garde)' },
      ],
    },
    {
      id: 'q2', type: 'multiple', title: '您通常在哪里获取时尚灵感？(多选)', required: false,
      options: [
        { id: 'o1', text: 'Instagram / 小红书' },
        { id: 'o2', text: '时尚杂志 (Vogue, Elle)' },
        { id: 'o3', text: '时装周秀场' },
        { id: 'o4', text: '朋友/街拍' },
      ],
    },
    { id: 'q3', type: 'text', title: '请用一个词形容您今天的穿搭。', required: true },
  ],
  responses: [
    {
      id: 'r1', timestamp: Date.now() - 100000,
      answers: [
        { questionId: 'q1', value: 'o1' },
        { questionId: 'q2', value: ['o1', 'o3'] },
        { questionId: 'q3', value: '舒适' },
      ],
    },
    {
      id: 'r2', timestamp: Date.now() - 50000,
      answers: [
        { questionId: 'q1', value: 'o3' },
        { questionId: 'q2', value: ['o1', 'o4'] },
        { questionId: 'q3', value: 'Cool' },
      ],
    },
    {
      id: 'r3', timestamp: Date.now() - 20000,
      answers: [
        { questionId: 'q1', value: 'o1' },
        { questionId: 'q2', value: ['o2'] },
        { questionId: 'q3', value: 'Simple' },
      ],
    },
  ],
};

function updateSurvey(surveys: Record<string, Survey>, code: string, patch: Partial<Survey>): Record<string, Survey> {
  return { ...surveys, [code]: { ...surveys[code], ...patch } };
}

export const useSurveysStore = create<SurveysState>((set, get) => ({
  surveys: { [DEMO_CODE]: demoSurvey },
  lang: 'zh',

  setLang: (lang) => set({ lang }),

  createSurvey: () => {
    let code = generateCode();
    while (get().surveys[code]) code = generateCode();
    const s: Survey = {
      code, title: '', description: '',
      questions: [], responses: [],
      createdAt: Date.now(), theme: 'lavender',
    };
    set(state => ({ surveys: { ...state.surveys, [code]: s } }));
    return code;
  },

  setSurveyTitle: (code, title) =>
    set(s => ({ surveys: updateSurvey(s.surveys, code, { title }) })),

  setSurveyDescription: (code, description) =>
    set(s => ({ surveys: updateSurvey(s.surveys, code, { description }) })),

  setSurveyTheme: (code, theme) =>
    set(s => ({ surveys: updateSurvey(s.surveys, code, { theme }) })),

  addQuestion: (code, question) =>
    set(s => ({
      surveys: updateSurvey(s.surveys, code, {
        questions: [...s.surveys[code].questions, question],
      }),
    })),

  updateQuestion: (code, id, updates) =>
    set(s => ({
      surveys: updateSurvey(s.surveys, code, {
        questions: s.surveys[code].questions.map(q => q.id === id ? { ...q, ...updates } : q),
      }),
    })),

  deleteQuestion: (code, id) =>
    set(s => ({
      surveys: updateSurvey(s.surveys, code, {
        questions: s.surveys[code].questions.filter(q => q.id !== id),
      }),
    })),

  addResponse: (code, response) =>
    set(s => ({
      surveys: updateSurvey(s.surveys, code, {
        responses: [...s.surveys[code].responses, response],
      }),
    })),

  replaceSurvey: (survey) =>
    set((state) => ({ surveys: { ...state.surveys, [survey.code]: survey } })),
}));
