import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Cookie, Shield, FileText, X } from "lucide-react";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import { LEGAL_VERSIONS } from "@/lib/legal-content";

const CONSENT_COOKIE_NAME = "linkflo_consent";
const CONSENT_VERSION = `${LEGAL_VERSIONS.disclaimer}-${LEGAL_VERSIONS.privacy}`;

export function hasUserConsented(): boolean {
  const consent = localStorage.getItem(CONSENT_COOKIE_NAME);
  if (!consent) return false;
  
  try {
    const parsed = JSON.parse(consent);
    return parsed.version === CONSENT_VERSION && parsed.accepted === true;
  } catch {
    return false;
  }
}

export function ConsentBanner() {
  const { user } = useAuth();
  const [visible, setVisible] = useState(false);
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!hasUserConsented()) {
        setVisible(true);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  const handleAccept = async () => {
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

    setVisible(false);
  };

  const handleDecline = () => {
    localStorage.setItem(CONSENT_COOKIE_NAME, JSON.stringify({
      version: CONSENT_VERSION,
      accepted: false,
      timestamp: new Date().toISOString(),
    }));
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 100 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 100 }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md z-50"
        >
          <Card className="shadow-lg border-2">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-full bg-primary/10">
                  <Cookie className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 space-y-4">
                  <div>
                    <h3 className="font-semibold text-foreground" data-testid="text-consent-title">
                      Welcome to LinkFlo
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      By using our service, you agree to our terms. We use cookies to improve your experience.
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 text-sm">
                    <Link 
                      href="/legal/disclaimer" 
                      className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
                      data-testid="link-view-disclaimer"
                    >
                      <FileText className="w-4 h-4" />
                      View Disclaimer
                    </Link>
                    <Link 
                      href="/legal/privacy" 
                      className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
                      data-testid="link-view-privacy"
                    >
                      <Shield className="w-4 h-4" />
                      View Privacy Policy
                    </Link>
                  </div>

                  <div className="flex items-start gap-2">
                    <Checkbox 
                      id="consent-agree" 
                      checked={agreed}
                      onCheckedChange={(checked) => setAgreed(checked === true)}
                      data-testid="checkbox-consent"
                    />
                    <Label 
                      htmlFor="consent-agree" 
                      className="text-sm text-muted-foreground cursor-pointer leading-tight"
                    >
                      I understand this is for entertainment purposes only and agree to the terms
                    </Label>
                  </div>

                  <div className="flex gap-2">
                    <Button 
                      onClick={handleAccept} 
                      disabled={!agreed}
                      className="flex-1"
                      data-testid="button-accept-consent"
                    >
                      Accept
                    </Button>
                    <Button 
                      variant="outline" 
                      onClick={handleDecline}
                      data-testid="button-decline-consent"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
