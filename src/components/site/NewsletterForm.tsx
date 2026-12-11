import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mt-5 space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const r = await supabase
            .from("newsletter_subscribers")
            .insert({ email: email.trim().toLowerCase(), consent: true });
          if (r.error && r.error.code !== "23505") throw r.error;
          toast.success("Subscription received");
          setEmail("");
        } catch {
          toast.error("Subscription could not be saved. Please try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <Input
        aria-label="Newsletter email"
        type="email"
        required
        placeholder="Email address"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="bg-background text-foreground"
      />
      <label className="flex gap-2 text-xs">
        <input type="checkbox" required />I consent to receive foundation email updates.
      </label>
      <Button type="submit" variant="gold" disabled={busy}>
        Subscribe
      </Button>
    </form>
  );
}
