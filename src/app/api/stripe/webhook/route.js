
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { Resend } from "resend";
import { Welcome } from "@/emails/WelcomeEmail";
import { Failed } from "@/emails/FailedEmail";
import SetupConfirmation from "@/emails/SetupPaymentConfirmationEmail";
import { PaymentActionRequiredEmail } from "@/emails/PaymentActionRequiredEmail";
import { Canceled } from "@/emails/CanceledEmail";
import { SERVICES } from "@/app/payment_success/Trials";
import { createClient } from "@supabase/supabase-js";


const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const resend = new Resend(process.env.RESEND_API_KEY);

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://ecocompute.tech";

const emailFrom =
  process.env.RESEND_FROM_EMAIL || "noreply@ecocompute.tech";

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

function getStripeId(value) {
  return typeof value === "string" ? value : value?.id;
}

function getPeriodDate(value) {
  return value ? new Date(value * 1000) : null;
}

async function getUserByStripeCustomerId(customerId) {
  if (!customerId) return null;

  const { data, error } = await db
    .from("users")
    .select("*")
    .eq("stripe_customer_id", customerId)
    .maybeSingle();

  if (error) throw error;

  return data;
}

async function upsertSubscription(subscriptionData) {
  const { data, error } = await db
    .from("subscriptions")
    .upsert(subscriptionData, {
      onConflict: "stripe_subscription_id",
    })
    .select();

  if (error) throw error;

  return data?.[0] || null;
}

async function subscriptionToRow(subscription) {
  const item = subscription.items.data?.[0];

  if (!item?.price) {
    throw new Error(
      `Subscription ${subscription.id} has no price item`
    );
  }

  const productId = getStripeId(item.price.product);

  const product = productId
    ? await stripe.products.retrieve(productId)
    : null;

  const serviceKey = subscription.metadata?.serviceKey || null;

  return {
    stripe_customer_id: getStripeId(subscription.customer),
    stripe_subscription_id: subscription.id,
    status: subscription.status,
    stripe_product_id: product?.id || productId,
    product_name:
      product?.name || SERVICES[serviceKey]?.name || null,
    price_id: item.price.id || null,
    current_period_start: getPeriodDate(
      item.current_period_start || subscription.current_period_start
    ),
    current_period_end: getPeriodDate(
      item.current_period_end || subscription.current_period_end
    ),
    service_key: serviceKey,
    plan_type:
      subscription.metadata?.planType ||
      SERVICES[serviceKey]?.type ||
      null,
  };
}

async function syncStripeSubscription(subscriptionOrId) {
  const stripeSubscriptionId = getStripeId(subscriptionOrId);

  if (!stripeSubscriptionId) return null;

  const subscription =
    typeof subscriptionOrId === "string"
      ? await stripe.subscriptions.retrieve(stripeSubscriptionId)
      : subscriptionOrId;

  const customerId = getStripeId(subscription.customer);

  const user = await getUserByStripeCustomerId(customerId);

  if (!user) {
    console.log("No user found for Stripe customer:", customerId);
    return null;
  }

  const row = await subscriptionToRow(subscription);

  await upsertSubscription({
    ...row,
    user_id: user.id,
  });

  return { user, subscription, row };
}

/**
 * Claim a Stripe event before processing it.
 * Prevents duplicate processing of already completed events.
 */
