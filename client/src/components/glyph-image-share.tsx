import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Copy, Download, Share2, Image, Loader2, Check } from "lucide-react";
import * as QRCode from "qrcode";
import { isImageSymbol } from "@/lib/symbol-names";
import type { GlyphRecord } from "@shared/schema";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

interface GlyphImageShareProps {
  glyph: GlyphRecord;
  siteUrl: string;
}

export function GlyphImageShare({ glyph, siteUrl }: GlyphImageShareProps) {
  const { toast } = useToast();
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const generateImage = useCallback(async (): Promise<Blob | null> => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const width = 900;
    const height = 620;
    const padding = 40;

    canvas.width = width;
    canvas.height = height;

    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#1a1a2e");
    gradient.addColorStop(0.5, "#16213e");
    gradient.addColorStop(1, "#0f0f23");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "rgba(139, 92, 246, 0.3)";
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, width - 20, height - 20);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LinkFlo Glyph", width / 2, padding + 30);

    const glyphSequence = glyph.glyphSequence;
    const maxContentWidth = width - padding * 2 - 40;
    const glyphY = 190;
    const gap = 12;
    const boxPadX = 16;
    const boxPadY = 10;

    const maxFontSize = 42;
    const minFontSize = 16;
    let fontSize = maxFontSize;
    const imgSize = 48;

    const imageCache: Record<string, HTMLImageElement> = {};
    for (const s of glyphSequence) {
      if (isImageSymbol(s)) {
        try { imageCache[s] = await loadImage(s); } catch {}
      }
    }

    ctx.font = `bold ${fontSize}px system-ui, -apple-system, sans-serif`;
    let measurements = glyphSequence.map((s) => ({
      text: s,
      width: isImageSymbol(s) ? imgSize : ctx.measureText(s).width,
      isImg: isImageSymbol(s),
    }));
    let totalWidth = measurements.reduce((sum, m) => sum + m.width + boxPadX * 2, 0) + (glyphSequence.length - 1) * gap;

    while (totalWidth > maxContentWidth && fontSize > minFontSize) {
      fontSize -= 2;
      ctx.font = `bold ${fontSize}px system-ui, -apple-system, sans-serif`;
      measurements = glyphSequence.map((s) => ({
        text: s,
        width: isImageSymbol(s) ? imgSize : ctx.measureText(s).width,
        isImg: isImageSymbol(s),
      }));
      totalWidth = measurements.reduce((sum, m) => sum + m.width + boxPadX * 2, 0) + (glyphSequence.length - 1) * gap;
    }

    const boxHeight = fontSize + boxPadY * 2;
    let cursorX = (width - totalWidth) / 2;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    measurements.forEach((m) => {
      const boxW = m.width + boxPadX * 2;
      const boxX = cursorX;
      const boxY = glyphY - boxHeight / 2;

      const glyphGradient = ctx.createLinearGradient(boxX, boxY, boxX + boxW, boxY + boxHeight);
      glyphGradient.addColorStop(0, "rgba(139, 92, 246, 0.15)");
      glyphGradient.addColorStop(1, "rgba(59, 130, 246, 0.15)");
      ctx.fillStyle = glyphGradient;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxHeight, 10);
      ctx.fill();

      ctx.strokeStyle = "rgba(139, 92, 246, 0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxHeight, 10);
      ctx.stroke();

      if (m.isImg && imageCache[m.text]) {
        const drawSize = Math.min(imgSize, boxHeight - boxPadY);
        ctx.drawImage(imageCache[m.text], boxX + (boxW - drawSize) / 2, glyphY - drawSize / 2, drawSize, drawSize);
      } else {
        ctx.fillStyle = "#e2e8f0";
        ctx.font = `bold ${fontSize}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(m.text, boxX + boxW / 2, glyphY);
      }

      cursorX += boxW + gap;
    });

    ctx.textBaseline = "alphabetic";

    const prefillParam = encodeURIComponent(glyph.glyphSequence.join(","));
    const scanUrl = `${siteUrl}/scan?g=${prefillParam}`;
    const qrSize = 140;
    const qrX = width - padding - qrSize - 20;
    const qrY = height - qrSize - padding - 40;
    const textAreaWidth = qrX - padding - 20;
    const textCenterX = padding + textAreaWidth / 2;

    try {
      const qrDataUrl = await QRCode.toDataURL(scanUrl, {
        width: qrSize,
        margin: 1,
        color: { dark: "#a78bfa", light: "#00000000" },
        errorCorrectionLevel: "M",
      });

      const qrImage = new window.Image();
      await new Promise<void>((resolve, reject) => {
        qrImage.onload = () => resolve();
        qrImage.onerror = reject;
        qrImage.src = qrDataUrl;
      });

      ctx.fillStyle = "rgba(139, 92, 246, 0.08)";
      ctx.beginPath();
      ctx.roundRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 12);
      ctx.fill();

      ctx.strokeStyle = "rgba(139, 92, 246, 0.2)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 12);
      ctx.stroke();

      ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);

      ctx.fillStyle = "#64748b";
      ctx.font = "11px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Scan to decode", qrX + qrSize / 2, qrY + qrSize + 18);
    } catch {
      // QR failed silently
    }

    const infoY = height - qrSize - padding - 10;

    ctx.fillStyle = "#94a3b8";
    ctx.font = "16px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("To decode this glyph, visit:", textCenterX, infoY);

    ctx.fillStyle = "#a78bfa";
    ctx.font = "bold 16px system-ui, -apple-system, sans-serif";
    const displayUrl = scanUrl.replace(/^https?:\/\//, "");
    const maxTextWidth = textAreaWidth - 20;
    let urlText = displayUrl;
    if (ctx.measureText(urlText).width > maxTextWidth) {
      while (ctx.measureText(urlText + "…").width > maxTextWidth && urlText.length > 10) {
        urlText = urlText.slice(0, -1);
      }
      urlText += "…";
    }
    ctx.fillText(urlText, textCenterX, infoY + 25);

    ctx.fillStyle = "#64748b";
    ctx.font = "14px system-ui, -apple-system, sans-serif";
    ctx.fillText("Enter the symbols above to reveal the hidden URL", textCenterX, infoY + 50);

    ctx.fillStyle = "#475569";
    ctx.font = "12px system-ui, -apple-system, sans-serif";
    ctx.fillText(`Short code: ${glyph.shortCode}`, textCenterX, infoY + 75);

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/png", 1.0);
    });
  }, [glyph, siteUrl]);

  const handleCopyImage = async () => {
    setIsGenerating(true);
    try {
      const blob = await generateImage();
      if (!blob) throw new Error("Failed to generate image");

      const prefillParam = encodeURIComponent(glyph.glyphSequence.join(","));
      const scanLink = `${siteUrl}/scan?g=${prefillParam}`;
      const shortLink = `${siteUrl}/r/${glyph.shortCode}`;
      const glyphText = glyph.glyphSequence.join(" ");

      const htmlContent = `<div><p>${glyphText}</p><p><a href="${scanLink}">Decode this glyph</a> · <a href="${shortLink}">Open link</a></p></div>`;
      const textContent = `${glyphText}\nDecode: ${scanLink}\nOpen: ${shortLink}`;

      const items: Record<string, Blob> = {
        "image/png": blob,
      };

      try {
        items["text/html"] = new Blob([htmlContent], { type: "text/html" });
        items["text/plain"] = new Blob([textContent], { type: "text/plain" });
      } catch {}

      await navigator.clipboard.write([new ClipboardItem(items)]);

      setCopied(true);
      setTimeout(() => setCopied(false), 2000);

      toast({
        title: "Copied!",
        description: "Image and link copied to clipboard",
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
          description: "Could not copy. Try downloading instead.",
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
      a.download = `linkflo-glyph-${glyph.shortCode}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Downloaded!",
        description: "Glyph image saved to your device",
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

      const file = new File([blob], `linkflo-glyph-${glyph.shortCode}.png`, { type: "image/png" });

      const shortLink = `${siteUrl}/r/${glyph.shortCode}`;
      const shareText = `${glyph.glyphSequence.join(" ")}\n\nOpen link: ${shortLink}`;

      if (navigator.share && navigator.canShare({ files: [file] })) {
        const shareData: ShareData = {
          title: "LinkFlo Glyph",
          text: shareText,
          files: [file],
        };

        const canShareWithAll = navigator.canShare({ ...shareData, url: shortLink });
        if (canShareWithAll) {
          shareData.url = shortLink;
        }

        await navigator.share(shareData);

        toast({
          title: "Shared!",
          description: "Glyph image and link shared successfully",
        });
      } else if (navigator.share) {
        await navigator.share({
          title: "LinkFlo Glyph",
          text: shareText,
          url: shortLink,
        });

        toast({
          title: "Shared!",
          description: "Glyph link shared successfully",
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
          description: "Could not share glyph",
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
        data-testid="button-copy-image"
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
        data-testid="button-share-image"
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
        data-testid="button-download-image"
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
