import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { encryptMessage } from "@/lib/crypto";
import { Lock, Eye, Clock, Users, Share2, Copy, Check, AlertTriangle } from "lucide-react";
import type { SymbolSet } from "@shared/schema";
import { GlyphDisplay } from "@/components/glyph-display";
import { ConsentGate } from "@/components/consent-gate";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";

export default function SecretCompose() {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [message, setMessage] = useState("");
  const [accessMode, setAccessMode] = useState<"public" | "designated" | "individual">("public");
  const [destructMode, setDestructMode] = useState<"time" | "view">("view");
  const [ttl, setTtl] = useState(3600);
  const [maxViews, setMaxViews] = useState(1);
  const [selectedSymbolSet, setSelectedSymbolSet] = useState<string>("");
  const [glyphCount, setGlyphCount] = useState(6);
  const [createdSecret, setCreatedSecret] = useState<{
    shortCode: string;
    glyphSequence: string[];
    passphrase: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const { data: symbolSets = [] } = useQuery<SymbolSet[]>({
    queryKey: ["/api/symbol-sets"],
  });

  const createSecretMutation = useMutation({
    mutationFn: async () => {
      const { payload, passphrase } = await encryptMessage(message);
      
      const response = await apiRequest("POST", "/api/secrets/encode", {
        encryptedPayload: JSON.stringify(payload),
        accessMode,
        destructMode,
        ttl: destructMode === "time" ? ttl : undefined,
        maxViews: destructMode === "view" ? maxViews : undefined,
        symbolSetId: selectedSymbolSet || undefined,
        glyphCount,
      });
      const data = await response.json();
      return { ...data, passphrase };
    },
    onSuccess: (data: { shortCode: string; glyphSequence: string[]; passphrase: string }) => {
      setCreatedSecret({
        shortCode: data.shortCode,
        glyphSequence: data.glyphSequence,
        passphrase: data.passphrase,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/secrets/mine"] });
      toast({
        title: "Secret Created",
        description: "Your secret message has been encrypted and stored.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleCopyLink = () => {
    if (createdSecret) {
      // Include passphrase in URL fragment (not sent to server)
      const url = `${window.location.origin}/secret/${createdSecret.shortCode}#${createdSecret.passphrase}`;
      navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({
        title: "Copied",
        description: "Secret link with key copied to clipboard",
      });
    }
  };

  const resetForm = () => {
    setMessage("");
    setCreatedSecret(null);
    setCopied(false);
  };

  if (!user) {
    return (
      <div className="container max-w-2xl mx-auto px-4 py-8">
        <Card>
          <CardContent className="pt-6 text-center">
            <Lock className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h2 className="text-xl font-semibold mb-2">Authentication Required</h2>
            <p className="text-muted-foreground mb-4">
              Sign in to create encrypted secret messages.
            </p>
            <Button data-testid="button-login" asChild>
              <a href="/api/login">Sign In</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (createdSecret) {
    return (
      <div className="container max-w-2xl mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mb-4">
                <Lock className="w-8 h-8 text-green-600 dark:text-green-400" />
              </div>
              <CardTitle>Secret Created!</CardTitle>
              <CardDescription>
                Share this link securely with your recipient
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex justify-center py-4">
                <GlyphDisplay 
                  glyphs={createdSecret.glyphSequence} 
                  size="lg"
                  animated 
                />
              </div>

              <div className="bg-muted rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <code className="text-sm break-all" data-testid="text-secret-link">
                    {`${window.location.origin}/secret/${createdSecret.shortCode}#${createdSecret.passphrase}`}
                  </code>
                  <Button 
                    size="icon" 
                    variant="ghost"
                    onClick={handleCopyLink}
                    data-testid="button-copy-link"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </div>

              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/50 rounded-lg p-3">
                <div className="flex gap-2 text-sm">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                  <p className="text-amber-700 dark:text-amber-400/80">
                    The decryption key is in the URL after #. The server never sees this key, making your message truly private.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-muted-foreground" />
                  <span>Access: {accessMode}</span>
                </div>
                <div className="flex items-center gap-2">
                  {destructMode === "view" ? (
                    <>
                      <Eye className="w-4 h-4 text-muted-foreground" />
                      <span>Max views: {maxViews}</span>
                    </>
                  ) : (
                    <>
                      <Clock className="w-4 h-4 text-muted-foreground" />
                      <span>Expires: {formatTtl(ttl)}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex gap-3">
                <Button 
                  onClick={resetForm} 
                  className="flex-1"
                  variant="outline"
                  data-testid="button-create-another"
                >
                  Create Another
                </Button>
                <Button 
                  asChild 
                  className="flex-1"
                  data-testid="button-view-secrets"
                >
                  <Link href="/my-secrets">
                    <span>My Secrets</span>
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  return (
    <ConsentGate feature="secret messaging">
      <div className="container max-w-2xl mx-auto px-4 py-8">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="w-5 h-5" />
              Create Secret Message
            </CardTitle>
            <CardDescription>
              End-to-end encrypted messaging with self-destruct capabilities
            </CardDescription>
          </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="message">Secret Message</Label>
            <Textarea
              id="message"
              placeholder="Type your secret message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="min-h-[120px] resize-none"
              data-testid="input-secret-message"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Access Mode</Label>
              <Select value={accessMode} onValueChange={(v) => setAccessMode(v as typeof accessMode)}>
                <SelectTrigger data-testid="select-access-mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="public">
                    <div className="flex items-center gap-2">
                      <Share2 className="w-4 h-4" />
                      <span>Public (Anyone with link)</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="designated">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      <span>Designated (Select recipients)</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="individual">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4" />
                      <span>Individual (Single recipient)</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Destruction Mode</Label>
              <Select value={destructMode} onValueChange={(v) => setDestructMode(v as typeof destructMode)}>
                <SelectTrigger data-testid="select-destruct-mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="view">
                    <div className="flex items-center gap-2">
                      <Eye className="w-4 h-4" />
                      <span>After viewing</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="time">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4" />
                      <span>After time expires</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {destructMode === "view" ? (
              <motion.div
                key="views"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-2"
              >
                <Label htmlFor="maxViews">Maximum Views</Label>
                <Input
                  id="maxViews"
                  type="number"
                  min={1}
                  max={100}
                  value={maxViews}
                  onChange={(e) => setMaxViews(parseInt(e.target.value) || 1)}
                  data-testid="input-max-views"
                />
                <p className="text-xs text-muted-foreground">
                  Message self-destructs after this many views
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="time"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-2"
              >
                <Label>Expiration Time</Label>
                <Select value={ttl.toString()} onValueChange={(v) => setTtl(parseInt(v))}>
                  <SelectTrigger data-testid="select-ttl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="300">5 minutes</SelectItem>
                    <SelectItem value="900">15 minutes</SelectItem>
                    <SelectItem value="3600">1 hour</SelectItem>
                    <SelectItem value="86400">24 hours</SelectItem>
                    <SelectItem value="604800">7 days</SelectItem>
                    <SelectItem value="2592000">30 days</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Message self-destructs after this time
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Symbol Set</Label>
              <Select value={selectedSymbolSet} onValueChange={setSelectedSymbolSet}>
                <SelectTrigger data-testid="select-symbol-set">
                  <SelectValue placeholder="Default" />
                </SelectTrigger>
                <SelectContent>
                  {symbolSets.map((set) => (
                    <SelectItem key={set.id} value={set.id}>
                      {set.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="glyphCount">Glyph Count</Label>
              <Input
                id="glyphCount"
                type="number"
                min={3}
                max={12}
                value={glyphCount}
                onChange={(e) => setGlyphCount(parseInt(e.target.value) || 6)}
                data-testid="input-glyph-count"
              />
            </div>
          </div>

          <Button
            onClick={() => createSecretMutation.mutate()}
            disabled={!message.trim() || createSecretMutation.isPending}
            className="w-full"
            size="lg"
            data-testid="button-create-secret"
          >
            {createSecretMutation.isPending ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Encrypting...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Lock className="w-4 h-4" />
                Create Secret
              </span>
            )}
          </Button>
          </CardContent>
        </Card>
      </div>
    </ConsentGate>
  );
}

function formatTtl(seconds: number): string {
  if (seconds < 60) return `${seconds} seconds`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} minutes`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} hours`;
  return `${Math.round(seconds / 86400)} days`;
}
