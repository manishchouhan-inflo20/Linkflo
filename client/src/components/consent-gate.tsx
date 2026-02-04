import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Shield, FileText, AlertTriangle } from "lucide-react";
import { Link } from "wouter";
import { useState } from "react";
import { hasUserConsented } from "@/components/consent-banner";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import { LEGAL_VERSIONS } from "@/lib/legal-content";

const CONSENT_COOKIE_NAME = "linkflo_consent";
const CONSENT_VERSION = `${LEGAL_VERSIONS.disclaimer}-${LEGAL_VERSIONS.privacy}`;

interface ConsentGateProps {
  children: React.ReactNode;
  feature?: string;
}

export function ConsentGate({ children, feature = "this feature" }: ConsentGateProps) {
  const { user } = useAuth();
  const [hasConsent, setHasConsent] = useState(hasUserConsented);
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleAccept = async () => {
    setSaving(true);
    
    localStorage.setItem(CONSENT_COOKIE_NAME, JSON.stringify({
      version: CONSENT_VERSION,
      accepted: true,
      timestamp: new Date().toISOString(),
    }));

    document.cookie = `${CONSENT_COOKIE_NAME}=true; max-age=31536000; path=/; SameSite=Lax`;

    if (user) {
      try {
        await apiRequest("POST", "/api/consent", {
          disclaimerVersion: LEGAL_VERSIONS.disclaimer,
          privacyVersion: LEGAL_VERSIONS.privacy,
        });
      } catch (error) {
        console.error("Failed to sync consent to server:", error);
      }
    }

    setHasConsent(true);
    setSaving(false);
  };

  if (hasConsent) {
    return <>{children}</>;
  }

  return (
    <div className="container max-w-xl mx-auto px-4 py-8">
      <Card>
        <CardHeader className="text-center">
          <div className="mx-auto w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center mb-4">
            <AlertTriangle className="w-8 h-8 text-amber-600 dark:text-amber-400" />
          </div>
          <CardTitle>Accept Terms to Continue</CardTitle>
          <CardDescription>
            Please review and accept our terms before using {feature}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-muted/50 rounded-lg p-4 space-y-3">
            <p className="text-sm text-muted-foreground">
              LinkFlo is provided for <strong>entertainment purposes only</strong>. 
              By using this service, you acknowledge that:
            </p>
            <ul className="text-sm text-muted-foreground list-disc list-inside space-y-1">
              <li>This is not a secure communication tool</li>
              <li>No warranties are provided for message delivery</li>
              <li>You are responsible for the content you share</li>
            </ul>
          </div>

          <div className="flex flex-col gap-3">
            <Link 
              href="/legal/disclaimer" 
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
              data-testid="link-view-disclaimer"
            >
              <FileText className="w-4 h-4" />
              Read Full Disclaimer
            </Link>
            <Link 
              href="/legal/privacy" 
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
              data-testid="link-view-privacy"
            >
              <Shield className="w-4 h-4" />
              Read Privacy Policy
            </Link>
          </div>

          <div className="flex items-start gap-2 p-3 border rounded-lg">
            <Checkbox 
              id="gate-consent-agree" 
              checked={agreed}
              onCheckedChange={(checked) => setAgreed(checked === true)}
              data-testid="checkbox-gate-consent"
            />
            <Label 
              htmlFor="gate-consent-agree" 
              className="text-sm text-muted-foreground cursor-pointer leading-tight"
            >
              I have read and agree to the Disclaimer and Privacy Policy. I understand this service is for entertainment purposes only.
            </Label>
          </div>

          <Button 
            onClick={handleAccept} 
            disabled={!agreed || saving}
            className="w-full"
            size="lg"
            data-testid="button-accept-gate-consent"
          >
            {saving ? "Saving..." : "Accept & Continue"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
