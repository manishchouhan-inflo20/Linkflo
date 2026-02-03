import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { GlyphDisplay } from "@/components/glyph-display";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { ScanLine, ExternalLink, Loader2, X, Plus, ArrowRight } from "lucide-react";
import type { GlyphRecord } from "@shared/schema";

export default function ScanPage() {
  const { toast } = useToast();
  const [glyphInput, setGlyphInput] = useState<string[]>([]);
  const [currentGlyph, setCurrentGlyph] = useState("");
  const [result, setResult] = useState<GlyphRecord | null>(null);

  const decodeMutation = useMutation({
    mutationFn: async (glyphs: string[]) => {
      const response = await apiRequest("POST", "/api/decode", { glyphs });
      if (!response.ok) {
        throw new Error("No matching URL found");
      }
      return response.json();
    },
    onSuccess: (data: GlyphRecord) => {
      setResult(data);
      toast({
        title: "URL Found!",
        description: "The glyph sequence has been decoded successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Not Found",
        description: error.message || "Could not find a matching URL for this glyph sequence",
        variant: "destructive",
      });
    },
  });

  const addGlyph = () => {
    if (currentGlyph.trim()) {
      setGlyphInput([...glyphInput, currentGlyph.trim()]);
      setCurrentGlyph("");
    }
  };

  const removeGlyph = (index: number) => {
    setGlyphInput(glyphInput.filter((_, i) => i !== index));
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addGlyph();
    }
  };

  const handleDecode = () => {
    if (glyphInput.length < 3) {
      toast({
        title: "Not Enough Glyphs",
        description: "Please enter at least 3 glyphs to decode",
        variant: "destructive",
      });
      return;
    }
    decodeMutation.mutate(glyphInput);
  };

  const handleReset = () => {
    setGlyphInput([]);
    setResult(null);
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-4xl font-bold mb-2">Scan Glyph</h1>
          <p className="text-muted-foreground">
            Enter a glyph sequence to decode and retrieve the original URL
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ScanLine className="w-5 h-5" />
                Glyph Input
              </CardTitle>
              <CardDescription>
                Enter each glyph one at a time
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label>Add Glyph</Label>
                <div className="flex gap-2">
                  <Input
                    value={currentGlyph}
                    onChange={(e) => setCurrentGlyph(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Enter a glyph (word, character, or emoji)"
                    data-testid="input-glyph"
                  />
                  <Button
                    onClick={addGlyph}
                    variant="outline"
                    size="icon"
                    disabled={!currentGlyph.trim()}
                    data-testid="button-add-glyph"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Current Sequence ({glyphInput.length} glyphs)</Label>
                <div className="min-h-[100px] p-4 rounded-lg border bg-muted/30 flex flex-wrap gap-2 items-start">
                  <AnimatePresence>
                    {glyphInput.length === 0 ? (
                      <p className="text-sm text-muted-foreground w-full text-center py-4">
                        No glyphs entered yet
                      </p>
                    ) : (
                      glyphInput.map((glyph, index) => (
                        <motion.div
                          key={`${glyph}-${index}`}
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                        >
                          <Badge
                            variant="secondary"
                            className="text-lg px-3 py-1 gap-2"
                            data-testid={`badge-glyph-${index}`}
                          >
                            {glyph}
                            <button
                              onClick={() => removeGlyph(index)}
                              className="hover:text-destructive"
                              data-testid={`button-remove-glyph-${index}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </Badge>
                        </motion.div>
                      ))
                    )}
                  </AnimatePresence>
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  onClick={handleDecode}
                  className="flex-1 gap-2"
                  disabled={glyphInput.length < 3 || decodeMutation.isPending}
                  data-testid="button-decode"
                >
                  {decodeMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Decoding...
                    </>
                  ) : (
                    <>
                      <ScanLine className="w-4 h-4" />
                      Decode
                    </>
                  )}
                </Button>
                <Button
                  onClick={handleReset}
                  variant="outline"
                  disabled={glyphInput.length === 0}
                  data-testid="button-reset"
                >
                  Reset
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ExternalLink className="w-5 h-5" />
                Decoded URL
              </CardTitle>
              <CardDescription>
                The original URL will appear here
              </CardDescription>
            </CardHeader>
            <CardContent className="min-h-[300px] flex flex-col items-center justify-center">
              <AnimatePresence mode="wait">
                {result ? (
                  <motion.div
                    key="result"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="w-full text-center space-y-6"
                  >
                    <GlyphDisplay
                      glyphs={result.glyphSequence}
                      script={result.script}
                      size="md"
                      animated={false}
                    />

                    <div className="space-y-4">
                      <div className="p-4 rounded-lg bg-muted/50 break-all">
                        <p className="text-sm text-muted-foreground mb-1">Original URL</p>
                        <a
                          href={result.originalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline flex items-center justify-center gap-2"
                          data-testid="link-decoded-url"
                        >
                          {result.originalUrl}
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>

                      <Button
                        asChild
                        className="w-full gap-2"
                        data-testid="button-visit"
                      >
                        <a href={result.originalUrl} target="_blank" rel="noopener noreferrer">
                          Visit URL
                          <ArrowRight className="w-4 h-4" />
                        </a>
                      </Button>
                    </div>

                    <div className="text-sm text-muted-foreground">
                      <p>Script: {result.script}</p>
                      <p>Views: {result.accessCount}</p>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="text-center text-muted-foreground"
                  >
                    <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-muted/50 flex items-center justify-center">
                      <ScanLine className="w-10 h-10 text-muted-foreground/50" />
                    </div>
                    <p>Enter a glyph sequence and click Decode to find the URL</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </CardContent>
          </Card>
        </div>
      </motion.div>
    </div>
  );
}
