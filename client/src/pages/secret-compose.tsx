import { useState, useMemo } from "react";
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
import { Lock, Eye, Clock, Users, Share2, Copy, Check, AlertTriangle, Sparkles, Palette, X, RotateCcw, Shuffle, Plus } from "lucide-react";
import { SecretGlyphImageShare } from "@/components/secret-glyph-image-share";
import { Slider } from "@/components/ui/slider";
import type { SymbolSet } from "@shared/schema";
import { isImageSymbol } from "@/lib/symbol-names";
import { GlyphDisplay } from "@/components/glyph-display";
import { ConsentGate } from "@/components/consent-gate";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function SecretCompose() {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [message, setMessage] = useState("");
  const [accessMode, setAccessMode] = useState<"public" | "designated" | "individual">("public");
  const [destructMode, setDestructMode] = useState<"time" | "view">("time");
  const [ttl, setTtl] = useState(31536000);
  const [maxViews, setMaxViews] = useState(1);
  const [selectedSymbolSet, setSelectedSymbolSet] = useState<string>("");
  const [glyphCount, setGlyphCount] = useState(6);
  const [customGlyphs, setCustomGlyphs] = useState<string[]>([]);
    const [createdSecret, setCreatedSecret] = useState<{
    shortCode: string;
    glyphSequence: string[];
    passphrase: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const { data: symbolSets = [] } = useQuery<SymbolSet[]>({
    queryKey: ["/api/symbol-sets"],
  });

  const selectedSet = useMemo(() => {
    if (!selectedSymbolSet) {
      return symbolSets.find(s => s.isDefault) || symbolSets[0];
    }
    return symbolSets.find(s => s.id === selectedSymbolSet);
  }, [selectedSymbolSet, symbolSets]);

  const addGlyph = (symbol: string) => {
    if (customGlyphs.length < glyphCount) {
      setCustomGlyphs(prev => [...prev, symbol]);
    }
  };

  const removeGlyph = (index: number) => {
    setCustomGlyphs(prev => prev.filter((_, i) => i !== index));
  };

  const clearGlyphs = () => {
    setCustomGlyphs([]);
  };

  const autoGenerate = () => {
    if (!selectedSet?.symbols) return;
    const symbols = selectedSet.symbols;
    const result: string[] = [];
    for (let i = 0; i < glyphCount; i++) {
      const randomIndex = Math.floor(Math.random() * symbols.length);
      result.push(symbols[randomIndex]);
    }
    setCustomGlyphs(result);
  };

  const handleGlyphCountChange = (value: number[]) => {
    const newCount = value[0];
    setGlyphCount(newCount);
    if (customGlyphs.length > newCount) {
      setCustomGlyphs(prev => prev.slice(0, newCount));
    }
  };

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
        customGlyphSequence: customGlyphs.length > 0 ? customGlyphs : undefined,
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

              <SecretGlyphImageShare
                shortCode={createdSecret.shortCode}
                glyphSequence={createdSecret.glyphSequence}
                passphrase={createdSecret.passphrase}
                siteUrl={window.location.origin}
              />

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
                    The decryption key is in the URL after #. Log in now if you want to be able to delete this secret later — otherwise, once it’s out in the wild, you may lose that ability forever.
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
                    <SelectItem value="3600">1 hour</SelectItem>
                    <SelectItem value="86400">24 hours</SelectItem>
                    <SelectItem value="604800">7 days</SelectItem>
                    <SelectItem value="2592000">30 days</SelectItem>
                    <SelectItem value="31536000">1 year</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Message self-destructs after this time
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b">
              <Palette className="w-5 h-5 text-primary" />
              <span className="font-medium">Create Custom Glyph</span>
              {customGlyphs.length > 0 && (
                <span className="text-muted-foreground">({customGlyphs.length}/{glyphCount})</span>
              )}
            </div>

            {customGlyphs.length > 0 && (
              <div className="space-y-3">
                <Label className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary" />
                  Your Glyph Preview
                </Label>
                <div className="flex justify-center py-6 px-4 bg-background rounded-xl border-2 border-primary/20">
                  <div className="flex flex-wrap justify-center gap-2">
                    {customGlyphs.map((glyph, idx) => (
                      <Button
                        key={idx}
                        variant="secondary"
                        onClick={() => removeGlyph(idx)}
                        title="Click to remove"
                        className={`min-h-14 px-4 py-2 ${glyph.length <= 2 ? 'text-3xl min-w-14' : glyph.length <= 6 ? 'text-xl' : 'text-lg'}`}
                        data-testid={`button-remove-glyph-${idx}`}
                      >
                        {glyph}
                      </Button>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground text-center">
                  Click a symbol to remove it
                </p>
              </div>
            )}

            <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Symbol Set</Label>
                    <Select value={selectedSymbolSet} onValueChange={(v) => {
                      setSelectedSymbolSet(v);
                      setCustomGlyphs([]);
                    }}>
                      <SelectTrigger data-testid="select-symbol-set">
                        <SelectValue placeholder="Select a symbol set" />
                      </SelectTrigger>
                      <SelectContent>
                        {(() => {
                          const customSets = [...symbolSets].filter(s => !s.isDefault).sort((a, b) => a.name.localeCompare(b.name));
                          const defaultSets = [...symbolSets].filter(s => s.isDefault).sort((a, b) => a.name.localeCompare(b.name));
                          const renderSetItem = (set: SymbolSet) => {
                            const preview = set.symbols.slice(0, 3);
                            return (
                              <SelectItem key={set.id} value={set.id} textValue={set.name}>
                                <span className="flex items-center gap-2 w-full">
                                  <span className="flex items-center gap-0.5 shrink-0">
                                    {preview.map((sym, i) =>
                                      isImageSymbol(sym) ? (
                                        <img key={i} src={sym} alt="" className="w-4 h-4 object-contain" />
                                      ) : (
                                        <span key={i} className="text-sm leading-none">{sym}</span>
                                      )
                                    )}
                                  </span>
                                  <span className="truncate text-sm">{set.name}</span>
                                  <span className="ml-auto text-xs text-muted-foreground shrink-0">{set.symbolCount}</span>
                                </span>
                              </SelectItem>
                            );
                          };
                          return (
                            <>
                              {customSets.length > 0 && (
                                <>
                                  <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Your Sets</div>
                                  {customSets.map(renderSetItem)}
                                  <div className="border-t my-1" />
                                  <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Standard Sets</div>
                                </>
                              )}
                              {defaultSets.map(renderSetItem)}
                            </>
                          );
                        })()}
                        <div className="border-t my-1" />
                        <a href="/create-symbol-set" className="block">
                          <div className="relative flex w-full cursor-pointer select-none items-center rounded-sm py-1.5 pl-2 pr-8 text-sm outline-none hover:bg-accent hover:text-accent-foreground">
                            <Plus className="w-4 h-4 mr-2" />
                            Create Custom Set
                          </div>
                        </a>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Glyph Count: {glyphCount}</Label>
                    <Slider
                      value={[glyphCount]}
                      onValueChange={handleGlyphCountChange}
                      min={3}
                      max={12}
                      step={1}
                      data-testid="slider-glyph-count"
                    />
                    <p className="text-xs text-muted-foreground">
                      Slide to set glyph length (3-12)
                    </p>
                  </div>
                </div>

                {selectedSet && (
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={autoGenerate}
                      className="flex-1"
                      data-testid="button-autogenerate"
                    >
                      <Shuffle className="w-4 h-4 mr-1" />
                      Autogenerate
                    </Button>
                    {customGlyphs.length > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={clearGlyphs}
                        data-testid="button-clear-glyphs"
                      >
                        <RotateCcw className="w-4 h-4 mr-1" />
                        Clear
                      </Button>
                    )}
                  </div>
                )}

                {selectedSet && (
                  <div className="space-y-2">
                    <Label>Click symbols to add ({customGlyphs.length}/{glyphCount})</Label>
                    <ScrollArea className="h-48 border rounded-lg bg-background">
                      <div className="grid grid-cols-8 gap-1 p-2">
                        {selectedSet.symbols.slice(0, 64).map((symbol, idx) => (
                          <Button
                            key={idx}
                            variant="ghost"
                            size="icon"
                            onClick={() => addGlyph(symbol)}
                            disabled={customGlyphs.length >= glyphCount}
                            title={symbol}
                            data-testid={`button-add-symbol-${idx}`}
                          >
                            {symbol}
                          </Button>
                        ))}
                      </div>
                    </ScrollArea>
                  </div>
                )}

                {!selectedSet && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Select a symbol set above to start building your custom glyph
                  </p>
                )}
            </div>
          </div>

          {!message.trim() && (
            <p className="text-sm text-amber-600 dark:text-amber-400 flex items-center gap-2" data-testid="validation-message">
              <span className="text-lg">↑</span>
              Please enter a secret message above before creating
            </p>
          )}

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
  if (seconds >= 31536000) return `${Math.round(seconds / 31536000)} year${Math.round(seconds / 31536000) > 1 ? 's' : ''}`;
  return `${Math.round(seconds / 86400)} days`;
}
