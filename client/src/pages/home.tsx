import { useState, useEffect } from 'react';
import { Input } from "@/components/ui/input";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { ArrowRight, Plus, Hash, Globe2, ShieldCheck, Layers } from "lucide-react";
import { createRemoteSurvey } from '@/lib/survey-api';
import { useT } from '@/lib/i18n';
import { useToast } from "@/hooks/use-toast";

export default function Home() {
  const [code, setCode] = useState('');
  const [_, setLocation] = useLocation();
  const { toast } = useToast();
  const t = useT();

  // Apple-style page background — only on home
  useEffect(() => {
    const prev = document.body.style.background;
    document.body.style.background = '#f5f5f7';
    return () => { document.body.style.background = prev; };
  }, []);

  const handleCreate = async () => {
    try {
      const newCode = await createRemoteSurvey();
      setLocation(`/survey/${newCode}`);
    } catch {
      toast({ title: 'Unable to create survey', description: 'Please check the connection and try again.', variant: 'destructive' });
    }
  };

  const handleJoin = () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      toast({ title: t.notFound, variant: 'destructive' });
      return;
    }
    setLocation(`/survey/${trimmed}`);
  };

  const features = [
    { icon: Globe2, title: t.featureGlobal, desc: t.featureGlobalDesc, color: '#0071e3' },
    { icon: ShieldCheck, title: t.featureAnon, desc: t.featureAnonDesc, color: '#6e3aff' },
    { icon: Layers, title: t.featureInsight, desc: t.featureInsightDesc, color: '#bf5af2' },
  ];

  return (
    // Break out of the container's padding to use the full width
    <div className="-mx-4 -mt-8" style={{ background: '#f5f5f7', minHeight: 'calc(100vh - 64px)' }}>

      {/* ── Hero ──────────────────────────────────────────────── */}
      <motion.section
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: [0.25, 0.1, 0.25, 1] }}
        className="text-center px-6 pt-16 pb-10"
      >
        <p className="text-xs font-semibold tracking-[0.2em] uppercase mb-5"
          style={{ color: '#aeaeb2' }}>
          {t.tagline}
        </p>
        <h1 style={{
          fontSize: 'clamp(3rem, 8vw, 6rem)',
          fontWeight: 700,
          color: '#1d1d1f',
          lineHeight: 1.05,
          letterSpacing: '-0.02em',
          fontFamily: '"Songti SC", "STSong", Georgia, serif',
          marginBottom: '1.25rem',
        }}>
          {t.heroTitle}
          <br />
          <span style={{ color: '#86868b', fontStyle: 'italic', fontWeight: 400 }}>
            {t.heroSub}
          </span>
        </h1>
        <p style={{ fontSize: 19, color: '#6e6e73', maxWidth: 500, margin: '0 auto', lineHeight: 1.65 }}>
          {t.heroDesc}
        </p>
      </motion.section>

      {/* ── Main Cards ────────────────────────────────────────── */}
      <motion.section
        initial={{ opacity: 0, y: 36 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.18, duration: 0.8, ease: [0.25, 0.1, 0.25, 1] }}
        className="px-4 pb-3"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-4xl mx-auto">

          {/* Create — soft lavender card */}
          <div
            className="group relative overflow-hidden select-none"
            onClick={handleCreate}
            style={{
              borderRadius: 20,
              background: 'linear-gradient(160deg, #eeeaf5 0%, #e8e2f0 55%, #dfd8ea 100%)',
              padding: '48px 44px 44px',
              minHeight: 360,
              boxShadow: '0 4px 24px rgba(53,43,78,0.10), 0 1px 0 rgba(255,255,255,0.38) inset',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              transition: 'transform 0.3s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.3s ease',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLDivElement).style.transform = 'scale(1.018)';
              (e.currentTarget as HTMLDivElement).style.boxShadow = '0 12px 40px rgba(53,43,78,0.15), 0 1px 0 rgba(255,255,255,0.48) inset';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLDivElement).style.transform = 'scale(1)';
              (e.currentTarget as HTMLDivElement).style.boxShadow = '0 4px 24px rgba(53,43,78,0.10), 0 1px 0 rgba(255,255,255,0.38) inset';
            }}
          >
            {/* Ambient top glow */}
            <div style={{
              position: 'absolute', top: 0, left: 0, right: 0, height: 200,
              background: 'radial-gradient(ellipse 100% 120% at 50% -30%, rgba(153,132,192,0.22) 0%, transparent 75%)',
              pointerEvents: 'none',
            }} />

            {/* Icon */}
            <div style={{
              width: 50, height: 50, borderRadius: 14,
              background: 'linear-gradient(135deg, #ddd4ec 0%, #cec2e0 100%)',
              border: '1px solid rgba(95,70,133,0.14)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              marginBottom: 32, position: 'relative', zIndex: 1,
            }}>
              <Plus style={{ width: 22, height: 22, color: '#5d4a78' }} />
            </div>

            {/* Text */}
            <div style={{ flex: 1, position: 'relative', zIndex: 1 }}>
              <h2 style={{
                fontSize: 28, fontWeight: 700, color: '#2f293a', lineHeight: 1.2,
                fontFamily: '"Playfair Display", serif', marginBottom: 10,
              }}>
                {t.createNew}
              </h2>
              <p style={{ fontSize: 15, color: '#716a7b', lineHeight: 1.65 }}>
                {t.createDesc}
              </p>
            </div>

            {/* CTA */}
            <div className="flex items-center gap-1.5 mt-10" style={{
              color: '#6b538c', fontSize: 15, fontWeight: 600,
              position: 'relative', zIndex: 1,
            }}>
              {t.createBtn}
              <ArrowRight style={{ width: 15, height: 15, transition: 'transform 0.2s' }}
                className="group-hover:translate-x-1" />
            </div>
          </div>

          {/* Join — adjacent soft gray-lilac card */}
          <div style={{
            borderRadius: 20, background: '#e9ebf0',
            padding: '48px 44px 44px', minHeight: 360,
            boxShadow: '0 4px 24px rgba(45,52,69,0.08)',
            display: 'flex', flexDirection: 'column',
          }}>
            {/* Icon */}
            <div style={{
              width: 50, height: 50, borderRadius: 14,
              background: 'linear-gradient(135deg, #f0eeff 0%, #e2d8ff 100%)',
              border: '1px solid rgba(100,60,200,0.12)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              marginBottom: 32,
            }}>
              <Hash style={{ width: 22, height: 22, color: '#5e35c0' }} />
            </div>

            {/* Text */}
            <div>
              <h2 style={{
                fontSize: 28, fontWeight: 700, color: '#1d1d1f', lineHeight: 1.2,
                fontFamily: '"Playfair Display", serif', marginBottom: 10,
              }}>
                {t.joinExisting}
              </h2>
              <p style={{ fontSize: 15, color: '#6e6e73', lineHeight: 1.65, marginBottom: 28 }}>
                {t.joinDesc}
              </p>
            </div>

            {/* Input + button */}
            <div className="space-y-2.5 mt-auto">
              <Input
                value={code}
                onChange={e => setCode(e.target.value.toUpperCase())}
                onKeyDown={e => e.key === 'Enter' && handleJoin()}
                placeholder={t.joinPlaceholder}
                maxLength={6}
                style={{
                  height: 52, textAlign: 'center',
                  fontSize: 20, fontFamily: '"Noto Sans SC", monospace', fontWeight: 700,
                  letterSpacing: '0.28em', borderRadius: 12,
                  border: '1.5px solid rgba(0,0,0,0.1)',
                  background: '#f5f5f7', color: '#1d1d1f',
                }}
                className="focus-visible:ring-2 focus-visible:ring-violet-400/50 focus-visible:border-violet-400"
              />
              <button
                onClick={handleJoin}
                className="w-full flex items-center justify-center gap-2 transition-all duration-150 active:scale-[0.98] hover:brightness-110"
                style={{
                  height: 52, borderRadius: 12, fontSize: 15, fontWeight: 600,
                  background: 'linear-gradient(135deg, #6040c8 0%, #4a2eaa 100%)',
                  color: '#ffffff', border: 'none', cursor: 'pointer',
                  boxShadow: '0 2px 12px rgba(96,64,200,0.35)',
                }}
              >
                {t.joinBtn}
                <ArrowRight style={{ width: 15, height: 15 }} />
              </button>
            </div>

            <p style={{ fontSize: 12, color: '#aeaeb2', marginTop: 16 }}>
              {t.demoCode}：
              <button onClick={() => setCode('DEMO01')} style={{
                fontFamily: 'monospace', fontWeight: 700, color: '#6040c8',
                textDecoration: 'underline', background: 'none', border: 'none',
                cursor: 'pointer', fontSize: 12,
              }}>
                DEMO01
              </button>
            </p>
          </div>
        </div>
      </motion.section>

      {/* ── Feature Cards ─────────────────────────────────────── */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.38, duration: 0.7 }}
        className="px-4 pb-14 pt-3"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 max-w-4xl mx-auto">
          {features.map((f, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.46 + i * 0.07, duration: 0.55 }}
              style={{
                borderRadius: 16, background: '#eaebef',
                padding: '28px 28px 32px',
                boxShadow: '0 2px 12px rgba(0,0,0,0.05)',
              }}
            >
              <div style={{
                width: 40, height: 40, borderRadius: 11,
                background: `${f.color}14`,
                border: `1px solid ${f.color}22`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                marginBottom: 16,
              }}>
                <f.icon style={{ width: 18, height: 18, color: f.color }} />
              </div>
              <h3 style={{ fontSize: 15, fontWeight: 600, color: '#1d1d1f', marginBottom: 6 }}>
                {f.title}
              </h3>
              <p style={{ fontSize: 13, color: '#6e6e73', lineHeight: 1.65 }}>
                {f.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </motion.section>

    </div>
  );
}
