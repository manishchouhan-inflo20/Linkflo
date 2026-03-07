import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Copy, Download, Share2, Image, Loader2, Check } from "lucide-react";
import * as QRCode from "qrcode";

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

    const width = 900;
    const height = 620;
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

    const maxContentWidth = width - padding * 2 - 40;
    const glyphY = height / 2 - 10;
    const gap = 12;
    const boxPadX = 16;
    const boxPadY = 10;

    const maxFontSize = 42;
    const minFontSize = 16;
    let fontSize = maxFontSize;

    ctx.font = `bold ${fontSize}px system-ui, -apple-system, sans-serif`;
    let measurements = glyphSequence.map((s) => ({
      text: s,
      width: ctx.measureText(s).width,
    }));
    let totalWidth = measurements.reduce((sum, m) => sum + m.width + boxPadX * 2, 0) + (glyphSequence.length - 1) * gap;

    while (totalWidth > maxContentWidth && fontSize > minFontSize) {
      fontSize -= 2;
      ctx.font = `bold ${fontSize}px system-ui, -apple-system, sans-serif`;
      measurements = glyphSequence.map((s) => ({
        text: s,
        width: ctx.measureText(s).width,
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
      glyphGradient.addColorStop(0, "rgba(168, 85, 247, 0.18)");
      glyphGradient.addColorStop(1, "rgba(139, 92, 246, 0.18)");
      ctx.fillStyle = glyphGradient;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxHeight, 10);
      ctx.fill();

      ctx.strokeStyle = "rgba(168, 85, 247, 0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxHeight, 10);
      ctx.stroke();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = `bold ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(m.text, boxX + boxW / 2, glyphY);

      cursorX += boxW + gap;
    });

    ctx.textBaseline = "alphabetic";

    const prefillParam = encodeURIComponent(glyphSequence.join(","));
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
        color: { dark: "#c4b5fd", light: "#00000000" },
        errorCorrectionLevel: "M",
      });

      const qrImage = new window.Image();
      await new Promise<void>((resolve, reject) => {
        qrImage.onload = () => resolve();
        qrImage.onerror = reject;
        qrImage.src = qrDataUrl;
      });

      ctx.fillStyle = "rgba(168, 85, 247, 0.08)";
      ctx.beginPath();
      ctx.roundRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 12);
      ctx.fill();

      ctx.strokeStyle = "rgba(168, 85, 247, 0.2)";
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
    }

    const infoY = height - qrSize - padding - 10;

    ctx.fillStyle = "#94a3b8";
    ctx.font = "16px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("To decrypt this secret, visit:", textCenterX, infoY);

    ctx.fillStyle = "#c4b5fd";
    ctx.font = "bold 16px system-ui, -apple-system, sans-serif";
    const displayUrl = `${siteUrl}/secret/${shortCode}`;
    const maxTextWidth = textAreaWidth - 20;
    let urlText = displayUrl.replace(/^https?:\/\//, "");
    if (ctx.measureText(urlText).width > maxTextWidth) {
      while (ctx.measureText(urlText + "…").width > maxTextWidth && urlText.length > 10) {
        urlText = urlText.slice(0, -1);
      }
      urlText += "…";
    }
    ctx.fillText(urlText, textCenterX, infoY + 25);

    ctx.fillStyle = "#64748b";
    ctx.font = "14px system-ui, -apple-system, sans-serif";
    ctx.fillText("The full link with key must be shared securely", textCenterX, infoY + 50);

    ctx.fillStyle = "#475569";
    ctx.font = "12px system-ui, -apple-system, sans-serif";
    ctx.fillText(`E2E encrypted by LinkFlo · ${shortCode}`, textCenterX, infoY + 75);

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/png", 1.0);
    });
  }, [shortCode, glyphSequence, siteUrl]);

  const handleCopyImage = async () => {
    setIsGenerating(true);
    try {
      const blob = await generateImage();
      if (!blob) throw new Error("Failed to generate image");

      const prefillParam = encodeURIComponent(glyphSequence.join(","));
      const scanLink = `${siteUrl}/scan?g=${prefillParam}`;
      const secretLink = `${siteUrl}/secret/${shortCode}`;
      const glyphText = glyphSequence.join(" ");

      const htmlContent = `<div><p>${glyphText}</p><p><a href="${scanLink}">Decode glyphs</a> · <a href="${secretLink}">View secret</a></p></div>`;
      const textContent = `${glyphText}\nDecode: ${scanLink}\nView secret: ${secretLink}`;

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
        description: "Image and links copied to clipboard",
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

      const shareText = `${glyphSequence.join(" ")}\n\nDecrypt this secret: ${fullUrl}`;

      if (navigator.share && navigator.canShare({ files: [file] })) {
        const shareData: ShareData = {
          title: "LinkFlo Secret Message",
          text: shareText,
          files: [file],
        };

        const canShareWithAll = navigator.canShare({ ...shareData, url: fullUrl });
        if (canShareWithAll) {
          shareData.url = fullUrl;
        }

        await navigator.share(shareData);

        toast({
          title: "Shared!",
          description: "Secret image and link shared successfully",
        });
      } else if (navigator.share) {
        await navigator.share({
          title: "LinkFlo Secret Message",
          text: shareText,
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
