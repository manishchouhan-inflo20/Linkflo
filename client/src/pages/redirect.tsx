import { useEffect, useState } from "react";
import { useRoute } from "wouter";
import { Loader2 } from "lucide-react";

export default function RedirectPage() {
  const [, params] = useRoute("/r/:shortCode");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (params?.shortCode) {
      fetch(`/api/r/${params.shortCode}`)
        .then((res) => {
          if (!res.ok) {
            throw new Error("URL not found");
          }
          return res.json();
        })
        .then((data) => {
          if (data.url) {
            window.location.href = data.url;
          } else {
            setError("Invalid URL response");
          }
        })
        .catch((err) => {
          setError(err.message || "Failed to resolve URL");
        });
    }
  }, [params?.shortCode]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Link Not Found</h1>
          <p className="text-muted-foreground">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-primary" />
        <p className="text-muted-foreground">Redirecting...</p>
      </div>
    </div>
  );
}
