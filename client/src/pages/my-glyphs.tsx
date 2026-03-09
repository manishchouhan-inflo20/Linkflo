import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { GlyphDisplay } from "@/components/glyph-display";
import { useAuth } from "@/hooks/use-auth";
import { 
  LayoutGrid, 
  Plus, 
  ExternalLink, 
  Eye, 
  Calendar, 
  Loader2,
  LogIn,
  Copy,
  Check,
  Trash2,
  Lock,
  Clock,
  AlertTriangle,
  Palette,
  RefreshCw
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { GlyphRecord, SecretGlyph, SymbolSet } from "@shared/schema";
import { GlyphImageShare } from "@/components/glyph-image-share";
import { SecretGlyphImageShare } from "@/components/secret-glyph-image-share";

export default function MyGlyphsPage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [selectedGlyph, setSelectedGlyph] = useState<GlyphRecord | null>(null);
  const [selectedSecret, setSelectedSecret] = useState<SecretGlyph | null>(null);
  const [showDescriptions, setShowDescriptions] = useState(true);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState("glyphs");

  const { data: glyphs = [], isLoading } = useQuery<GlyphRecord[]>({
    queryKey: ["/api/my-glyphs"],
    enabled: isAuthenticated,
  });

  const { data: secrets = [], isLoading: secretsLoading } = useQuery<SecretGlyph[]>({
    queryKey: ["/api/secrets/mine"],
    enabled: isAuthenticated,
  });

  const { data: mySets = [], isLoading: setsLoading } = useQuery<SymbolSet[]>({
    queryKey: ["/api/my-symbol-sets"],
    enabled: isAuthenticated,
  });

  const { data: allSets = [] } = useQuery<SymbolSet[]>({
    queryKey: ["/api/symbol-sets"],
  });

  const symbolSetNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of allSets) map[s.id] = s.name;
    for (const s of mySets) map[s.id] = s.name;
    return map;
  }, [allSets, mySets]);

  const handleCopy = async (shortCode: string) => {
    const shareUrl = `${window.location.origin}/r/${shortCode}`;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({
      title: "Copied!",
      description: "Short URL copied to clipboard",
    });
  };

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/glyphs/${id}`);
      if (!response.ok) {
        throw new Error("Failed to delete");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/my-glyphs"] });
      setSelectedGlyph(null);
      toast({
        title: "Deleted",
        description: "Glyph has been deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete glyph",
        variant: "destructive",
      });
    },
  });

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this glyph? This cannot be undone.")) {
      deleteMutation.mutate(id);
    }
  };

  const deleteSecretMutation = useMutation({
    mutationFn: async (shortCode: string) => {
      const response = await apiRequest("DELETE", `/api/secrets/${shortCode}`);
      if (!response.ok) {
        throw new Error("Failed to delete");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/secrets/mine"] });
      setSelectedSecret(null);
      toast({
        title: "Deleted",
        description: "Secret has been deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete secret",
        variant: "destructive",
      });
    },
  });

  const handleDeleteSecret = (shortCode: string) => {
    if (confirm("Are you sure you want to delete this secret? This cannot be undone.")) {
      deleteSecretMutation.mutate(shortCode);
    }
  };

  const renewSecretMutation = useMutation({
    mutationFn: async ({ id, ttl }: { id: string; ttl: number }) => {
      const response = await apiRequest("POST", `/api/secrets/${id}/renew`, { ttl });
      if (!response.ok) {
        throw new Error("Failed to renew");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/secrets/mine"] });
      toast({
        title: "Renewed",
        description: "Secret has been renewed successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to renew secret",
        variant: "destructive",
      });
    },
  });

  const handleRenewSecret = (e: React.MouseEvent, id: string, ttl: number) => {
    e.stopPropagation();
    renewSecretMutation.mutate({ id, ttl: ttl || 3600 });
  };

  const formatTimeRemaining = (expiresAt: Date | string | null) => {
    if (!expiresAt) return "Never";
    const now = new Date();
    const expiry = new Date(expiresAt);
    const diff = expiry.getTime() - now.getTime();
    if (diff <= 0) return "Expired";
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    if (days > 0) return `${days}d ${hours}h`;
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  const MAX_PREVIEW_GLYPHS = 4;

  if (authLoading) {
    return (
      <div className="container mx-auto px-4 py-8 flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Card className="text-center">
            <CardContent className="py-12">
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-muted/50 flex items-center justify-center">
                <LogIn className="w-10 h-10 text-muted-foreground/50" />
              </div>
              <h2 className="text-2xl font-bold mb-2">Sign In Required</h2>
              <p className="text-muted-foreground mb-6">
                Please sign in to view and manage your created glyphs
              </p>
              <Button asChild data-testid="button-login">
                <a href="/api/login">Sign In</a>
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">My Glyphs</h1>
            <p className="text-muted-foreground">
              Manage your created glyph sequences and secrets
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/secret/compose">
              <Button variant="outline" className="gap-2" data-testid="button-create-secret">
                <Lock className="w-4 h-4" />
                New Secret
              </Button>
            </Link>
            <Link href="/generate">
              <Button className="gap-2" data-testid="button-create-new">
                <Plus className="w-4 h-4" />
                New Glyph
              </Button>
            </Link>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-3 max-w-lg">
            <TabsTrigger value="glyphs" className="gap-2" data-testid="tab-glyphs">
              <LayoutGrid className="w-4 h-4" />
              Glyphs ({glyphs.length})
            </TabsTrigger>
            <TabsTrigger value="secrets" className="gap-2" data-testid="tab-secrets">
              <Lock className="w-4 h-4" />
              Secrets ({secrets.length})
            </TabsTrigger>
            <TabsTrigger value="symbol-sets" className="gap-2" data-testid="tab-symbol-sets">
              <Palette className="w-4 h-4" />
              Symbol Sets ({mySets.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="glyphs">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : glyphs.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-muted/50 flex items-center justify-center">
                <LayoutGrid className="w-10 h-10 text-muted-foreground/50" />
              </div>
              <h2 className="text-xl font-semibold mb-2">No Glyphs Yet</h2>
              <p className="text-muted-foreground mb-6">
                Create your first glyph to get started
              </p>
              <Link href="/generate">
                <Button className="gap-2" data-testid="button-create-first">
                  <Plus className="w-4 h-4" />
                  Create Your First Glyph
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {glyphs.map((glyph, index) => {
              const extraGlyphs = glyph.glyphSequence.length - MAX_PREVIEW_GLYPHS;
              return (
                <motion.div
                  key={glyph.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: index * 0.1 }}
                >
                  <Card 
                    className="h-full hover-elevate cursor-pointer" 
                    onClick={() => setSelectedGlyph(glyph)}
                    data-testid={`card-glyph-${glyph.id}`}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <CardTitle className="text-base truncate">
                            {glyph.shortCode}
                          </CardTitle>
                          <CardDescription className="truncate">
                            {glyph.originalUrl}
                          </CardDescription>
                        </div>
                        <Badge variant="secondary">{glyph.script}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="py-4 flex flex-col items-center gap-2">
                        <GlyphDisplay
                          glyphs={glyph.glyphSequence.slice(0, MAX_PREVIEW_GLYPHS)}
                          script={glyph.script}
                          size="md"
                          animated={false}
                          symbolSetName={glyph.symbolSetId ? symbolSetNameMap[glyph.symbolSetId] : undefined}
                        />
                        {extraGlyphs > 0 && (
                          <Badge variant="outline" className="text-xs">
                            +{extraGlyphs} more
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Eye className="w-4 h-4" />
                          <span>{glyph.accessCount || 0} views</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          <span>
                            {glyph.createdAt
                              ? new Date(glyph.createdAt).toLocaleDateString()
                              : "Unknown"}
                          </span>
                        </div>
                      </div>

                      <div className="text-xs text-center text-muted-foreground">
                        Click to view details
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
          </TabsContent>

          <TabsContent value="secrets">
            {secretsLoading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : secrets.length === 0 ? (
              <Card>
                <CardContent className="py-16 text-center">
                  <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-muted/50 flex items-center justify-center">
                    <Lock className="w-10 h-10 text-muted-foreground/50" />
                  </div>
                  <h2 className="text-xl font-semibold mb-2">No Secrets Yet</h2>
                  <p className="text-muted-foreground mb-6">
                    Create your first encrypted secret message
                  </p>
                  <Link href="/secret/compose">
                    <Button className="gap-2" data-testid="button-create-first-secret">
                      <Lock className="w-4 h-4" />
                      Create Your First Secret
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {secrets.map((secret, index) => {
                  const extraGlyphs = secret.glyphSequence.length - MAX_PREVIEW_GLYPHS;
                  const isExpired = secret.isDestroyed || (secret.expiresAt && new Date(secret.expiresAt) < new Date());
                  return (
                    <motion.div
                      key={secret.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: index * 0.1 }}
                    >
                      <Card 
                        className={`h-full hover-elevate cursor-pointer ${isExpired ? 'opacity-60' : ''}`}
                        onClick={() => setSelectedSecret(secret)}
                        data-testid={`card-secret-${secret.id}`}
                      >
                        <CardHeader className="pb-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <CardTitle className="text-base flex items-center gap-2">
                                <Lock className="w-4 h-4 text-purple-500" />
                                {secret.shortCode}
                              </CardTitle>
                              <CardDescription className="truncate">
                                {secret.accessMode === "public" ? "Public" : secret.accessMode === "designated" ? "Designated" : "Individual"}
                              </CardDescription>
                            </div>
                            {isExpired ? (
                              <Badge variant="destructive">Expired</Badge>
                            ) : (
                              <Badge variant="secondary">
                                {secret.destructMode === "view" ? `${secret.viewCount}/${secret.maxViews} views` : "Time-based"}
                              </Badge>
                            )}
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div className="py-4 flex flex-col items-center gap-2">
                            <GlyphDisplay
                              glyphs={secret.glyphSequence.slice(0, MAX_PREVIEW_GLYPHS)}
                              size="md"
                              animated={false}
                            />
                            {extraGlyphs > 0 && (
                              <Badge variant="outline" className="text-xs">
                                +{extraGlyphs} more
                              </Badge>
                            )}
                          </div>

                          <div className="flex items-center justify-between text-sm text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <Eye className="w-4 h-4" />
                              <span>{secret.viewCount || 0} views</span>
                            </div>
                            <div className="flex items-center gap-1">
                              {secret.destructMode === "time" ? (
                                <>
                                  <Clock className="w-4 h-4" />
                                  <span>{formatTimeRemaining(secret.expiresAt)}</span>
                                </>
                              ) : (
                                <>
                                  <Calendar className="w-4 h-4" />
                                  <span>
                                    {secret.createdAt
                                      ? new Date(secret.createdAt).toLocaleDateString()
                                      : "Unknown"}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          {isExpired ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full gap-2 border-green-500/50 text-green-600 hover:bg-green-50 dark:hover:bg-green-950/30"
                              onClick={(e) => handleRenewSecret(e, secret.id, secret.ttl || 3600)}
                              disabled={renewSecretMutation.isPending}
                              data-testid={`button-renew-secret-${secret.id}`}
                            >
                              {renewSecretMutation.isPending ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <RefreshCw className="w-4 h-4" />
                              )}
                              Renew
                            </Button>
                          ) : (
                            <div className="text-xs text-center text-muted-foreground">
                              Click to view details
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="symbol-sets">
            {setsLoading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : mySets.length === 0 ? (
              <Card>
                <CardContent className="py-16 text-center">
                  <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-muted/50 flex items-center justify-center">
                    <Palette className="w-10 h-10 text-muted-foreground/50" />
                  </div>
                  <h2 className="text-xl font-semibold mb-2">No Custom Symbol Sets</h2>
                  <p className="text-muted-foreground mb-6">
                    Create your own collection of symbols for unique glyph sequences
                  </p>
                  <Link href="/create-symbol-set">
                    <Button className="gap-2" data-testid="button-create-first-set">
                      <Plus className="w-4 h-4" />
                      Create Symbol Set
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                <div className="flex justify-end">
                  <Link href="/create-symbol-set">
                    <Button variant="outline" className="gap-2" data-testid="button-create-set">
                      <Plus className="w-4 h-4" />
                      Create New Set
                    </Button>
                  </Link>
                </div>
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {mySets.map((set, index) => (
                    <motion.div
                      key={set.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: index * 0.1 }}
                    >
                      <Card className="h-full">
                        <CardHeader className="pb-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <CardTitle className="text-base flex items-center gap-2">
                                <Palette className="w-4 h-4 text-primary" />
                                {set.name}
                              </CardTitle>
                              <CardDescription className="truncate">
                                {set.description || `${set.symbolCount} symbols`}
                              </CardDescription>
                            </div>
                            <Badge variant="secondary">{set.script}</Badge>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div className="py-2 flex flex-wrap gap-1 justify-center">
                            {set.symbols.slice(0, 12).map((symbol, idx) => (
                              symbol.startsWith("/uploads/") ? (
                                <img key={idx} src={symbol} alt="symbol" className="w-7 h-7 object-contain" />
                              ) : (
                                <span key={idx} className="text-2xl">{symbol}</span>
                              )
                            ))}
                            {set.symbols.length > 12 && (
                              <Badge variant="outline" className="text-xs ml-1">
                                +{set.symbols.length - 12}
                              </Badge>
                            )}
                          </div>

                          <div className="flex items-center justify-between text-sm text-muted-foreground">
                            <span>{set.symbolCount} symbols</span>
                            <span>
                              {set.createdAt
                                ? new Date(set.createdAt).toLocaleDateString()
                                : ""}
                            </span>
                          </div>

                          <Link href="/create-symbol-set">
                            <Button variant="outline" size="sm" className="w-full gap-2">
                              <Palette className="w-4 h-4" />
                              Manage Sets
                            </Button>
                          </Link>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>

        <Dialog open={!!selectedGlyph} onOpenChange={(open) => !open && setSelectedGlyph(null)}>
          <DialogContent className="max-w-lg">
            {selectedGlyph && (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    {selectedGlyph.shortCode}
                    <Badge variant="secondary">{selectedGlyph.script}</Badge>
                  </DialogTitle>
                  <DialogDescription className="break-all">
                    {selectedGlyph.originalUrl}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-4">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <Checkbox
                      id="popup-show-names"
                      checked={showDescriptions}
                      onCheckedChange={(checked) => setShowDescriptions(checked === true)}
                      data-testid="checkbox-popup-names"
                    />
                    <label
                      htmlFor="popup-show-names"
                      className="text-sm cursor-pointer select-none"
                    >
                      Show Names
                    </label>
                  </div>

                  <div className="flex justify-center">
                    <GlyphDisplay
                      glyphs={selectedGlyph.glyphSequence}
                      script={selectedGlyph.script}
                      size="lg"
                      animated={false}
                      showNames={showDescriptions}
                      symbolSetName={selectedGlyph.symbolSetId ? symbolSetNameMap[selectedGlyph.symbolSetId] : undefined}
                    />
                  </div>

                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Eye className="w-4 h-4" />
                      <span>{selectedGlyph.accessCount || 0} views</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      <span>
                        {selectedGlyph.createdAt
                          ? new Date(selectedGlyph.createdAt).toLocaleDateString()
                          : "Unknown"}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 gap-2"
                      onClick={() => handleCopy(selectedGlyph.shortCode)}
                      data-testid="button-popup-copy"
                    >
                      {copied ? (
                        <Check className="w-4 h-4 text-green-500" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      Copy Link
                    </Button>
                    <Button
                      asChild
                      size="sm"
                      className="flex-1 gap-2"
                      data-testid="button-popup-visit"
                    >
                      <a
                        href={selectedGlyph.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink className="w-4 h-4" />
                        Visit URL
                      </a>
                    </Button>
                  </div>

                  <div className="pt-2 border-t">
                    <p className="text-sm text-muted-foreground mb-2">Share as Image</p>
                    <GlyphImageShare glyph={selectedGlyph} siteUrl={window.location.origin} />
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-2 text-destructive hover:bg-destructive hover:text-destructive-foreground"
                    onClick={() => handleDelete(selectedGlyph.id)}
                    disabled={deleteMutation.isPending}
                    data-testid="button-popup-delete"
                  >
                    {deleteMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                    Delete Glyph
                  </Button>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={!!selectedSecret} onOpenChange={(open) => !open && setSelectedSecret(null)}>
          <DialogContent className="max-w-lg">
            {selectedSecret && (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <Lock className="w-5 h-5 text-purple-500" />
                    {selectedSecret.shortCode}
                    {selectedSecret.isDestroyed ? (
                      <Badge variant="destructive">Destroyed</Badge>
                    ) : selectedSecret.expiresAt && new Date(selectedSecret.expiresAt) < new Date() ? (
                      <Badge variant="destructive">Expired</Badge>
                    ) : (
                      <Badge variant="secondary">
                        {selectedSecret.destructMode === "view" ? "View-based" : "Time-based"}
                      </Badge>
                    )}
                  </DialogTitle>
                  <DialogDescription>
                    Encrypted secret message
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-4">
                  <div className="flex justify-center">
                    <GlyphDisplay
                      glyphs={selectedSecret.glyphSequence}
                      size="lg"
                      animated={false}
                      showNames={showDescriptions}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="space-y-1">
                      <p className="text-muted-foreground">Access Mode</p>
                      <p className="font-medium capitalize">{selectedSecret.accessMode}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-muted-foreground">Destruction</p>
                      <p className="font-medium">
                        {selectedSecret.destructMode === "view" 
                          ? `After ${selectedSecret.maxViews} views` 
                          : `Time-based`}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-muted-foreground">Views</p>
                      <p className="font-medium">{selectedSecret.viewCount || 0}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-muted-foreground">
                        {selectedSecret.destructMode === "time" ? "Expires" : "Created"}
                      </p>
                      <p className="font-medium">
                        {selectedSecret.destructMode === "time" 
                          ? formatTimeRemaining(selectedSecret.expiresAt)
                          : selectedSecret.createdAt 
                            ? new Date(selectedSecret.createdAt).toLocaleDateString()
                            : "Unknown"}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t">
                    <p className="text-sm text-muted-foreground mb-2">Share as Image</p>
                    <SecretGlyphImageShare
                      shortCode={selectedSecret.shortCode}
                      glyphSequence={selectedSecret.glyphSequence}
                      siteUrl={window.location.origin}
                    />
                  </div>

                  <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/50 rounded-lg p-3">
                    <div className="flex gap-2 text-sm">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                      <p className="text-amber-700 dark:text-amber-400/80">
                        The decryption key was only shown once when the secret was created. Recipients need the full link with the key to decrypt.
                      </p>
                    </div>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-2 text-destructive hover:bg-destructive hover:text-destructive-foreground"
                    onClick={() => handleDeleteSecret(selectedSecret.shortCode)}
                    disabled={deleteSecretMutation.isPending}
                    data-testid="button-popup-delete-secret"
                  >
                    {deleteSecretMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                    Delete Secret
                  </Button>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      </motion.div>
    </div>
  );
}
