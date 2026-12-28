import { useParams, useLocation } from 'wouter';
import { useSurveysStore, Question } from '@/lib/store';
import { useRemoteSurvey } from '@/lib/use-remote-survey';
import { surveyRequest } from '@/lib/survey-api';
import { useT } from '@/lib/i18n';
import { themes, THEME_IDS, type ThemeId } from '@/lib/themes';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Trash2, Plus } from "lucide-react";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import SharePanel from "@/components/share-panel";

export default function SurveyDesign() {
  const params = useParams<{ code: string }>();
  const code = params.code?.toUpperCase() ?? '';
  const [_, setLocation] = useLocation();
  const { toast } = useToast();
  const t = useT();

  const store = useSurveysStore();
  const { survey, loading } = useRemoteSurvey(code);

  if (loading) return <div className="text-center py-20 text-muted-foreground">Loading…</div>;

  if (!survey) {
    return (
      <div className="text-center py-20 space-y-4">
        <p className="text-2xl font-serif text-muted-foreground">{t.notFound}</p>
        <Button variant="outline" onClick={() => setLocation('/')}>{t.backHome}</Button>
      </div>
    );
  }

  const { title, description, questions, theme } = survey;
  const canManageSurvey = survey.isOwner !== false;

  const persistSurvey = async (patch: Partial<Pick<typeof survey, 'title' | 'description' | 'theme'>>) => {
    if (code === 'DEMO01' || !canManageSurvey) return;
    try {
      await surveyRequest(`/api/surveys/${code}`, { method: 'PATCH', body: JSON.stringify({ title, description, theme, ...patch }) });
    } catch (error) {
      toast({ title: 'Unable to save survey settings', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    }
  };

  const persistQuestion = async (question: Question) => {
    if (code === 'DEMO01' || question.canEdit === false || !question.version) return;
    try {
      const result = await surveyRequest<{ question: Question }>(`/api/surveys/${code}/questions/${question.id}`, {
        method: 'PATCH', body: JSON.stringify({ ...question, version: question.version }),
      });
      store.updateQuestion(code, question.id, result.question);
    } catch (error) {
      toast({ title: 'Unable to save question', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    }
  };

  const handleAddQuestion = async () => {
    const newQ: Question = {
      id: Math.random().toString(36).substr(2, 9),
      type: 'single',
      title: t.singleChoice,
      required: true,
      options: [
        { id: 'o1', text: `${t.addOption.replace('添加', '').replace('Add ', '')} 1` || 'Option 1' },
        { id: 'o2', text: `${t.addOption.replace('添加', '').replace('Add ', '')} 2` || 'Option 2' },
      ],
    };
    try {
      const result = await surveyRequest<{ question: Question }>(`/api/surveys/${code}/questions`, {
        method: 'POST', body: JSON.stringify(newQ),
      });
      store.addQuestion(code, result.question);
    } catch {
      // Preserve the packaged demonstration survey for offline visual review.
      if (code === 'DEMO01') store.addQuestion(code, newQ);
      else { toast({ title: 'Unable to add question', description: 'Please check the connection and try again.', variant: 'destructive' }); return; }
    }
    setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 100);
  };

  const handleUpdateOption = (qId: string, oId: string, text: string) => {
    const question = questions.find(q => q.id === qId);
    if (!question?.options) return;
    store.updateQuestion(code, qId, {
      options: question.options.map(o => o.id === oId ? { ...o, text } : o),
    });
  };

  const handleAddOption = (qId: string) => {
    const question = questions.find(q => q.id === qId);
    if (!question?.options) return;
    const options = [...question.options, {
      id: Math.random().toString(36).substr(2, 9),
      text: `Option ${question.options.length + 1}`,
    }];
    store.updateQuestion(code, qId, {
      options,
    });
    void persistQuestion({ ...question, options });
  };

  const handleDeleteOption = (qId: string, oId: string) => {
    const question = questions.find(q => q.id === qId);
    if (!question?.options) return;
    if (question.options.length <= 2) { toast({ title: 'A choice question needs at least two options.', variant: 'destructive' }); return; }
    const options = question.options.filter(o => o.id !== oId);
    store.updateQuestion(code, qId, { options });
    void persistQuestion({ ...question, options });
  };

  const handleDeleteQuestion = async (question: Question) => {
    if (code === 'DEMO01') { store.deleteQuestion(code, question.id); return; }
    try {
      await surveyRequest(`/api/surveys/${code}/questions/${question.id}`, { method: 'DELETE' });
      store.deleteQuestion(code, question.id);
    } catch (error) {
      toast({ title: 'Unable to delete question', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    }
  };

  return (
    <div className={`theme-${theme}`}>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8 pb-20">
        {/* Header */}
        <div className="space-y-4 border-b border-border pb-8">
          {/* Top toolbar */}
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-bold tracking-[0.2em] border border-border px-2 py-1 text-muted-foreground">
              {code}
            </span>
            <SharePanel code={code} />
          </div>

          {/* Theme picker */}
          <div className="flex items-center gap-3 py-2">
            <span className="text-xs text-muted-foreground font-medium uppercase tracking-widest shrink-0">
              {t.themeLabel}
            </span>
            <div className="flex gap-2 flex-wrap">
              {THEME_IDS.map((tid) => {
                const th = themes[tid];
                const isActive = (theme || 'lavender') === tid;
                return (
                  <button
                    key={tid}
                    onClick={() => { if (!canManageSurvey) return; store.setSurveyTheme(code, tid as ThemeId); void persistSurvey({ theme: tid as ThemeId }); }}
                    disabled={!canManageSurvey}
                    title={t.themeNames[tid]}
                    className={`relative w-8 h-8 rounded-full overflow-hidden transition-transform hover:scale-110 ${
                      isActive ? 'ring-2 ring-offset-2 ring-foreground scale-110' : ''
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${th.preview[0]} 50%, ${th.preview[1]} 50%)`,
                    }}
                  >
                    {isActive && (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="w-2 h-2 rounded-full bg-white shadow" />
                      </span>
                    )}
                  </button>
                );
              })}
              {/* Labels */}
              <span className="text-xs text-muted-foreground self-center ml-1">
                {t.themeNames[theme || 'lavender']}
              </span>
            </div>
          </div>

          {/* Title */}
          <div>
            <Label className="text-xs text-muted-foreground uppercase tracking-widest mb-2 block">{t.surveyTitle}</Label>
            <Input
              value={title}
              onChange={e => store.setSurveyTitle(code, e.target.value)}
              onBlur={() => void persistSurvey({ title })}
              disabled={!canManageSurvey}
              className="text-4xl font-serif font-bold border-none px-0 h-auto focus-visible:ring-0 bg-transparent placeholder:text-muted-foreground/50"
              placeholder={t.titlePlaceholder}
            />
          </div>
          {/* Description */}
          <div>
            <Label className="text-xs text-muted-foreground uppercase tracking-widest mb-2 block">{t.surveyDesc}</Label>
            <Textarea
              value={description}
              onChange={e => store.setSurveyDescription(code, e.target.value)}
              onBlur={() => void persistSurvey({ description })}
              disabled={!canManageSurvey}
              className="text-lg text-muted-foreground border-none px-0 resize-none focus-visible:ring-0 bg-transparent"
              placeholder={t.descPlaceholder}
            />
          </div>
        </div>

        {/* Questions */}
        <div className="space-y-6">
          {questions.map((q, index) => (
            <motion.div key={q.id} layout initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="border-none shadow-sm ring-1 ring-border/50 group hover:ring-primary/20 transition-all bg-card">
                <CardHeader className="flex flex-row items-start justify-between pb-2">
                  <div className="flex items-center gap-4 flex-1">
                    <span className="font-serif text-2xl text-muted-foreground/30 font-bold select-none">
                      {(index + 1).toString().padStart(2, '0')}
                    </span>
                    <div className="flex-1">
                      <Input
                        value={q.title}
                        onChange={e => store.updateQuestion(code, q.id, { title: e.target.value })}
                        onBlur={() => void persistQuestion(q)}
                        disabled={q.canEdit === false}
                        className="text-xl font-medium border-transparent hover:border-border focus:border-primary transition-colors bg-transparent px-2 -ml-2 h-auto py-1"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Select value={q.type} onValueChange={(val: any) => { const next = { ...q, type: val as Question['type'] }; store.updateQuestion(code, q.id, next); void persistQuestion(next); }} disabled={q.canEdit === false}>
                      <SelectTrigger className="w-[110px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="single">{t.singleChoice}</SelectItem>
                        <SelectItem value="multiple">{t.multipleChoice}</SelectItem>
                        <SelectItem value="text">{t.openEnded}</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button variant="ghost" size="icon" onClick={() => void handleDeleteQuestion(q)} disabled={q.canEdit === false}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="pl-14">
                  {q.type !== 'text' && (
                    <div className="space-y-3">
                      {q.options?.map(option => (
                        <div key={option.id} className="flex items-center gap-3 group/option">
                          <div className={`h-4 w-4 shrink-0 border border-primary/30 ${q.type === 'multiple' ? 'rounded-sm' : 'rounded-full'}`} />
                          <Input
                            value={option.text}
                            onChange={e => handleUpdateOption(q.id, option.id, e.target.value)}
                            onBlur={() => void persistQuestion(q)}
                            disabled={q.canEdit === false}
                            className="flex-1 h-8 border-transparent hover:border-border focus:border-primary bg-transparent"
                          />
                          <Button
                            variant="ghost" size="icon"
                            className="h-8 w-8 opacity-0 group-hover/option:opacity-100"
                            onClick={() => handleDeleteOption(q.id, option.id)}
                            disabled={q.canEdit === false}
                          >
                            <Trash2 className="h-3 w-3 text-muted-foreground" />
                          </Button>
                        </div>
                      ))}
                      <Button variant="outline" size="sm" onClick={() => handleAddOption(q.id)} disabled={q.canEdit === false} className="mt-2 text-muted-foreground border-dashed">
                        <Plus className="h-3 w-3 mr-2" /> {t.addOption}
                      </Button>
                    </div>
                  )}
                  {q.type === 'text' && (
                    <div className="border-b border-dashed border-muted-foreground/30 py-2">
                      <p className="text-muted-foreground italic text-sm">{t.openEndedHint}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <div className="flex justify-center pt-8">
          <Button onClick={handleAddQuestion} size="lg" className="rounded-full h-12 px-6 shadow-lg hover:shadow-xl transition-all">
            <Plus className="mr-2 h-5 w-5" /> {t.addQuestion}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
