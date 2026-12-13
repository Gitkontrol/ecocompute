import ManageBillingButton from "@/components/billing/ManageBillingButton";

export default function BillingPage() {
  return (
    <main className="min-h-screen p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-semibold">
            Billing & Subscriptions
          </h1>

          <p className="text-gray-500 mt-2">
            Manage your Ecocompute subscriptions,
            payment methods and invoices.
          </p>
        </div>

        <section className="rounded-xl border p-6 space-y-4">
          <h2 className="text-xl font-medium">
            Subscription Management
          </h2>

          <p className="text-gray-500">
            Access your secure billing portal to
            manage your payment methods and invoices.
          </p>

          <ManageBillingButton />
        </section>
      </div>
    </main>
  );
}