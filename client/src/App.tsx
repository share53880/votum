import { Switch, Route, Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Edit3, Send, BarChart3, Languages } from "lucide-react";
import { AnimatePresence } from "framer-motion";

import Home from "@/pages/home";
import SurveyHub from "@/pages/survey-hub";
import SurveyDesign from "@/pages/survey-design";
import SurveyTake from "@/pages/survey-take";
import SurveyResults from "@/pages/survey-results";
import NotFound from "@/pages/not-found";
import { Toaster } from "@/components/ui/toaster";
import { useSurveysStore } from "@/lib/store";
import { useT } from "@/lib/i18n";

function NavBar() {
  const [location] = useLocation();
  const lang = useSurveysStore(s => s.lang);
  const setLang = useSurveysStore(s => s.setLang);
  const t = useT();
  const surveyMatch = location.match(/^\/survey\/([A-Z0-9]+)(\/.*)?$/);
  const code = surveyMatch ? surveyMatch[1] : null;
  const sub = surveyMatch ? surveyMatch[2] : null;

  return (
    <nav className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <Link href="/" className="font-serif text-2xl font-bold tracking-tighter hover:opacity-70 transition-opacity">
          VOTUM.
        </Link>

        <div className="flex items-center gap-1 md:gap-2">
          {code && (
            <>
              <span className="hidden sm:inline text-xs text-muted-foreground font-mono border border-border px-2 py-1 mr-1">
                {code}
              </span>
              <Link href={`/survey/${code}/design`}>
                <Button variant={sub === '/design' ? 'default' : 'ghost'} size="sm" className="gap-1.5">
                  <Edit3 className="h-4 w-4" />
                  <span className="hidden sm:inline">{t.navDesign}</span>
                </Button>
              </Link>
              <Link href={`/survey/${code}/take`}>
                <Button variant={sub === '/take' ? 'default' : 'ghost'} size="sm" className="gap-1.5">
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">{t.navTake}</span>
                </Button>
              </Link>
              <Link href={`/survey/${code}/results`}>
                <Button variant={sub === '/results' ? 'default' : 'ghost'} size="sm" className="gap-1.5">
                  <BarChart3 className="h-4 w-4" />
                  <span className="hidden sm:inline">{t.navResults}</span>
                </Button>
              </Link>
              <div className="w-px h-5 bg-border mx-1" />
            </>
          )}
          {/* Language toggle */}
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 font-mono text-xs"
            onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}
            title={lang === 'zh' ? 'Switch to English' : '切换为中文'}
          >
            <Languages className="h-4 w-4" />
            {lang === 'zh' ? 'EN' : '中文'}
          </Button>
        </div>
      </div>
    </nav>
  );
}

function Router() {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary selection:text-primary-foreground">
      <NavBar />
      <main className="container mx-auto px-4 py-8 max-w-4xl">
        <AnimatePresence mode="wait">
          <Switch>
            <Route path="/" component={Home} />
            <Route path="/survey/:code" component={SurveyHub} />
            <Route path="/survey/:code/design" component={SurveyDesign} />
            <Route path="/survey/:code/take" component={SurveyTake} />
            <Route path="/survey/:code/results" component={SurveyResults} />
            <Route component={NotFound} />
          </Switch>
        </AnimatePresence>
      </main>
      <Toaster />
    </div>
  );
}

export default Router;
