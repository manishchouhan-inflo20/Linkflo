import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { GlyphDisplay } from "@/components/glyph-display";
import { ConsentGate } from "@/components/consent-gate";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Checkbox } from "@/components/ui/checkbox";
import { Copy, Check, Loader2, Link2, Sparkles, RefreshCw, CheckCircle2, AlertCircle, ShieldAlert, Plus, Lock } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { GlyphImageShare } from "@/components/glyph-image-share";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link } from "wouter";
import type { SymbolSet, GlyphRecord } from "@shared/schema";
import { isImageSymbol } from "@/lib/symbol-names";

const formSchema = z.object({
  url: z.string().url("Please enter a valid URL"),
  symbolSetId: z.string().optional(),
  glyphCount: z.number().min(3).max(25),
});

type FormValues = z.infer<typeof formSchema>;

interface SecurityError {
  message: string;
  threats: string[];
}

export default function GeneratePage() {
  const { toast } = useToast();
  const [result, setResult] = useState<GlyphRecord | null>(null);
  const [copied, setCopied] = useState(false);
  const [showDescriptions, setShowDescriptions] = useState(true);
  const [securityError, setSecurityError] = useState<SecurityError | null>(null);

  const { data: symbolSets = [], isLoading: loadingSets } = useQuery<SymbolSet[]>({
    queryKey: ["/api/symbol-sets"],
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    mode: "onChange",
    defaultValues: {
      url: "",
      symbolSetId: "",
      glyphCount: 6,
    },
  });

  const encodeMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const response = await apiRequest("POST", "/api/encode", {
        url: values.url,
        symbolSetId: values.symbolSetId || undefined,
        glyphCount: values.glyphCount,
      });
      const data = await response.json();
      if (!response.ok) {
        if (data.securityError) {
          throw { securityError: true, message: data.message, threats: data.threats };
        }
        throw new Error(data.message || "Failed to encode URL");
      }
      return data;
    },
    onSuccess: (data: GlyphRecord) => {
      setResult(data);
      setSecurityError(null);
      queryClient.invalidateQueries({ queryKey: ["/api/my-glyphs"] });
      toast({
        title: "Glyph Created!",
        description: "Your URL has been transformed into a beautiful glyph sequence.",
      });
    },
    onError: (error: any) => {
      if (error.securityError) {
        setSecurityError({ message: error.message, threats: error.threats || [] });
        setResult(null);
      } else {
        setSecurityError(null);
        toast({
          title: "Error",
          description: error.message || "Failed to create glyph",
          variant: "destructive",
        });
      }
    },
  });

  const handleCopy = async () => {
    if (result) {
      const shareUrl = `${window.location.origin}/r/${result.shortCode}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({
        title: "Copied!",
        description: "Short URL copied to clipboard",
      });
    }
  };

  const onSubmit = (values: FormValues) => {
    encodeMutation.mutate(values);
  };

  return (
    <ConsentGate feature="URL shortening">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="text-center mb-8">
            <h1 className="text-3xl md:text-4xl font-bold mb-2">Generate Glyph</h1>
            <p className="text-muted-foreground">
              Transform links and secrets into beautiful, scannable glyph sequences
            </p>
          </div>

          <Tabs defaultValue="link" className="w-full mb-6">
            <TabsList className="grid w-full grid-cols-2 max-w-md mx-auto">
              <TabsTrigger value="link" className="gap-2" data-testid="tab-link">
                <Link2 className="w-4 h-4" />
                Shorten Link
              </TabsTrigger>
              <TabsTrigger value="secret" className="gap-2" data-testid="tab-secret">
                <Lock className="w-4 h-4" />
                Secret Message
              </TabsTrigger>
            </TabsList>

            <TabsContent value="link" className="mt-6">
        <div className="grid md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Link2 className="w-5 h-5" />
                URL Input
              </CardTitle>
              <CardDescription>
                Enter the URL you want to transform
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  <FormField
                    control={form.control}
                    name="url"
                    render={({ field }) => {
                      const urlValue = form.watch("url");
                      const urlError = form.formState.errors.url;
                      const isValid = urlValue && !urlError;
                      
                      const formatUrl = (value: string) => {
                        const trimmed = value.trim();
                        if (trimmed && !trimmed.match(/^https?:\/\//i)) {
                          return `https://${trimmed}`;
                        }
                        return trimmed;
                      };
                      
                      return (
                        <FormItem>
                          <FormLabel>URL</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Input
                                placeholder="https://example.com"
                                {...field}
                                onBlur={(e) => {
                                  const formatted = formatUrl(e.target.value);
                                  if (formatted !== e.target.value) {
                                    field.onChange(formatted);
                                  }
                                  field.onBlur();
                                }}
                                data-testid="input-url"
                                className={isValid ? "pr-10 border-green-500" : urlError ? "pr-10 border-destructive" : ""}
                              />
                              {urlValue && (
                                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                  {isValid ? (
                                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                                  ) : (
                                    <AlertCircle className="w-4 h-4 text-destructive" />
                                  )}
                                </div>
                              )}
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      );
                    }}
                  />

                  <FormField
                    control={form.control}
                    name="symbolSetId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Symbol Set</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                        >
                          <FormControl>
                            <SelectTrigger data-testid="select-symbol-set">
                              <SelectValue placeholder="Choose a symbol set" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {loadingSets ? (
                              <SelectItem value="loading" disabled>Loading...</SelectItem>
                            ) : symbolSets.length === 0 ? (
                              <SelectItem value="default">Default (English Words)</SelectItem>
                            ) : (
                              <>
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
                              </>
                            )}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="glyphCount"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex items-center justify-between">
                          <FormLabel>Glyph Count</FormLabel>
                          <span className="text-sm text-muted-foreground">
                            {field.value} glyphs
                          </span>
                        </div>
                        <FormControl>
                          <Slider
                            min={3}
                            max={25}
                            step={1}
                            value={[field.value]}
                            onValueChange={(value) => field.onChange(value[0])}
                            data-testid="slider-glyph-count"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button
                    type="submit"
                    className="w-full gap-2"
                    disabled={encodeMutation.isPending}
                    data-testid="button-generate"
                  >
                    {encodeMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Generate Glyph
                      </>
                    )}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="w-5 h-5" />
                Result
              </CardTitle>
              <CardDescription>
                Your generated glyph sequence will appear here
              </CardDescription>
            </CardHeader>
            <CardContent className="min-h-[300px] flex flex-col items-center justify-center">
              <AnimatePresence mode="wait">
                {securityError ? (
                  <motion.div
                    key="security-error"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="w-full"
                  >
                    <Alert variant="destructive" className="text-left" data-testid="alert-security">
                      <ShieldAlert className="h-5 w-5" />
                      <AlertTitle className="ml-2">URL Blocked for Security Reasons</AlertTitle>
                      <AlertDescription className="ml-2 mt-2">
                        <p className="mb-3">
                          This URL failed our security checks and cannot be shortened to protect users from potential threats.
                        </p>
                        {securityError.threats.length > 0 && (
                          <div className="space-y-1">
                            <p className="font-medium text-sm">Detected issues:</p>
                            <ul className="list-disc list-inside text-sm space-y-1">
                              {securityError.threats.map((threat, i) => (
                                <li key={i}>{threat}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <p className="mt-3 text-sm text-muted-foreground">
                          If you believe this is a mistake, please verify the URL is legitimate and try again.
                        </p>
                      </AlertDescription>
                    </Alert>
                  </motion.div>
                ) : result ? (
                  <motion.div
                    key="result"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="w-full text-center space-y-6"
                  >
                    <div className="flex items-center justify-center gap-2 mb-2">
                      <Checkbox
                        id="show-names"
                        checked={showDescriptions}
                        onCheckedChange={(checked) => setShowDescriptions(checked === true)}
                        data-testid="checkbox-show-names"
                      />
                      <label
                        htmlFor="show-names"
                        className="text-sm cursor-pointer select-none"
                      >
                        Show Names
                      </label>
                    </div>

                    <GlyphDisplay
                      glyphs={result.glyphSequence}
                      script={result.script}
                      size="lg"
                      showNames={showDescriptions}
                      symbolSetName={symbolSets.find(s => s.id === result.symbolSetId)?.name}
                    />
                    
                    <div className="space-y-2">
                      <Label className="text-sm text-muted-foreground">Short URL</Label>
                      <div className="flex items-center gap-2">
                        <Input
                          value={`${window.location.origin}/r/${result.shortCode}`}
                          readOnly
                          className="text-center"
                          data-testid="input-short-url"
                        />
                        <Button
                          size="icon"
                          variant="outline"
                          onClick={handleCopy}
                          data-testid="button-copy"
                        >
                          {copied ? (
                            <Check className="w-4 h-4 text-green-500" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                    </div>

                    <div className="text-sm text-muted-foreground">
                      <p>Set: {symbolSets.find(s => s.id === result.symbolSetId)?.name || "Default"}</p>
                      <p>Script: {result.script}</p>
                      <p>Original: {result.originalUrl}</p>
                      <p className="text-amber-600 dark:text-amber-400">
                        Save this result now by logging in if you want to keep delete access later.
                      </p>
                    </div>

                    <div className="pt-2 border-t">
                      <Label className="text-sm text-muted-foreground mb-2 block">Share as Image</Label>
                      <GlyphImageShare glyph={result} siteUrl={window.location.origin} />
                    </div>

                    <Button
                      variant="outline"
                      onClick={() => setResult(null)}
                      className="gap-2"
                      data-testid="button-new"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Create Another
                    </Button>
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
                      <Sparkles className="w-10 h-10 text-muted-foreground/50" />
                    </div>
                    <p>Enter a URL and click Generate to create your glyph</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </CardContent>
          </Card>
        </div>
            </TabsContent>

            <TabsContent value="secret" className="mt-6">
              <Card className="max-w-2xl mx-auto">
                <CardHeader className="text-center">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center">
                    <Lock className="w-8 h-8 text-purple-500" />
                  </div>
                  <CardTitle>Secret Glyph Messages</CardTitle>
                  <CardDescription>
                    Create encrypted messages that transform into beautiful glyphs. 
                    Share secrets with end-to-end encryption and self-destruct options.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid gap-4 text-sm">
                    <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                      <div className="w-8 h-8 rounded-full bg-purple-500/10 flex items-center justify-center flex-shrink-0">
                        <Lock className="w-4 h-4 text-purple-500" />
                      </div>
                      <div>
                        <p className="font-medium">End-to-End Encryption</p>
                        <p className="text-muted-foreground">Messages are encrypted before leaving your device</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                      <div className="w-8 h-8 rounded-full bg-pink-500/10 flex items-center justify-center flex-shrink-0">
                        <Sparkles className="w-4 h-4 text-pink-500" />
                      </div>
                      <div>
                        <p className="font-medium">Beautiful Glyph Sequences</p>
                        <p className="text-muted-foreground">Choose from 30+ symbol sets in any language</p>
                      </div>
                    </div>
                  </div>
                  
                  <Link href="/secret/compose">
                    <Button className="w-full gap-2" size="lg" data-testid="button-create-secret">
                      <Lock className="w-5 h-5" />
                      Create Secret Message
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </motion.div>
      </div>
    </ConsentGate>
  );
}
