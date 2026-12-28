import { useEffect, useState } from "react";
import type { Survey } from "./store";
import { useSurveysStore } from "./store";
import { fetchRemoteSurvey } from "./survey-api";

function toLocalSurvey(payload: Awaited<ReturnType<typeof fetchRemoteSurvey>>): Survey {
  return {
    code: payload.survey.code, title: payload.survey.title, description: payload.survey.description,
    theme: payload.survey.theme, createdAt: Date.parse(payload.survey.createdAt), questions: payload.questions, isOwner: payload.isOwner,
    responses: payload.myResponse ? [{ id: "mine", answers: payload.myResponse.answers, timestamp: Date.parse(payload.myResponse.updatedAt) }] : [],
  };
}

/** Hydrates a route from the server without removing the original local demo survey. */
export function useRemoteSurvey(code: string) {
  const replaceSurvey = useSurveysStore((state) => state.replaceSurvey);
  const localSurvey = useSurveysStore((state) => state.surveys[code]);
  const [loading, setLoading] = useState(!localSurvey);

  useEffect(() => {
    let active = true;
    fetchRemoteSurvey(code).then((payload) => {
      if (active) replaceSurvey(toLocalSurvey(payload));
    }).catch(() => {
      // The packaged DEMO01 survey remains available when no backend is running.
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [code, replaceSurvey]);

  return { survey: localSurvey, loading };
}
