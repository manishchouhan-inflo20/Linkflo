import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Copy, Download, Share2, Image, Loader2, Check } from "lucide-react";

interface SecretGlyphImageShareProps {
  shortCode: string;
  glyphSequence: string[];
  passphrase?: string;
  siteUrl: string;
}

export function SecretGlyphImageShare({ shortCode, glyphSequence, passphrase, siteUrl }: SecretGlyphImageShareProps) {
  const { toast } = useToast();
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const generateImage = useCallback(async (): Promise<Blob | null> => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const width = 800;
    const height = 500;
    const padding = 40;

    canvas.width = width;
    canvas.height = height;

    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#1a1a2e");
    gradient.addColorStop(0.5, "#2d1b4e");
    gradient.addColorStop(1, "#0f0f23");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "rgba(168, 85, 247, 0.4)";
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, width - 20, height - 20);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Secret Message", width / 2, padding + 30);

    const glyphSize = Math.min(60, (width - padding * 2) / glyphSequence.length - 10);
    const glyphY = height / 2 - 20;

    ctx.font = `${glyphSize}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";

    const totalWidth = glyphSequence.length * (glyphSize + 15) - 15;
    let startX = (width - totalWidth) / 2 + glyphSize / 2;

    glyphSequence.forEach((symbol, index) => {
      const x = startX + index * (glyphSize + 15);

      const glyphGradient = ctx.createLinearGradient(x - glyphSize/2, glyphY - glyphSize/2, x + glyphSize/2, glyphY + glyphSize/2);
      glyphGradient.addColorStop(0, "rgba(168, 85, 247, 0.25)");
      glyphGradient.addColorStop(1, "rgba(139, 92, 246, 0.25)");
      ctx.fillStyle = glyphGradient;
      ctx.beginPath();
      ctx.roundRect(x - glyphSize/2 - 5, glyphY - glyphSize/2 - 5, glyphSize + 10, glyphSize + 10, 8);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.fillText(symbol, x, glyphY + glyphSize / 3);
    });

    ctx.fillStyle = "#94a3b8";
    ctx.font = "16px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("To decrypt this secret, open the link below:", width / 2, height - 100);

    ctx.fillStyle = "#c4b5fd";
    ctx.font = "bold 16px system-ui, -apple-system, sans-serif";
    const displayUrl = `${siteUrl}/secret/${shortCode}`;
    ctx.fillText(displayUrl, width / 2, height - 75);

    ctx.fillStyle = "#64748b";
    ctx.font = "14px system-ui, -apple-system, sans-serif";
    ctx.fillText("The full link with decryption key must be shared securely", width / 2, height - 50);

    ctx.fillStyle = "#475569";
    ctx.font = "12px system-ui, -apple-system, sans-serif";
    ctx.fillText("End-to-end encrypted by LinkFlo", width / 2, height - 25);

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/png", 1.0);
    });
  }, [shortCode, glyphSequence, siteUrl]);

  const handleCopyImage = async () => {
    setIsGenerating(true);
    try {
      const blob = await generateImage();
      if (!blob) throw new Error("Failed to generate image");

      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob })
      ]);

      setCopied(true);
      setTimeout(() => setCopied(false), 2000);

      toast({
        title: "Image Copied!",
        description: "Secret glyph image copied to clipboard",
      });
    } catch (error: any) {
      if (error.name === "NotAllowedError") {
        toast({
          title: "Permission Denied",
          description: "Clipboard access not allowed. Try downloading instead.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Copy Failed",
          description: "Could not copy image. Try downloading instead.",
          variant: "destructive",
        });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async () => {
    setIsGenerating(true);
    try {
      const blob = await generateImage();
      if (!blob) throw new Error("Failed to generate image");

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `linkflo-secret-${shortCode}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Downloaded!",
        description: "Secret glyph image saved to your device",
      });
    } catch (error) {
      toast({
        title: "Download Failed",
        description: "Could not download image",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleShare = async () => {
    setIsGenerating(true);
    try {
      const blob = await generateImage();
      if (!blob) throw new Error("Failed to generate image");

      const file = new File([blob], `linkflo-secret-${shortCode}.png`, { type: "image/png" });
      const fullUrl = passphrase ? `${siteUrl}/secret/${shortCode}#${passphrase}` : `${siteUrl}/secret/${shortCode}`;

      if (navigator.share && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: "LinkFlo Secret Message",
          text: `Decrypt this secret at ${fullUrl}`,
          files: [file],
        });

        toast({
          title: "Shared!",
          description: "Secret shared successfully",
        });
      } else if (navigator.share) {
        await navigator.share({
          title: "LinkFlo Secret Message",
          text: `Decrypt this secret: ${glyphSequence.join(" ")}`,
          url: fullUrl,
        });

        toast({
          title: "Shared!",
          description: "Secret link shared successfully",
        });
      } else {
        toast({
          title: "Share Not Supported",
          description: "Your browser doesn't support sharing. Try copying or downloading.",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      if (error.name !== "AbortError") {
        toast({
          title: "Share Failed",
          description: "Could not share secret",
          variant: "destructive",
        });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={handleCopyImage}
        disabled={isGenerating}
        className="gap-2"
        data-testid="button-copy-secret-image"
      >
        {isGenerating ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : copied ? (
          <Check className="w-4 h-4 text-green-500" />
        ) : (
          <Image className="w-4 h-4" />
        )}
        {copied ? "Copied!" : "Copy Image"}
      </Button>

      <Button
        variant="outline"
        size="sm"
        onClick={handleShare}
        disabled={isGenerating}
        className="gap-2"
        data-testid="button-share-secret-image"
      >
        {isGenerating ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Share2 className="w-4 h-4" />
        )}
        Share
      </Button>

      <Button
        variant="outline"
        size="sm"
        onClick={handleDownload}
        disabled={isGenerating}
        className="gap-2"
        data-testid="button-download-secret-image"
      >
        {isGenerating ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Download className="w-4 h-4" />
        )}
        Download
      </Button>
    </div>
  );
}