async function claimWebhookEvent(event) {
  const { data: inserted, error: insertError } = await db
    .from("stripe_webhook_events")
    .insert({
      event_id: event.id,
      event_type: event.type,
      status: "processing",
      error_message: null,
      processed_at: new Date().toISOString(),
    })
    .select("event_id")
    .maybeSingle();

  if (!insertError && inserted) {
    return { claimed: true };
  }

  if (insertError?.code !== "23505") {
    throw insertError || new Error(
      "Could not claim Stripe webhook event"
    );
  }

  const { data: existing, error: readError } = await db
    .from("stripe_webhook_events")
    .select("status, processed_at")
    .eq("event_id", event.id)
    .maybeSingle();

  if (readError) throw readError;

  if (!existing) {
    throw new Error(`Could not read Stripe event ${event.id}`);
  }

  if (existing.status === "processed") {
    return { claimed: false };
  }

  const staleProcessing =
    existing.status === "processing" &&
    new Date(existing.processed_at).getTime() <
      Date.now() - 10 * 60 * 1000;

  if (
    existing.status === "processing" &&
    !staleProcessing
  ) {
    return { claimed: false };
  }

  let reclaimQuery = db
    .from("stripe_webhook_events")
    .update({
      status: "processing",
      error_message: null,
      processed_at: new Date().toISOString(),
    })
    .eq("event_id", event.id);

  if (existing.status === "failed") {
    reclaimQuery = reclaimQuery.eq("status", "failed");
  } else {
    reclaimQuery = reclaimQuery
      .eq("status", "processing")
      .lt(
        "processed_at",
        new Date(Date.now() - 10 * 60 * 1000).toISOString()
      );
  }

  const { data: reclaimed, error: reclaimError } =
    await reclaimQuery.select("event_id").maybeSingle();

  if (reclaimError) throw reclaimError;

  return { claimed: Boolean(reclaimed) };
}

async function markWebhookEvent(
  eventId,
  status,
  errorMessage = null
) {
  const { error } = await db
    .from("stripe_webhook_events")
    .update({
      status,
      error_message: errorMessage,
      processed_at: new Date().toISOString(),
    })
    .eq("event_id", eventId);

  if (error) throw error;
}

async function processSetupPayment(session) {
  if (
    session.mode !== "payment" ||
    session.metadata?.paymentPurpose !== "setup_installation_test"
  ) {
    return;
  }

  const userId =
    session.metadata.userId || session.client_reference_id;

  if (!userId) {
    throw new Error("Setup payment is missing its user ID");
  }

  const { data: user, error: userError } = await db
    .from("users")
    .select("id, email, full_name")
    .eq("id", userId)
    .maybeSingle();

  if (userError) throw userError;

  if (!user) {
    throw new Error(`No Ecocompute user found: ${userId}`);
  }

  if (session.amount_total == null || !session.currency) {
    throw new Error("Setup payment is missing its amount or currency");
  }

  const { data: existingPayment, error: existingError } = await db
    .from("payments")
    .select("status")
    .eq("stripe_checkout_session_id", session.id)
    .maybeSingle();

  if (existingError) throw existingError;

  const paymentStatus =
    session.payment_status === "paid"
      ? "paid"
      : existingPayment?.status === "paid"
        ? "paid"
        : "pending";

  const { error: paymentError } = await db
    .from("payments")
    .upsert(
      {
        user_id: user.id,
        stripe_customer_id: getStripeId(session.customer),
        stripe_checkout_session_id: session.id,
        stripe_payment_intent_id: getStripeId(session.payment_intent),
        amount: session.amount_total,
        currency: session.currency,
        status: paymentStatus,
        payment_purpose: "setup_installation_test",
      },
      { onConflict: "stripe_checkout_session_id" }
    );

  if (paymentError) throw paymentError;

  if (paymentStatus !== "paid") {
    console.log("SETUP PAYMENT PENDING:", session.id);
    return;
  }

  // Atomically claim the confirmation email.
  const { data: emailClaim, error: claimError } = await db
    .from("payments")
    .update({ confirmation_email_status: "sending" })
    .eq("stripe_checkout_session_id", session.id)
    .eq("confirmation_email_status", "pending")
    .select("id")
    .maybeSingle();

  if (claimError) throw claimError;

  if (!emailClaim) {
    console.log(
      "SETUP CONFIRMATION EMAIL ALREADY CLAIMED OR SENT:",
      session.id
    );
    return;
  }

  try {
    if (!user.email) {
      throw new Error("User has no email address");
    }

    const formattedAmount = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: session.currency.toUpperCase(),
    }).format(session.amount_total / 100);

    const { data, error } = await resend.emails.send({
      from: emailFrom,
      to: user.email,
      subject: "Your Ecocompute setup payment is confirmed",
      react: (
        <SetupConfirmation
          userName={user.full_name}
          amountPaid={formattedAmount}
          siteUrl={siteUrl}
        />
      ),
    });

    if (error) {
      throw new Error(JSON.stringify(error));
    }

    const { error: updateError } = await db
      .from("payments")
      .update({ confirmation_email_status: "sent" })
      .eq("stripe_checkout_session_id", session.id);

    if (updateError) throw updateError;

    console.log("SETUP PAYMENT CONFIRMATION EMAIL SENT:", data?.id);
  } catch (error) {
    await db
      .from("payments")
      .update({ confirmation_email_status: "pending" })
      .eq("stripe_checkout_session_id", session.id)
      .eq("confirmation_email_status", "sending");

    throw error;
  }
}

