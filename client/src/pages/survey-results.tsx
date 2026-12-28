import { useEffect, useState } from 'react';
import { useParams, useLocation } from 'wouter';
import { useRemoteSurvey } from '@/lib/use-remote-survey';
import { useT } from '@/lib/i18n';
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import SharePanel from "@/components/share-panel";
import { surveyRequest } from '@/lib/survey-api';

type RemoteResults = { participantCount: number; questions: Array<{ questionId: string; type: 'single' | 'multiple' | 'text'; counts?: Record<string, number>; responseCount?: number }> };

export default function SurveyResults() {
  const params = useParams<{ code: string }>();
  const code = params.code?.toUpperCase() ?? '';
  const [_, setLocation] = useLocation();
  const t = useT();

  const { survey, loading } = useRemoteSurvey(code);
  const [remoteResults, setRemoteResults] = useState<RemoteResults | null>(null);

  useEffect(() => {
    if (code === 'DEMO01') return;
    surveyRequest<RemoteResults>(`/api/surveys/${code}/results`).then(setRemoteResults).catch(() => setRemoteResults(null));
  }, [code]);

  if (loading) return <div className="text-center py-20 text-muted-foreground">Loading…</div>;

  if (!survey) {
    return (
      <div className="text-center py-20 space-y-4">
        <p className="text-2xl font-serif text-muted-foreground">{t.notFound}</p>
        <Button variant="outline" onClick={() => setLocation('/')}>{t.backHome}</Button>
      </div>
    );
  }

  const { title, questions, responses, theme } = survey;

  const getStats = (questionId: string) => {
    const question = questions.find(q => q.id === questionId);
    if (!question) return null;

    if (question.type === 'text') {
      const remote = remoteResults?.questions.find((item) => item.questionId === questionId);
      if (remote) return { type: 'text', responseCount: remote.responseCount ?? 0 };
      const answers = responses
        .map(r => r.answers.find(a => a.questionId === questionId)?.value)
        .filter(Boolean) as string[];
      return { type: 'text', answers };
    }

    const total = responses.length;
    const remote = remoteResults?.questions.find((item) => item.questionId === questionId);
    if (remote?.counts) {
      const participantCount = remoteResults?.participantCount ?? 0;
      const data = question.options?.map((opt) => ({ name: opt.text, count: remote.counts?.[opt.id] ?? 0, percentage: participantCount === 0 ? 0 : Math.round(((remote.counts?.[opt.id] ?? 0) / participantCount) * 100) })) || [];
      return { type: 'chart', data, total: participantCount };
    }
    const counts: Record<string, number> = {};
    question.options?.forEach(opt => { counts[opt.id] = 0; });
    responses.forEach(r => {
      const ans = r.answers.find(a => a.questionId === questionId);
      if (!ans) return;
      const values = Array.isArray(ans.value) ? ans.value : [ans.value];
      values.forEach(v => { if (counts[v] !== undefined) counts[v]++; });
    });
    const data = question.options?.map(opt => ({
      name: opt.text,
      count: counts[opt.id],
      percentage: total === 0 ? 0 : Math.round((counts[opt.id] / total) * 100),
    })) || [];
    return { type: 'chart', data, total };
  };

  const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))'];

  return (
    <div className={`theme-${theme}`}>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-10 pb-20">
        <div className="text-center space-y-3 mb-12 border-b border-border pb-8">
          <span className="inline-block font-mono text-xs font-bold tracking-[0.3em] border border-border px-3 py-1 text-muted-foreground">
            {code}
          </span>
          <h2 className="text-xs font-bold tracking-[0.2em] text-muted-foreground uppercase">{t.liveResults}</h2>
          <h1 className="text-3xl md:text-5xl font-serif font-bold text-primary">{title || '—'}</h1>
          <p className="text-lg text-muted-foreground mt-4">{t.respondents(remoteResults?.participantCount ?? responses.length)}</p>
          <div className="flex justify-center pt-2">
            <SharePanel code={code} />
          </div>
        </div>

        {questions.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <p>{t.noQuestions}</p>
            <Button variant="link" onClick={() => setLocation(`/survey/${code}/design`)}>{t.goDesign}</Button>
          </div>
        )}

        <div className="grid gap-12">
          {questions.map((q, index) => {
            const stats = getStats(q.id);
            if (!stats) return null;
            return (
              <motion.div
                key={q.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
              >
                <div className="flex items-baseline gap-4 mb-6">
                  <span className="font-serif text-2xl text-muted-foreground/30 font-bold">
                    {(index + 1).toString().padStart(2, '0')}
                  </span>
                  <h3 className="text-xl font-medium text-foreground">{q.title}</h3>
                </div>

                {stats.type === 'text' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pl-10">
                    {'answers' in stats && (stats.answers as string[]).map((ans, i) => (
                      <div key={i} className="p-4 bg-secondary/40 border border-border/50 text-sm font-medium italic text-foreground">
                        "{ans}"
                      </div>
                    ))}
                    {'responseCount' in stats && <p className="text-muted-foreground pl-2">{t.textResponsesSummary(stats.responseCount as number)}</p>}
                    {'answers' in stats && (stats.answers as string[]).length === 0 && (
                      <p className="text-muted-foreground pl-2">{t.noAnswers}</p>
                    )}
                  </div>
                ) : (
                  <div className="pl-0 md:pl-10 grid md:grid-cols-2 gap-8 items-center">
                    <div className="h-[200px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stats.data as any[]}>
                          <XAxis dataKey="name" hide />
                          <Tooltip
                            cursor={{ fill: 'transparent' }}
                            content={({ active, payload }) => {
                              if (active && payload && payload.length) {
                                return (
                                  <div className="bg-popover text-popover-foreground text-xs p-2 shadow-xl border border-border">
                                    <p className="font-bold">{payload[0].payload.name}</p>
                                    <p>{payload[0].value} 票</p>
                                  </div>
                                );
                              }
                              return null;
                            }}
                          />
                          <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                            {(stats.data as any[]).map((_, i) => (
                              <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-4">
                      {(stats.data as any[]).map((item, i) => (
                        <div key={i} className="space-y-1">
                          <div className="flex justify-between text-sm">
                            <span className="font-medium truncate pr-4 text-foreground">{item.name}</span>
                            <span className="font-mono text-muted-foreground">{item.percentage}%</span>
                          </div>
                          <Progress value={item.percentage} className="h-1 bg-secondary" indicatorClassName={`bg-[${COLORS[i % COLORS.length]}]`} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
