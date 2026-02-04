import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Camera, X, RotateCcw, Check } from "lucide-react";
import { motion } from "framer-motion";

interface CameraCaptureProps {
  onCapture: (imageData: string) => void;
  onClose: () => void;
}

export function CameraCapture({ onCapture, onClose }: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const startCamera = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      setError("Could not access camera. Please ensure you have granted camera permissions.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
  }, [stream]);

  const capturePhoto = useCallback(() => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        const imageData = canvas.toDataURL("image/jpeg", 0.8);
        setCapturedImage(imageData);
        stopCamera();
      }
    }
  }, [stopCamera]);

  const retake = useCallback(() => {
    setCapturedImage(null);
    startCamera();
  }, [startCamera]);

  const confirmCapture = useCallback(() => {
    if (capturedImage) {
      onCapture(capturedImage);
      onClose();
    }
  }, [capturedImage, onCapture, onClose]);

  const handleClose = useCallback(() => {
    stopCamera();
    onClose();
  }, [stopCamera, onClose]);

  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [stream]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4"
    >
      <div className="relative w-full max-w-2xl">
        <Button
          onClick={handleClose}
          variant="ghost"
          size="icon"
          className="absolute -top-12 right-0 text-white"
          data-testid="button-close-camera"
        >
          <X className="w-6 h-6" />
        </Button>

        <div className="rounded-2xl overflow-hidden bg-black aspect-video relative">
          {!stream && !capturedImage && !error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
              <Camera className="w-16 h-16 mb-4 opacity-50" />
              <Button
                onClick={startCamera}
                size="lg"
                className="gap-2"
                disabled={isLoading}
                data-testid="button-start-camera"
              >
                {isLoading ? "Starting..." : "Start Camera"}
              </Button>
            </div>
          )}

          {error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-6 text-center">
              <Camera className="w-16 h-16 mb-4 opacity-50" />
              <p className="text-red-400 mb-4">{error}</p>
              <Button onClick={startCamera} variant="outline" data-testid="button-retry-camera">
                Try Again
              </Button>
            </div>
          )}

          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${stream && !capturedImage ? "block" : "hidden"}`}
            data-testid="video-preview"
          />

          {capturedImage && (
            <img
              src={capturedImage}
              alt="Captured"
              className="w-full h-full object-cover"
              data-testid="image-captured"
            />
          )}

          <canvas ref={canvasRef} className="hidden" />
        </div>

        <div className="flex justify-center gap-4 mt-6">
          {stream && !capturedImage && (
            <Button
              onClick={capturePhoto}
              size="lg"
              className="rounded-full"
              data-testid="button-capture"
            >
              <Camera className="w-6 h-6" />
              Capture
            </Button>
          )}

          {capturedImage && (
            <>
              <Button
                onClick={retake}
                variant="outline"
                size="lg"
                className="gap-2"
                data-testid="button-retake"
              >
                <RotateCcw className="w-5 h-5" />
                Retake
              </Button>
              <Button
                onClick={confirmCapture}
                size="lg"
                className="gap-2"
                data-testid="button-confirm-capture"
              >
                <Check className="w-5 h-5" />
                Use Photo
              </Button>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
