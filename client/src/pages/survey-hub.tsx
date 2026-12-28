import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { Edit3, Send, BarChart3 } from "lucide-react";
import { useRemoteSurvey } from "@/lib/use-remote-survey";
import { useT } from "@/lib/i18n";
import SharePanel from "@/components/share-panel";
import { dismissNewRecoveryKey, getNewRecoveryKey, saveOwnerRecoveryKey, surveyRequest } from "@/lib/survey-api";

export default function SurveyHub() {
  const params = useParams<{ code: string }>();
  const code = params.code?.toUpperCase() ?? '';
  const [_, setLocation] = useLocation();
  const t = useT();
  const { survey, loading } = useRemoteSurvey(code);
  const [recoveryKey, setRecoveryKey] = useState("");
  const [newRecoveryKey, setNewRecoveryKey] = useState(() => getNewRecoveryKey(code));

  if (loading) return <div className="text-center py-20 text-muted-foreground">Loading…</div>;

  if (!survey) {
    return (
      <div className="text-center py-20 space-y-4">
        <p className="text-2xl font-serif text-muted-foreground">{t.notFound}</p>
        <p className="text-muted-foreground">{t.notFoundDesc(code)}</p>
        <Button variant="outline" onClick={() => setLocation('/')}>{t.backHome}</Button>
      </div>
    );
  }

  const exportData = async () => {
    try {
      const data = await surveyRequest<unknown>(`/api/surveys/${code}/export`);
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a"); link.href = url; link.download = `votum-${code}-raw-data.json`; link.click(); URL.revokeObjectURL(url);
    } catch { alert(t.exportFailed); }
  };

  const deleteSurvey = async () => {
    if (!window.confirm(t.deleteConfirm)) return;
    try { await surveyRequest(`/api/surveys/${code}`, { method: "DELETE" }); setLocation("/"); }
    catch { alert(t.exportFailed); }
  };

  const restoreOwner = () => {
    if (!recoveryKey.trim()) return;
    saveOwnerRecoveryKey(code, recoveryKey.trim());
    window.location.reload();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center min-h-[70vh] text-center space-y-12"
    >
      <div className="space-y-4">
        <span className="inline-block font-mono text-xs font-bold tracking-[0.3em] border border-border px-3 py-1 text-muted-foreground">
          {code}
        </span>
        <h1 className="text-4xl md:text-6xl font-serif font-bold text-primary leading-tight">
          {survey.title || '—'}
        </h1>
        {survey.description && (
          <p className="text-lg text-muted-foreground max-w-lg mx-auto">{survey.description}</p>
        )}
        <p className="text-sm text-muted-foreground">
          {t.questionsCount(survey.questions.length)} · {t.respondentsCount(survey.responses.length)}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-2xl">
        <Button
          size="lg"
          variant="outline"
          className="h-16 flex-col gap-1 border-2 hover:border-primary hover:bg-primary hover:text-primary-foreground transition-all"
          onClick={() => setLocation(`/survey/${code}/design`)}
        >
          <Edit3 className="h-5 w-5" />
          <span className="text-sm font-medium">{t.designSurvey}</span>
        </Button>
        <Button
          size="lg"
          className="h-16 flex-col gap-1"
          onClick={() => setLocation(`/survey/${code}/take`)}
        >
          <Send className="h-5 w-5" />
          <span className="text-sm font-medium">{t.fillSurvey}</span>
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="h-16 flex-col gap-1 border-2 hover:border-primary hover:bg-primary hover:text-primary-foreground transition-all"
          onClick={() => setLocation(`/survey/${code}/results`)}
        >
          <BarChart3 className="h-5 w-5" />
          <span className="text-sm font-medium">{t.viewResults}</span>
        </Button>
      </div>

      {newRecoveryKey && (
        <div className="w-full max-w-2xl rounded-2xl border border-primary/30 bg-primary/5 p-5 text-left">
          <p className="text-sm font-semibold mb-2">{t.saveRecoveryKey}</p>
          <p className="text-xs text-muted-foreground mb-3">{t.saveRecoveryKeyHint}</p>
          <code className="block overflow-x-auto rounded-md bg-background p-3 text-xs select-all">{newRecoveryKey}</code>
          <Button className="mt-3" size="sm" onClick={() => { dismissNewRecoveryKey(code); setNewRecoveryKey(null); }}>{t.savedRecoveryKey}</Button>
        </div>
      )}

      {survey.isOwner ? (
        <div className="w-full max-w-2xl rounded-2xl border border-border bg-secondary/30 p-5 text-left">
          <p className="text-sm font-semibold mb-3">{t.ownerTools}</p>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => void exportData()}>{t.exportData}</Button>
            <Button variant="destructive" onClick={() => void deleteSurvey()}>{t.deleteSurvey}</Button>
          </div>
        </div>
      ) : (
        <div className="w-full max-w-2xl rounded-2xl border border-border bg-secondary/20 p-5 text-left">
          <p className="text-sm font-semibold mb-2">{t.restoreOwner}</p>
          <p className="text-xs text-muted-foreground mb-3">{t.restoreOwnerHint}</p>
          <div className="flex gap-2">
            <input value={recoveryKey} onChange={(event) => setRecoveryKey(event.target.value)} placeholder={t.recoveryKeyPlaceholder} className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm" />
            <Button variant="outline" onClick={restoreOwner}>{t.restoreOwnerBtn}</Button>
          </div>
        </div>
      )}

      <SharePanel code={code} />
    </motion.div>
  );
}