/**
 * Sends the appropriate payment recovery email.
 *
 * invoice.payment_failed:
 *   Creates a Stripe Billing Portal session.
 *
 * invoice.payment_action_required:
 *   Uses the Stripe hosted invoice URL.
 */
async function sendFailedPaymentEmail({
  user,
  invoice,
  paymentActionRequired,
}) {
  if (!user?.email) {
    console.log(
      "No customer email found for invoice:",
      invoice.id
    );
    return;
  }

  let recoveryUrl = null;

  if (paymentActionRequired) {
    recoveryUrl = invoice.hosted_invoice_url || null;
  } else {
    const customerId = getStripeId(invoice.customer);

    if (customerId) {
      const portalSession =
        await stripe.billingPortal.sessions.create({
          customer: customerId,
          return_url: `${siteUrl}/`,
        });

      recoveryUrl = portalSession.url;
    }
  }

  if (!recoveryUrl) {
    throw new Error(
      `No payment recovery URL available for invoice ${invoice.id}`
    );
  }

  const subscriptionId = getStripeId(invoice.subscription);

  let planName = "Subscription";

  if (subscriptionId) {
    const subscription =
      await stripe.subscriptions.retrieve(subscriptionId);

    const serviceKey = subscription.metadata?.serviceKey;

    planName =
      SERVICES[serviceKey]?.name ||
      subscription.items.data?.[0]?.price?.nickname ||
      "Subscription";
  }

  const emailComponent = paymentActionRequired ? (
    <PaymentActionRequiredEmail
      userName={user.full_name}
      planName={planName}
      recoveryUrl={recoveryUrl}
      siteUrl={siteUrl}
    />
  ) : (
    <Failed
      userName={user.full_name}
      planName={planName}
      recoveryUrl={recoveryUrl}
      siteUrl={siteUrl}
    />
  );

  const { data, error } = await resend.emails.send({
    from: emailFrom,
    to: user.email,
    subject: paymentActionRequired
      ? "Action required to complete your Ecocompute payment"
      : "Payment failed",
    react: emailComponent,
  });

  if (error) {
    console.error(
      "PAYMENT EMAIL ERROR:",
      JSON.stringify(error)
    );

    throw new Error(
      "Failed to send payment recovery email"
    );
  }

  console.log(
    paymentActionRequired
      ? "PAYMENT ACTION REQUIRED EMAIL SENT:"
      : "FAILED PAYMENT EMAIL SENT:",
    data?.id
  );
}

