import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { STATUS } from "@/app/payment_success/CheckoutStatus";
import { SERVICES } from "@/app/payment_success/Trials";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

function getStripeId(value) {
  return typeof value === "string" ? value : value?.id;
}

function getPeriodDate(value) {
  return value ? new Date(value * 1000) : null;
}

async function upsertVerifiedSubscription({ userId, customerId, subscription }) {
  const item = subscription.items.data?.[0];

  if (!item?.price) {
    throw new Error(`Subscription ${subscription.id} has no price item`);
  }

  const serviceKey = subscription.metadata?.serviceKey || null;
  const productId = getStripeId(item.price.product);
  const product = productId ? await stripe.products.retrieve(productId) : null;

  const { data, error } = await supabaseAdmin
    .from("subscriptions")
    .upsert(
      {
        user_id: userId,
        stripe_customer_id: customerId,
        stripe_subscription_id: subscription.id,
        status: subscription.status,
        stripe_product_id: product?.id || productId,
        product_name: product?.name || SERVICES[serviceKey]?.name || null,
        price_id: item.price.id || null,
        current_period_start: getPeriodDate(
          item.current_period_start || subscription.current_period_start
        ),
        current_period_end: getPeriodDate(
          item.current_period_end || subscription.current_period_end
        ),
        service_key: serviceKey,
        plan_type: subscription.metadata?.planType || SERVICES[serviceKey]?.type || null,
      },
      {
        onConflict: "stripe_subscription_id",
      }
    )
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("session_id");

    if (!sessionId) {
      return NextResponse.json({
        status: STATUS.MISSING,
        message: "Missing session_id",
      });
    }

    const checkoutSession = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["subscription", "payment_intent"],
    });

    // Verify one-time Setup & Installation payments
if (checkoutSession.mode === "payment") {
  if (
    checkoutSession.metadata?.paymentPurpose !==
    "setup_installation_test"
  ) {
    return NextResponse.json({
      status: STATUS.FAILED,
      message: "Unrecognized one-time payment",
    });
  }

  if (checkoutSession.status !== "complete") {
    return NextResponse.json({
      status:
        checkoutSession.status === "expired"
          ? STATUS.CANCELLED
          : STATUS.CHECKING,
      message: "Payment checkout is not complete",
    });
  }

  if (checkoutSession.payment_status !== "paid") {
    return NextResponse.json({
      status: STATUS.CHECKING,
      message: "Payment is still processing",
    });
  }

  const userId =
    checkoutSession.metadata.userId ||
    checkoutSession.client_reference_id;

  const stripeCustomerId = getStripeId(
    checkoutSession.customer
  );

  const paymentIntentId = getStripeId(
    checkoutSession.payment_intent
  );

  if (
    !userId ||
    !stripeCustomerId ||
    checkoutSession.amount_total == null ||
    !checkoutSession.currency
  ) {
    return NextResponse.json({
      status: STATUS.MISSING,
      message: "Payment session is missing required data",
    });
  }

  if (
    checkoutSession.client_reference_id &&
    checkoutSession.metadata.userId &&
    checkoutSession.client_reference_id !==
      checkoutSession.metadata.userId
  ) {
    return NextResponse.json({
      status: STATUS.FAILED,
      message: "Payment customer information does not match",
    });
  }

  // Confirm that the Ecocompute user exists
  const { data: user, error: userError } = await supabaseAdmin
    .from("users")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (userError) throw userError;

  if (!user) {
    return NextResponse.json({
      status: STATUS.MISSING,
      message: "Ecocompute user not found",
    });
  }

  // Record the verified payment
  const { error: paymentError } = await supabaseAdmin
    .from("payments")
    .upsert(
      {
        user_id: userId,
        stripe_customer_id: stripeCustomerId,
        stripe_checkout_session_id: checkoutSession.id,
        stripe_payment_intent_id: paymentIntentId,
        amount: checkoutSession.amount_total,
        currency: checkoutSession.currency,
        status: "paid",
        payment_purpose: "setup_installation_test",
      },
      {
        onConflict: "stripe_checkout_session_id",
      }
    );

  if (paymentError) throw paymentError;

  return NextResponse.json({
    status: STATUS.SUCCESS,
    userId,
    customerId: stripeCustomerId,
    paymentIntentId,
    paymentPurpose: "setup_installation_test",
    amount: checkoutSession.amount_total,
    currency: checkoutSession.currency,
  });
}

    if (
      checkoutSession.mode !== "subscription" ||
      checkoutSession.payment_status !== "paid" ||
      checkoutSession.status !== "complete"
    ) {
      return NextResponse.json({
        status: STATUS.CANCELLED,
        message: "Checkout session is not complete",
      });
    }

    const userId = checkoutSession.client_reference_id;
    const stripeCustomerId = getStripeId(checkoutSession.customer);
    const subscription =
      typeof checkoutSession.subscription === "string"
        ? await stripe.subscriptions.retrieve(checkoutSession.subscription)
        : checkoutSession.subscription;

    if (!userId || !stripeCustomerId || !subscription) {
      return NextResponse.json({
        status: STATUS.MISSING,
        message: "Checkout session is missing required data",
      });
    }

    const validSubscriptionStatuses = ["active", "trialing"];

    if (!validSubscriptionStatuses.includes(subscription.status)) {
      return NextResponse.json({
        status: STATUS.FAILED,
        message: `Subscription status is ${subscription.status}`,
      });
    }

    const { data: dbSubscription, error: dbError } = await supabaseAdmin
      .from("subscriptions")
      .select("*")
      .eq("user_id", userId)
      .eq("stripe_customer_id", stripeCustomerId)
      .eq("stripe_subscription_id", subscription.id)
      .maybeSingle();

    if (dbError) {
      console.error("Supabase subscription lookup failed:", dbError);

      return NextResponse.json(
        {
          status: STATUS.FAILED,
          message: "Database lookup failed",
        },
        { status: 500 }
      );
    }

    const verifiedSubscription =
      dbSubscription ||
      (await upsertVerifiedSubscription({
        userId,
        customerId: stripeCustomerId,
        subscription,
      }));

    return NextResponse.json({
      status: STATUS.SUCCESS,
      userId,
      customerId: stripeCustomerId,
      subscriptionId: subscription.id,
      subscriptionStatus: subscription.status,
      serviceKey: verifiedSubscription.service_key,
      planType: verifiedSubscription.plan_type,
    });
  } catch (error) {
    console.error("Verify session error:", error);

    return NextResponse.json(
      {
        status: STATUS.FAILED,
        message: "Unable to verify checkout session",
      },
      { status: 500 }
    );
  }
}
