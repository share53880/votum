import { useEffect, useState } from 'react';
import { useParams, useLocation } from 'wouter';
import { useSurveysStore, Answer } from '@/lib/store';
import { useRemoteSurvey } from '@/lib/use-remote-survey';
import { surveyRequest } from '@/lib/survey-api';
import { useT } from '@/lib/i18n';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { ArrowRight, Loader2 } from "lucide-react";
import SharePanel from "@/components/share-panel";

export default function SurveyTake() {
  const params = useParams<{ code: string }>();
  const code = params.code?.toUpperCase() ?? '';
  const [_, setLocation] = useLocation();
  const { toast } = useToast();
  const t = useT();

  const store = useSurveysStore();
  const { survey, loading } = useRemoteSurvey(code);

  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const previous = survey?.responses[0]?.answers;
    if (previous) setAnswers(Object.fromEntries(previous.map((answer) => [answer.questionId, answer.value])));
  }, [code, survey?.responses]);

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

  if (questions.length === 0) {
    return (
      <div className={`theme-${theme} text-center py-20 space-y-4`}>
        <p className="text-2xl font-serif text-muted-foreground">{t.noQuestions}</p>
        <p className="text-muted-foreground">{t.noQuestionsDesc}</p>
        <Button variant="outline" onClick={() => setLocation(`/survey/${code}/design`)}>{t.goDesign}</Button>
      </div>
    );
  }

  const handleSingleChange = (qId: string, value: string) =>
    setAnswers(prev => ({ ...prev, [qId]: value }));

  const handleMultipleChange = (qId: string, value: string, checked: boolean) =>
    setAnswers(prev => {
      const current = (prev[qId] as string[]) || [];
      return { ...prev, [qId]: checked ? [...current, value] : current.filter(v => v !== value) };
    });

  const handleTextChange = (qId: string, value: string) =>
    setAnswers(prev => ({ ...prev, [qId]: value }));

  const handleSubmit = async () => {
    const missing = questions.filter(q => q.required && (!answers[q.id] || (Array.isArray(answers[q.id]) && answers[q.id].length === 0)));
    if (missing.length > 0) {
      toast({ title: t.requiredError, description: t.requiredErrorDesc, variant: 'destructive' });
      return;
    }
    setIsSubmitting(true);
    const formattedAnswers: Answer[] = Object.entries(answers).map(([qId, value]) => ({ questionId: qId, value }));
    try {
      await surveyRequest(`/api/surveys/${code}/my-response`, { method: 'PUT', body: JSON.stringify({ answers: formattedAnswers }) });
      store.replaceSurvey({ ...survey, responses: [{ id: 'mine', answers: formattedAnswers, timestamp: Date.now() }] });
    } catch {
      if (code === 'DEMO01') store.addResponse(code, { id: Math.random().toString(36).substr(2, 9), answers: formattedAnswers, timestamp: Date.now() });
      else { toast({ title: 'Unable to submit', description: 'Please check the connection and try again.', variant: 'destructive' }); setIsSubmitting(false); return; }
    }
    toast({ title: t.submitSuccess, description: t.submitSuccessDesc });
    setTimeout(() => setLocation(`/survey/${code}/results`), 1000);
  };

  return (
    <div className={`theme-${theme}`}>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-2xl mx-auto space-y-10 pb-20">
        <div className="text-center space-y-4 mb-12">
          <span className="inline-block font-mono text-xs font-bold tracking-[0.3em] border border-border px-3 py-1 text-muted-foreground">
            {code}
          </span>
          <h1 className="text-4xl font-serif font-bold text-primary">{title || '—'}</h1>
          {description && <p className="text-muted-foreground text-lg leading-relaxed">{description}</p>}
          <div className="flex justify-center pt-2">
            <SharePanel code={code} />
          </div>
        </div>

        <div className="space-y-12">
          {questions.map((q, index) => (
            <motion.div
              key={q.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: index * 0.08 }}
            >
              <div className="space-y-4">
                <div className="flex items-baseline gap-4 border-b border-border pb-4 mb-6">
                  <span className="font-serif text-3xl font-bold text-muted-foreground/20">
                    {(index + 1).toString().padStart(2, '0')}
                  </span>
                  <h2 className="text-xl font-medium leading-snug text-foreground">
                    {q.title}
                    {q.required && <span className="text-destructive ml-1">*</span>}
                  </h2>
                </div>

                <div className="pl-12">
                  {q.type === 'single' && (
                    <RadioGroup onValueChange={val => handleSingleChange(q.id, val)}>
                      <div className="space-y-3">
                        {q.options?.map(opt => (
                          <div key={opt.id} className="flex items-center space-x-3 group cursor-pointer">
                            <RadioGroupItem value={opt.id} id={`${q.id}-${opt.id}`} />
                            <Label htmlFor={`${q.id}-${opt.id}`} className="text-lg font-normal cursor-pointer group-hover:text-primary transition-colors">
                              {opt.text}
                            </Label>
                          </div>
                        ))}
                      </div>
                    </RadioGroup>
                  )}

                  {q.type === 'multiple' && (
                    <div className="space-y-3">
                      {q.options?.map(opt => (
                        <div key={opt.id} className="flex items-center space-x-3 group">
                          <Checkbox
                            id={`${q.id}-${opt.id}`}
                            onCheckedChange={checked => handleMultipleChange(q.id, opt.id, checked as boolean)}
                          />
                          <Label htmlFor={`${q.id}-${opt.id}`} className="text-lg font-normal cursor-pointer group-hover:text-primary transition-colors">
                            {opt.text}
                          </Label>
                        </div>
                      ))}
                    </div>
                  )}

                  {q.type === 'text' && (
                    <Textarea
                      placeholder={t.answerPlaceholder}
                      className="resize-none min-h-[120px] text-lg bg-secondary/30 border-transparent focus:border-primary transition-all"
                      onChange={e => handleTextChange(q.id, e.target.value)}
                    />
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="flex justify-end pt-12 border-t border-border mt-12">
          <Button
            size="lg"
            className="h-14 px-10 text-lg rounded-full shadow-xl hover:shadow-2xl transition-all"
            onClick={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting
              ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> {t.submitting}</>
              : <>{t.submitSurvey} <ArrowRight className="ml-2 h-5 w-5" /></>}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
