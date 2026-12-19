"use client";
import { supabase } from "@/lib/supabaseClient";
import { useState } from "react";
import { useRequireAuth } from "../../app/hooks/requireAuth";

export default function SetupInstallation() {
  const { requireAuth } = useRequireAuth();
  const [loading, setLoading] = useState(false);

  const handlePurchase = () => {
    requireAuth(async () => {
      if (loading) return;

      setLoading(true);

      try {
        const { data: { session }, error: sessionError } =
          await supabase.auth.getSession();

        if (sessionError || !session?.access_token) {
          throw new Error("Your session has expired. Please sign in again.");
        }

        const response = await fetch("/api/stripe", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            purchaseType: "setup_installation_test",
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to start checkout.");
        }

        if (!data.url) {
          throw new Error("No checkout URL returned.");
        }

        window.location.href = data.url;

      } catch (error) {
        console.error("Setup & Installation checkout error:", error);
        alert(error.message || "Something went wrong. Please try again.");
      } finally {
        setLoading(false);
      }
    }, { requireVerified: true });
  };

  return (
    <section className="mt-16">
      <div className="max-w-3xl mx-auto rounded-2xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-md p-8 text-center">
        <h3 className="text-3xl font-bold mb-3">
          Setup & Installation
        </h3>

        <p className="text-gray-600 dark:text-gray-400 mb-6">
          Get your selected Ecocompute services configured and installed
          with our one-time setup service.
        </p>

        <p className="text-5xl font-bold mb-2">
          $10.00
        </p>

        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
          One-time payment
        </p>

        <button
          onClick={handlePurchase}
          disabled={loading}
          className="bg-blue-600 hover:bg-blue-500 disabled:bg-blue-400 text-white font-semibold px-8 py-3 rounded-lg transition"
        >
          {loading ? "Redirecting..." : "Purchase Setup & Installation"}
        </button>
      </div>
    </section>
  );
}
