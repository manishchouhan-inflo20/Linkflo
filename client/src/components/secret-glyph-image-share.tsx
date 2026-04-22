import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Copy, Download, Share2, Image, Loader2, Check } from "lucide-react";
import * as QRCode from "qrcode";
import { getSymbolName } from "@/lib/symbol-names";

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
  const glyphNames = glyphSequence.map((symbol) => getSymbolName(symbol));
  const glyphTextWithNames = glyphSequence
    .map((symbol, index) => `${symbol} (${glyphNames[index]})`)
    .join(" ");

  const generateImage = useCallback(async (): Promise<Blob | null> => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const width = 900;
    const height = 620;
    const padding = 40;

    canvas.width = width;
    canvas.height = height;

    // Light background gradient — white to pale lavender/teal
    const bgGradient = ctx.createLinearGradient(0, 0, width, height);
    bgGradient.addColorStop(0, "#ffffff");
    bgGradient.addColorStop(1, "#f5f0ff");
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, width, height);

    // Top accent bar (indigo → violet)
    const barGradient = ctx.createLinearGradient(0, 0, width, 0);
    barGradient.addColorStop(0, "#4f46e5");
    barGradient.addColorStop(1, "#7c3aed");
    ctx.fillStyle = barGradient;
    ctx.fillRect(0, 0, width, 6);

    // Subtle outer border
    ctx.strokeStyle = "rgba(124, 58, 237, 0.15)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(1, 6, width - 2, height - 7);

    // Lock icon area (decorative pill above title)
    ctx.fillStyle = "rgba(124, 58, 237, 0.10)";
    ctx.beginPath();
    ctx.roundRect(width / 2 - 44, padding, 88, 28, 14);
    ctx.fill();
    ctx.fillStyle = "#7c3aed";
    ctx.font = "bold 13px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("🔒  E2E Encrypted", width / 2, padding + 19);

    // Title
    ctx.fillStyle = "#1e293b";
    ctx.font = "bold 30px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Secret Message", width / 2, padding + 72);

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

      // Glyph box — white card with indigo/violet tint
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxHeight, 10);
      ctx.fill();

      const boxTint = ctx.createLinearGradient(boxX, boxY, boxX + boxW, boxY + boxHeight);
      boxTint.addColorStop(0, "rgba(79, 70, 229, 0.09)");
      boxTint.addColorStop(1, "rgba(124, 58, 237, 0.11)");
      ctx.fillStyle = boxTint;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxHeight, 10);
      ctx.fill();

      ctx.strokeStyle = "rgba(124, 58, 237, 0.30)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxHeight, 10);
      ctx.stroke();

      ctx.fillStyle = "#1e293b";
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
        color: { dark: "#7c3aed", light: "#ffffff" },
        errorCorrectionLevel: "M",
      });

      const qrImage = new window.Image();
      await new Promise<void>((resolve, reject) => {
        qrImage.onload = () => resolve();
        qrImage.onerror = reject;
        qrImage.src = qrDataUrl;
      });

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 12);
      ctx.fill();

      ctx.strokeStyle = "rgba(124, 58, 237, 0.25)";
      ctx.lineWidth = 1.5;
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

    ctx.fillStyle = "#64748b";
    ctx.font = "15px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("To decrypt this secret, visit:", textCenterX, infoY);

    ctx.fillStyle = "#4f46e5";
    ctx.font = "bold 15px system-ui, -apple-system, sans-serif";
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

    ctx.fillStyle = "#94a3b8";
    ctx.font = "13px system-ui, -apple-system, sans-serif";
    ctx.fillText("The full link with key must be shared securely", textCenterX, infoY + 50);

    // Footer branding pill
    const footerText = `LinkFlo · ${shortCode}`;
    ctx.font = "bold 11px system-ui, -apple-system, sans-serif";
    const ftw = ctx.measureText(footerText).width + 24;
    const ftx = textCenterX - ftw / 2;
    const fty = infoY + 68;
    const footerGrad = ctx.createLinearGradient(ftx, fty, ftx + ftw, fty);
    footerGrad.addColorStop(0, "#4f46e5");
    footerGrad.addColorStop(1, "#7c3aed");
    ctx.fillStyle = footerGrad;
    ctx.beginPath();
    ctx.roundRect(ftx, fty, ftw, 20, 10);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(footerText, textCenterX, fty + 14);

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
      const glyphText = glyphTextWithNames;

      const htmlContent = `<div><p>${glyphText}</p><p><a href="${scanLink}">Decode glyphs</a> · <a href="${secretLink}">View secret</a></p></div>`;
      const textContent = `${glyphText}\nDecode: ${scanLink}\nView secret: ${secretLink}`;

      const items: Record<string, Blob> = { "image/png": blob };
      try {
        items["text/html"] = new Blob([htmlContent], { type: "text/html" });
        items["text/plain"] = new Blob([textContent], { type: "text/plain" });
      } catch {}

      await navigator.clipboard.write([new ClipboardItem(items)]);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({ title: "Copied!", description: "Image and links copied to clipboard" });
    } catch (error: any) {
      if (error.name === "NotAllowedError") {
        toast({ title: "Permission Denied", description: "Clipboard access not allowed. Try downloading instead.", variant: "destructive" });
      } else {
        toast({ title: "Copy Failed", description: "Could not copy. Try downloading instead.", variant: "destructive" });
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
      toast({ title: "Downloaded!", description: "Secret glyph image saved to your device" });
    } catch {
      toast({ title: "Download Failed", description: "Could not download image", variant: "destructive" });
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
      const shareText = `${glyphTextWithNames}\n\nDecrypt this secret: ${fullUrl}`;

      if (navigator.share && navigator.canShare({ files: [file] })) {
        const shareData: ShareData = { title: "LinkFlo Secret Message", text: shareText, files: [file] };
        if (navigator.canShare({ ...shareData, url: fullUrl })) shareData.url = fullUrl;
        await navigator.share(shareData);
        toast({ title: "Shared!", description: "Secret image and link shared successfully" });
      } else if (navigator.share) {
        await navigator.share({ title: "LinkFlo Secret Message", text: shareText, url: fullUrl });
        toast({ title: "Shared!", description: "Secret link shared successfully" });
      } else {
        toast({ title: "Share Not Supported", description: "Your browser doesn't support sharing. Try copying or downloading.", variant: "destructive" });
      }
    } catch (error: any) {
      if (error.name !== "AbortError") {
        toast({ title: "Share Failed", description: "Could not share secret", variant: "destructive" });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <Button variant="outline" size="sm" onClick={handleCopyImage} disabled={isGenerating} className="gap-2" data-testid="button-copy-secret-image">
        {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : copied ? <Check className="w-4 h-4 text-green-500" /> : <Image className="w-4 h-4" />}
        {copied ? "Copied!" : "Copy Image"}
      </Button>
      <Button variant="outline" size="sm" onClick={handleShare} disabled={isGenerating} className="gap-2" data-testid="button-share-secret-image">
        {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}
        Share
      </Button>
      <Button variant="outline" size="sm" onClick={handleDownload} disabled={isGenerating} className="gap-2" data-testid="button-download-secret-image">
        {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
        Download
      </Button>
    </div>
  );
}
