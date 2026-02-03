import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  Palette,
  Hash
} from "lucide-react";
import type { GlyphRecord, SymbolSet } from "@shared/schema";

export default function MyGlyphsPage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();

  const { data: glyphs = [], isLoading } = useQuery<GlyphRecord[]>({
    queryKey: ["/api/my-glyphs"],
    enabled: isAuthenticated,
  });

  const { data: symbolSets = [], isLoading: setsLoading } = useQuery<SymbolSet[]>({
    queryKey: ["/api/my-symbol-sets"],
    enabled: isAuthenticated,
  });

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
              Manage your created glyph sequences and symbol sets
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/create-symbol-set">
              <Button variant="outline" className="gap-2" data-testid="button-create-set">
                <Palette className="w-4 h-4" />
                Create Set
              </Button>
            </Link>
            <Link href="/generate">
              <Button className="gap-2" data-testid="button-create-new">
                <Plus className="w-4 h-4" />
                Create Glyph
              </Button>
            </Link>
          </div>
        </div>

        {symbolSets.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <Palette className="w-5 h-5" />
              My Symbol Sets
            </h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {symbolSets.map((set, index) => (
                <motion.div
                  key={set.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: index * 0.05 }}
                >
                  <Card className="hover-elevate" data-testid={`card-symbol-set-${set.id}`}>
                    <CardContent className="pt-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h3 className="font-medium truncate">{set.name}</h3>
                          {set.description && (
                            <p className="text-sm text-muted-foreground truncate">{set.description}</p>
                          )}
                        </div>
                        <Badge variant="secondary">{set.script}</Badge>
                      </div>
                      {set.codeword && (
                        <div className="flex items-center gap-2 text-sm">
                          <Hash className="w-4 h-4 text-muted-foreground" />
                          <code className="bg-muted px-2 py-0.5 rounded text-xs">{set.codeword}</code>
                        </div>
                      )}
                      <div className="flex items-center justify-between text-sm text-muted-foreground">
                        <span>{set.symbolCount} symbols</span>
                        <span>
                          {set.createdAt
                            ? new Date(set.createdAt).toLocaleDateString()
                            : "Unknown"}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 pt-1">
                        {set.symbols.slice(0, 6).map((sym, i) => (
                          <Badge key={i} variant="outline" className="text-xs">
                            {sym}
                          </Badge>
                        ))}
                        {set.symbols.length > 6 && (
                          <Badge variant="outline" className="text-xs">
                            +{set.symbols.length - 6}
                          </Badge>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <LayoutGrid className="w-5 h-5" />
          My Glyphs
        </h2>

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
            {glyphs.map((glyph, index) => (
              <motion.div
                key={glyph.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: index * 0.1 }}
              >
                <Card className="h-full hover-elevate" data-testid={`card-glyph-${glyph.id}`}>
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
                    <div className="py-4 flex justify-center">
                      <GlyphDisplay
                        glyphs={glyph.glyphSequence.slice(0, 4)}
                        script={glyph.script}
                        size="md"
                        animated={false}
                      />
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

                    <div className="flex gap-2">
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        data-testid={`button-visit-${glyph.id}`}
                      >
                        <a
                          href={glyph.originalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <ExternalLink className="w-4 h-4 mr-1" />
                          Visit
                        </a>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}
