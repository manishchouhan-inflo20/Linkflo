import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Lock, Eye, Clock, Trash2, Copy, Check, Plus, ExternalLink } from "lucide-react";
import { GlyphDisplay } from "@/components/glyph-display";
import { Link } from "wouter";
import { useState } from "react";
import type { SecretGlyph } from "@shared/schema";
import { motion, AnimatePresence } from "framer-motion";

export default function MySecrets() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { data: secrets = [], isLoading } = useQuery<SecretGlyph[]>({
    queryKey: ["/api/secrets/mine"],
    enabled: !!user,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/secrets/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/secrets/mine"] });
      toast({
        title: "Deleted",
        description: "Secret has been removed",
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

  const handleCopy = (secret: SecretGlyph) => {
    const url = `${window.location.origin}/secret/${secret.shortCode}`;
    navigator.clipboard.writeText(url);
    setCopiedId(secret.id);
    setTimeout(() => setCopiedId(null), 2000);
    toast({
      title: "Copied",
      description: "Secret link copied to clipboard",
    });
  };

  if (!user) {
    return (
      <div className="container max-w-4xl mx-auto px-4 py-8">
        <Card>
          <CardContent className="pt-6 text-center">
            <Lock className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h2 className="text-xl font-semibold mb-2">Sign In Required</h2>
            <p className="text-muted-foreground mb-4">
              Sign in to view your secret messages.
            </p>
            <Button data-testid="button-login" asChild>
              <a href="/api/login">Sign In</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="container max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center justify-center min-h-[300px]">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="container max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">My Secrets</h1>
          <p className="text-muted-foreground">Manage your encrypted messages</p>
        </div>
        <Button asChild data-testid="button-create-new">
          <Link href="/secret">
            <Plus className="w-4 h-4 mr-2" />
            Create New
          </Link>
        </Button>
      </div>

      {secrets.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center py-12">
            <Lock className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h2 className="text-xl font-semibold mb-2">No Secrets Yet</h2>
            <p className="text-muted-foreground mb-4">
              Create your first encrypted secret message.
            </p>
            <Button asChild data-testid="button-create-first">
              <Link href="/secret">
                <Plus className="w-4 h-4 mr-2" />
                Create Secret
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <AnimatePresence mode="popLayout">
            {secrets.map((secret, index) => (
              <motion.div
                key={secret.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -100 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card data-testid={`card-secret-${secret.id}`}>
                  <CardContent className="py-4">
                    <div className="flex items-center gap-4">
                      <div className="flex-shrink-0">
                        <GlyphDisplay glyphs={secret.glyphSequence} size="sm" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <code className="text-sm text-muted-foreground truncate">
                            {secret.shortCode}
                          </code>
                        </div>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            {secret.destructMode === "view" ? (
                              <>
                                <Eye className="w-3 h-3" />
                                {secret.viewCount}/{secret.maxViews} views
                              </>
                            ) : (
                              <>
                                <Clock className="w-3 h-3" />
                                {secret.expiresAt 
                                  ? new Date(secret.expiresAt).toLocaleDateString() 
                                  : "No expiry"}
                              </>
                            )}
                          </span>
                          <span className="capitalize">{secret.accessMode}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleCopy(secret)}
                          data-testid={`button-copy-${secret.id}`}
                        >
                          {copiedId === secret.id ? (
                            <Check className="w-4 h-4" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          asChild
                          data-testid={`button-view-${secret.id}`}
                        >
                          <Link href={`/secret/${secret.shortCode}`}>
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => deleteMutation.mutate(secret.id)}
                          disabled={deleteMutation.isPending}
                          data-testid={`button-delete-${secret.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
