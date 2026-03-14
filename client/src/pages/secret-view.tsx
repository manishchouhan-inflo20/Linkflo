import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { decryptMessage, type EncryptedPayload } from "@/lib/crypto";
import { Lock, Eye, Clock, AlertTriangle, Copy, Check, Unlock, Shield, Key } from "lucide-react";
import { GlyphDisplay } from "@/components/glyph-display";
import { motion } from "framer-motion";
import { Link } from "wouter";

interface SecretData {
  encryptedPayload: string;
  accessMode: string;
  recipients: unknown[];
  glyphSequence: string[];
  viewCount: number;
  maxViews: number;
  destructMode: string;
  expiresAt: string;
  createdAt: string;
}

type ViewState = "loading" | "confirm" | "need-key" | "revealed" | "destroyed" | "expired" | "not-found" | "error";

export default function SecretView() {
  const { shortCode } = useParams<{ shortCode: string }>();
  const { toast } = useToast();
  
  const [viewState, setViewState] = useState<ViewState>("loading");
  const [secretData, setSecretData] = useState<SecretData | null>(null);
  const [decryptedMessage, setDecryptedMessage] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [passphrase, setPassphrase] = useState<string>("");
  const [manualPassphrase, setManualPassphrase] = useState<string>("");

  useEffect(() => {
    // Extract passphrase from URL fragment
    const hash = window.location.hash.slice(1);
    if (hash) {
      setPassphrase(hash);
    }
    fetchSecret();
  }, [shortCode]);

  const fetchSecret = async () => {
    try {
      const response = await fetch(`/api/secrets/${shortCode}`);
      
      if (response.status === 404) {
        setViewState("not-found");
        return;
      }
      
      if (response.status === 410) {
        const data = await response.json();
        if (data.message?.includes("expired")) {
          setViewState("expired");
        } else {
          setViewState("destroyed");
        }
        return;
      }
      
      if (!response.ok) {
        throw new Error("Failed to fetch secret");
      }
      
      const data: SecretData = await response.json();
      setSecretData(data);
      setViewState("confirm");
    } catch (error) {
      setErrorMessage("Failed to load secret");
      setViewState("error");
    }
  };

  const handleReveal = async () => {
    if (!secretData) return;

    const keyToUse = passphrase || manualPassphrase;
    if (!keyToUse) {
      setViewState("need-key");
      return;
    }

    try {
      const payload: EncryptedPayload = JSON.parse(secretData.encryptedPayload);
      const decrypted = await decryptMessage(payload, keyToUse);
      setDecryptedMessage(decrypted);
      setViewState("revealed");
      fetch(`/api/secrets/${shortCode}/revealed`, { method: "POST" }).catch(() => {});
    } catch (error) {
      toast({
        title: "Decryption Failed",
        description: "Invalid decryption key. Please check the link or enter the correct key.",
        variant: "destructive",
      });
      if (passphrase) {
        setViewState("need-key");
      } else {
        setErrorMessage("Invalid decryption key");
      }
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(decryptedMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({
      title: "Copied",
      description: "Message copied to clipboard",
    });
  };

  if (viewState === "loading") {
    return (
      <div className="container max-w-2xl mx-auto px-4 py-8">
        <Card>
          <CardContent className="pt-6 flex flex-col items-center justify-center min-h-[300px]">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-muted-foreground">Loading secret...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (viewState === "not-found") {
    return (
      <div className="container max-w-2xl mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card>
            <CardContent className="pt-6 text-center">
              <div className="mx-auto w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center mb-4">
                <AlertTriangle className="w-8 h-8 text-amber-600 dark:text-amber-400" />
              </div>
              <h2 className="text-xl font-semibold mb-2">Secret Not Found</h2>
              <p className="text-muted-foreground mb-6">
                This secret link may be invalid or has never existed.
              </p>
              <Button asChild data-testid="button-back-home">
                <Link href="/">Back to Home</Link>
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  if (viewState === "destroyed") {
    return (
      <div className="container max-w-2xl mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card>
            <CardContent className="pt-6 text-center">
              <div className="mx-auto w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mb-4">
                <Shield className="w-8 h-8 text-red-600 dark:text-red-400" />
              </div>
              <h2 className="text-xl font-semibold mb-2">Secret Destroyed</h2>
              <p className="text-muted-foreground mb-6">
                This secret has been viewed the maximum number of times and has self-destructed.
              </p>
              <Button asChild data-testid="button-back-home">
                <Link href="/">Back to Home</Link>
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  if (viewState === "expired") {
    return (
      <div className="container max-w-2xl mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card>
            <CardContent className="pt-6 text-center">
              <div className="mx-auto w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center mb-4">
                <Clock className="w-8 h-8 text-amber-600 dark:text-amber-400" />
              </div>
              <h2 className="text-xl font-semibold mb-2">Secret Expired</h2>
              <p className="text-muted-foreground mb-6">
                This secret has expired and is no longer available.
              </p>
              <Button asChild data-testid="button-back-home">
                <Link href="/">Back to Home</Link>
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  if (viewState === "error") {
    return (
      <div className="container max-w-2xl mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card>
            <CardContent className="pt-6 text-center">
              <div className="mx-auto w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mb-4">
                <AlertTriangle className="w-8 h-8 text-red-600 dark:text-red-400" />
              </div>
              <h2 className="text-xl font-semibold mb-2">Error</h2>
              <p className="text-muted-foreground mb-6">{errorMessage}</p>
              <Button asChild data-testid="button-back-home">
                <Link href="/">Back to Home</Link>
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  if (viewState === "need-key" && secretData) {
    return (
      <div className="container max-w-2xl mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center mb-4">
                <Key className="w-8 h-8 text-amber-600 dark:text-amber-400" />
              </div>
              <CardTitle>Decryption Key Required</CardTitle>
              <CardDescription>
                Enter the decryption key to view this message
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex justify-center py-4">
                <GlyphDisplay 
                  glyphs={secretData.glyphSequence} 
                  size="lg"
                  animated 
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="passphrase">Decryption Key</Label>
                <Input
                  id="passphrase"
                  type="text"
                  placeholder="Paste the key from the original link..."
                  value={manualPassphrase}
                  onChange={(e) => setManualPassphrase(e.target.value)}
                  data-testid="input-passphrase"
                />
                <p className="text-xs text-muted-foreground">
                  The key is the part of the URL after the # symbol
                </p>
              </div>

              <Button
                onClick={handleReveal}
                disabled={!manualPassphrase.trim()}
                className="w-full"
                size="lg"
                data-testid="button-decrypt-with-key"
              >
                <Unlock className="w-4 h-4 mr-2" />
                Decrypt Message
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  if (viewState === "confirm" && secretData) {
    return (
      <div className="container max-w-2xl mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                <Lock className="w-8 h-8 text-primary" />
              </div>
              <CardTitle>Encrypted Secret</CardTitle>
              <CardDescription>
                This message is end-to-end encrypted
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex justify-center py-4">
                <GlyphDisplay 
                  glyphs={secretData.glyphSequence} 
                  size="lg"
                  animated 
                />
              </div>

              <div className="bg-muted rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Destruction Mode</span>
                  <span className="flex items-center gap-1">
                    {secretData.destructMode === "view" ? (
                      <>
                        <Eye className="w-4 h-4" />
                        After {secretData.maxViews} view{secretData.maxViews > 1 ? "s" : ""}
                      </>
                    ) : (
                      <>
                        <Clock className="w-4 h-4" />
                        Time-based
                      </>
                    )}
                  </span>
                </div>
                {secretData.destructMode === "view" && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Views Remaining</span>
                    <span>{secretData.maxViews - secretData.viewCount + 1}</span>
                  </div>
                )}
                {secretData.expiresAt && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Expires</span>
                    <span>{new Date(secretData.expiresAt).toLocaleString()}</span>
                  </div>
                )}
              </div>

              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/50 rounded-lg p-4">
                <div className="flex gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-medium text-amber-800 dark:text-amber-300">
                      Warning: This action may be irreversible
                    </p>
                    <p className="text-amber-700 dark:text-amber-400/80 mt-1">
                      {secretData.destructMode === "view"
                        ? "Revealing this message will count as a view. After the maximum views, the message will be permanently destroyed."
                        : "Once revealed, this message cannot be viewed again after it expires."}
                    </p>
                  </div>
                </div>
              </div>

              <Button
                onClick={handleReveal}
                className="w-full"
                size="lg"
                data-testid="button-reveal-secret"
              >
                <Unlock className="w-4 h-4 mr-2" />
                Reveal Secret
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  if (viewState === "revealed") {
    return (
      <div className="container max-w-2xl mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mb-4">
                <Unlock className="w-8 h-8 text-green-600 dark:text-green-400" />
              </div>
              <CardTitle>Secret Revealed</CardTitle>
              <CardDescription>
                This message is now decrypted
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="relative">
                <div 
                  className="bg-muted rounded-lg p-6 text-lg whitespace-pre-wrap break-words"
                  data-testid="text-decrypted-message"
                >
                  {decryptedMessage}
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  className="absolute top-2 right-2"
                  onClick={handleCopy}
                  data-testid="button-copy-message"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>

              {secretData && secretData.destructMode === "view" && (
                <div className="text-center text-sm text-muted-foreground">
                  <Eye className="w-4 h-4 inline mr-1" />
                  Views remaining: {Math.max(0, secretData.maxViews - secretData.viewCount)}
                </div>
              )}

              <div className="flex gap-3">
                <Button asChild variant="outline" className="flex-1" data-testid="button-create-secret">
                  <Link href="/secret">Create Your Own</Link>
                </Button>
                <Button asChild className="flex-1" data-testid="button-back-home">
                  <Link href="/">Back to Home</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  return null;
}
