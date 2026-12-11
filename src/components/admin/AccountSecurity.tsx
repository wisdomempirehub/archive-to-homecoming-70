import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
export function AccountSecurity() {
  const router = useRouter();
  const qc = useQueryClient();
  const [factor, setFactor] = useState<{ id: string; qr: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ["mfa"],
    queryFn: async () => {
      const [f, a] = await Promise.all([
        supabase.auth.mfa.listFactors(),
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      ]);
      if (f.error) throw f.error;
      if (a.error) throw a.error;
      return { factors: f.data.totp, level: a.data.currentLevel };
    },
  });
  async function enroll() {
    setBusy(true);
    try {
      const r = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Foundation staff authenticator",
      });
      if (r.error) throw r.error;
      setFactor({ id: r.data.id, qr: r.data.totp.qr_code });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Unable to set up authenticator");
    } finally {
      setBusy(false);
    }
  }
  async function verify() {
    const id = factor?.id ?? q.data?.factors.find((f) => f.status === "verified")?.id;
    if (!id) return;
    setBusy(true);
    try {
      const r = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code });
      if (r.error) throw r.error;
      setFactor(null);
      setCode("");
      await qc.invalidateQueries();
      await router.invalidate();
      toast.success("Authenticator verified");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Invalid code");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="max-w-xl">
      <h1 className="text-3xl font-bold text-navy">Account security</h1>
      <p className="mt-3 text-muted-foreground">
        Authenticator protection requires a six-digit code in addition to your password. Once
        enabled, administrative records require a verified session.
      </p>
      {q.isError ? (
        <p role="alert">Security settings could not be loaded.</p>
      ) : (
        <>
          <p className="mt-6 font-semibold">
            {q.data?.factors.some((f) => f.status === "verified")
              ? "Authenticator enabled"
              : "Authenticator not yet enabled"}
          </p>
          {!q.data?.factors.some((f) => f.status === "verified") && !factor && (
            <Button className="mt-4" disabled={busy} onClick={enroll}>
              Set up authenticator
            </Button>
          )}
          {factor && (
            <>
              <img src={factor.qr} alt="Authenticator setup QR code" className="my-5 h-52 w-52" />
              <p className="text-sm">Scan using your authenticator app, then enter its code.</p>
            </>
          )}
          {(factor ||
            (q.data?.factors.some((f) => f.status === "verified") && q.data.level !== "aal2")) && (
            <form
              className="mt-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void verify();
              }}
            >
              <Label htmlFor="mfa-code">Authenticator code</Label>
              <Input
                id="mfa-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
              <Button disabled={busy}>Verify code</Button>
            </form>
          )}
          {q.data?.level === "aal2" && (
            <p className="mt-4 text-secondary">
              Your current session has multifactor verification.
            </p>
          )}
        </>
      )}
    </div>
  );
}
