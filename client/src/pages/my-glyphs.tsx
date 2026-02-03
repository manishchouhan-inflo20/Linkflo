import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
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
  Trash2
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getSymbolName } from "@/lib/symbol-names";
import type { GlyphRecord } from "@shared/schema";

export default function MyGlyphsPage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [selectedGlyph, setSelectedGlyph] = useState<GlyphRecord | null>(null);
  const [showDescriptions, setShowDescriptions] = useState(true);
  const [copied, setCopied] = useState(false);

  const { data: glyphs = [], isLoading } = useQuery<GlyphRecord[]>({
    queryKey: ["/api/my-glyphs"],
    enabled: isAuthenticated,
  });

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
                <a href="/api/login">Sign In with Replit</a>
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
              Manage your created glyph sequences
            </p>
          </div>
          <Link href="/generate">
            <Button className="gap-2" data-testid="button-create-new">
              <Plus className="w-4 h-4" />
              Create New
            </Button>
          </Link>
        </div>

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
                  <div className="flex justify-center">
                    <GlyphDisplay
                      glyphs={selectedGlyph.glyphSequence}
                      script={selectedGlyph.script}
                      size="lg"
                      animated={false}
                    />
                  </div>

                  <div className="flex items-center justify-center gap-2">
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

                  {showDescriptions && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      className="bg-muted/30 rounded-lg p-4 max-h-48 overflow-y-auto"
                      data-testid="popup-names-panel"
                    >
                      <div className="flex flex-wrap justify-center gap-4">
                        {selectedGlyph.glyphSequence.map((glyph, index) => (
                          <div
                            key={index}
                            className="flex flex-col items-center gap-1"
                          >
                            <span className="text-2xl font-medium">{glyph}</span>
                            <span className="text-xs text-muted-foreground text-center max-w-20">{getSymbolName(glyph)}</span>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}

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
      </motion.div>
    </div>
  );
}
