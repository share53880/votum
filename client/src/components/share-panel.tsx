import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Share2, Copy, Check } from "lucide-react";
import { QRCodeSVG } from 'qrcode.react';
import { useToast } from "@/hooks/use-toast";
import { useT } from "@/lib/i18n";

interface SharePanelProps {
  code: string;
}

export default function SharePanel({ code }: SharePanelProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const { toast } = useToast();
  const t = useT();

  const surveyUrl = `${window.location.origin}/survey/${code}/take`;
  const designUrl = `${window.location.origin}/survey/${code}/design`;

  const copyCode = async () => {
    await navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
    toast({ title: t.codeCopied });
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(surveyUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
    toast({ title: t.linkCopied });
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2 border-2">
          <Share2 className="h-4 w-4" />
          {t.share}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">{t.shareTitle}</DialogTitle>
        </DialogHeader>

        <div className="space-y-8 py-4">
          {/* Code */}
          <div className="text-center space-y-3">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-widest">{t.surveyCode}</p>
            <div className="inline-flex items-center gap-3">
              <span className="font-mono text-5xl font-bold tracking-[0.25em] text-primary">{code}</span>
              <Button variant="ghost" size="icon" onClick={copyCode} className="h-10 w-10">
                {copiedCode ? <Check className="h-5 w-5 text-green-500" /> : <Copy className="h-5 w-5" />}
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">{t.codeDesc}</p>
          </div>

          {/* QR to fill */}
          <div className="flex flex-col items-center gap-4 border-t pt-6">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-widest">{t.scanToFill}</p>
            <div className="p-4 bg-white rounded-lg border">
              <QRCodeSVG value={surveyUrl} size={160} level="M" includeMargin={false} />
            </div>
            <p className="text-xs text-muted-foreground text-center">{t.scanToFillDesc}</p>
          </div>

          {/* QR to design */}
          <div className="flex flex-col items-center gap-4 border-t pt-6">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-widest">{t.scanToDesign}</p>
            <div className="p-4 bg-white rounded-lg border">
              <QRCodeSVG value={designUrl} size={130} level="M" includeMargin={false} />
            </div>
            <p className="text-xs text-muted-foreground text-center">{t.scanToDesignDesc}</p>
          </div>

          {/* Copy link */}
          <div className="border-t pt-6 space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-widest">{t.fillLink}</p>
            <div className="flex gap-2">
              <Input readOnly value={surveyUrl} className="font-mono text-xs flex-1" />
              <Button variant="outline" size="icon" onClick={copyLink} className="shrink-0">
                {copiedLink ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