export async function POST(req) {
  console.log("WEBHOOK: POST request received");
  const sig = req.headers.get("stripe-signature");
  const body = await req.text();

  let event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );

    console.log("WEBHOOK: Signature verified", {
    eventId: event.id,
    eventType: event.type,
  });


  } catch (err) {
    return new NextResponse(
      `Webhook Error: ${err.message}`,
      { status: 400 }
    );
  }

  let claimed = false;

  try {
    
    console.log("WEBHOOK: Claiming event", event.id);
    const claim = await claimWebhookEvent(event);    

    claimed = claim.claimed;

    console.log("WEBHOOK: Event claim result", claim);
    
    if (!claimed) {
      return NextResponse.json({
        received: true,
        duplicate: true,
      });
    }

    switch (event.type) {
      
      case "checkout.session.completed": {
        // Handle one-time Setup & Installation payments
        if (
          session.mode === "payment" &&
          session.metadata?.paymentPurpose === "setup_installation_test"
        ) {
          await processSetupPayment(session);
          break;
        }

        // Never process an unrecognized one-time payment as a subscription
        if (session.mode === "payment") {
          console.log("Unrecognized one-time payment:", session.id);
          break;
        }

      // Existing subscription handling remains unchanged
      const result = await syncStripeSubscription(
        session.subscription
      );

      if (result?.user?.email) {
        const serviceName =
          SERVICES[result.row.service_key]?.name ||
          result.row.product_name ||
          "Subscription";

        const { data, error } = await resend.emails.send({
          from: emailFrom,
          to: result.user.email,
          subject: "Welcome to Ecocompute",
          react: (
            <Welcome
              userName={result.user.full_name}
              planName={serviceName}
              siteUrl={siteUrl}
            />
          ),
        });

        if (error) {
          console.error(
            "RESEND FAILED:",
            JSON.stringify(error)
          );

          throw new Error("Welcome email failed to send");
        }

        console.log("RESEND SENT:", data?.id);
      }

      break;
    }


    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;

      await processSetupPayment(session);

      break;
    }

    case "checkout.session.async_payment_failed": {
      const session = event.data.object;

      if (
        session.mode === "payment" &&
        session.metadata?.paymentPurpose === "setup_installation_test"
      ) {
        const { error } = await db
          .from("payments")
          .update({ status: "failed" })
          .eq("stripe_checkout_session_id", session.id)
          .eq("status", "pending");

        if (error) throw error;

        console.log("SETUP PAYMENT FAILED:", session.id);
      }

      break;
    }


      case "customer.subscription.created":
      case "customer.subscription.updated": {
        await syncStripeSubscription(event.data.object);
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object;

        const result = await syncStripeSubscription(sub);

        if (result?.user?.email) {
          const { error } = await resend.emails.send({
            from: emailFrom,
            to: result.user.email,
            subject: "Your subscription has been canceled",
            react: (
              <Canceled
                userName={result.user.full_name}
              />
            ),
          });

          if (error) {
            throw new Error(
              "Cancellation email failed to send"
            );
          }
        }

        break;
      }

      case "invoice.paid":
      case "invoice.payment_succeeded": {
        await syncStripeSubscription(
          event.data.object.subscription
        );

        break;
      }

      case "invoice_payment.paid": {
        const invoiceId = getStripeId(
          event.data.object.invoice
        );

        if (invoiceId) {
          const invoice =
            await stripe.invoices.retrieve(invoiceId);

          await syncStripeSubscription(invoice.subscription);
        }

        break;
      }

      // Ordinary payment failure OR authentication required.
      case "invoice.payment_failed":
      case "invoice.payment_action_required": {
        const invoice = event.data.object;

        const customerId = getStripeId(invoice.customer);

        const user = await getUserByStripeCustomerId(
          customerId
        );

        await syncStripeSubscription(invoice.subscription);

        await sendFailedPaymentEmail({
          user,
          invoice,
          paymentActionRequired:
            event.type === "invoice.payment_action_required",
        });

        break;
      }

      case "customer.created":
      case "checkout.session.expired":
        break;

      default:
        console.log("Unhandled event:", event.type);
    }

    await markWebhookEvent(event.id, "processed");

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error(
      "Stripe webhook processing error:",
      error
    );

    if (claimed && event?.id) {
      try {
        await markWebhookEvent(
          event.id,
          "failed",
          String(error?.message || error).slice(0, 2000)
        );
      } catch (markError) {
        console.error(
          "Could not mark Stripe event failed:",
          markError
        );
      }
    }

    return new NextResponse("Webhook error", {
      status: 500,
    });
  }
}
