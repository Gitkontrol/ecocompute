// /app/api/stripe/route.js
// Create this file to handle checkout session creation using Stripe

import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { SERVICES, ACTIVE_SUBSCRIPTION_STATUSES } from '@/app/payment_success/Trials';
import { PURCHASE_REASONS } from '@/components/auth/PurchaseReasons';
import { STRIPE_PRICE_IDS } from '@/lib/stripePrices';



// Initialize Stripe with your secret key
if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error("STRIPE_SECRET_KEY is missing");
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2024-04-10"
});

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

//Separate client for verifying user access tokens
const supabaseAuth = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

function getSubscribedService(subscription) {
  return SERVICES[subscription.service_key];
}

function isSameServiceGroup(subscription, service) {
  return getSubscribedService(subscription)?.group === service.group;
}

function hasActiveEntitlement(subscription) {
  const periodEnd = subscription.current_period_end
    ? new Date(subscription.current_period_end)
    : null;

  return (
    ACTIVE_SUBSCRIPTION_STATUSES.includes(subscription.status) ||
    (periodEnd && periodEnd.getTime() > Date.now())
  );
}

function canPurchase(service, subscriptions) {
  const entitledSubscriptions = subscriptions.filter(hasActiveEntitlement);

  const hasBundle = entitledSubscriptions.some(
    (sub) => sub.plan_type === "bundle" && isSameServiceGroup(sub, service)
  );

  const activeIndividuals = entitledSubscriptions.filter(
    (sub) => sub.plan_type === "individual" && isSameServiceGroup(sub, service)
  );

  if (hasBundle && service.type === "individual") {
    return {
      allowed: false,
      reason: PURCHASE_REASONS.ALREADY_IN_BUNDLE,
      message: "This service is already included in your Business bundle.",
    };
  }

  if (
    service.type === "individual" &&
    activeIndividuals.some((sub) => sub.service_key === service.key)
  ) {
    return {
      allowed: false,
      reason: PURCHASE_REASONS.ALREADY_SUBSCRIBED,
      message: "You already have an active subscription for this service.",
    };
  }

  if (
    service.type === "individual" && activeIndividuals.length >= 2
  ) {
    return {
      allowed: false,
      reason: PURCHASE_REASONS.BUNDLE_REQUIRED,
      message: "You already have multiple individual subscriptions. Please choose the bundle instead",
    };
  }

  if (
    service.type === "bundle" && activeIndividuals.length > 0
  ) {
    return {
      allowed: false,
      reason: PURCHASE_REASONS.CANCEL_INDIVIDUALS_FIRST,
      message: "Your individual subscriptions must fully end before you can buy this bundle."
    };
  }

  return { allowed: true };
}


export async function POST(request) {
  try {
    const body = await request.json();

    const { serviceKey, purchaseType } = body;

    // Verify the Supabase access token
    const authHeader = request.headers.get("Authorization");

    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const accessToken = authHeader.substring(7);

    const {
      data: { user: authenticatedUser },
      error: authError,
    } = await supabaseAuth.auth.getUser(accessToken);

    if (authError || !authenticatedUser) {
      return NextResponse.json(
        { error: "Invalid or expired authentication session" },
        { status: 401 }
      );
    }

    const userId = authenticatedUser.id;


    // Temporary one-time Setup & Installation payment
    if (purchaseType === "setup_installation_test") {
      if (!userId) {
        return NextResponse.json(
          { error: "User ID is required" },
          { status: 400 }
        );
      }

      const priceId =
        process.env.STRIPE_PRICE_SETUP_INSTALLATION?.trim();

      if (!priceId) {
        return NextResponse.json(
          { error: "Setup & Installation Price ID is not configured" },
          { status: 400 }
        );
      }

      const { data: user, error: userError } = await db
        .from("users")
        .select("*")
        .eq("id", userId)
        .maybeSingle();

      if (userError) throw userError;

      if (!user) {
        return NextResponse.json(
          { error: "User not found" },
          { status: 404 }
        );
      }

      let customerId = user.stripe_customer_id;

      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user.email,
          metadata: {
            userId: user.id,
          },
        });

        customerId = customer.id;

        const { error: updateError } = await db
          .from("users")
          .update({ stripe_customer_id: customerId })
          .eq("id", user.id);

        if (updateError) {
          throw new Error(
            `Failed to save Stripe customer ID: ${updateError.message}`
          );
        }
      }

      const origin = process.env.NEXT_PUBLIC_SITE_URL;        

      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        customer: customerId,

        billing_address_collection: "required",

        customer_update: {
          address: "auto",
        },

        automatic_tax: {
          enabled: true,
        },

        consent_collection: {
          terms_of_service: "required",
        },

        line_items: [
          {
            price: priceId,
            quantity: 1,
          },
        ],

        metadata: {
          userId: user.id,
          priceId,
          paymentPurpose: "setup_installation_test",
        },

        payment_intent_data: {
          metadata: {
            userId: user.id,
            paymentPurpose: "setup_installation_test",
          },
        },

        success_url:
          `${origin}/payment_success?type=setup_payment&session_id={CHECKOUT_SESSION_ID}`,

        cancel_url:
          `${origin}/cancel?type=setup_payment_cancelled`,

        client_reference_id: user.id,
      });

      return NextResponse.json({ url: session.url });
    }

    
    const service = SERVICES[serviceKey]
      ? { ...SERVICES[serviceKey], key: serviceKey }
      : null;
    
    if(!service) {
      return NextResponse.json (
        {error: "Unknown service"},
        {status: 400}
      );
    }
    
    const priceId = STRIPE_PRICE_IDS[serviceKey];

    if(!priceId) {
      return NextResponse.json (
        {error: "Stripe Price ID is not configured for this service"},
        {status: 400}
      )
    }

    console.log(process.env.NEXT_PUBLIC_SITE_URL);
    console.log("priceId:", priceId);

    console.log({
      priceId,
      serviceKey,
      userId,
    });

    // rest of your logic...
        
    const { data: user } = await db
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

    if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const { data: subscriptions, error: subscriptionError } = await db
  .from("subscriptions")
  .select("service_key, plan_type, status, current_period_end")
  .eq("user_id", userId);

  if(subscriptionError) {
    throw subscriptionError;
  }

  const purchaseCheck = canPurchase(service, subscriptions || []);

  if(!purchaseCheck.allowed) {
    return NextResponse.json(
      {
        error: purchaseCheck.message,
        reason: purchaseCheck.reason,
      },
      { status: 409 }
    );
  }

  let customerId = user.stripe_customer_id;

  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email,
      metadata: {
        userId: user.id,
      },
    });

  customerId = customer.id;

  const { error } = await db
  .from("users")
  .update({
    stripe_customer_id: customerId,
  })
  .eq("id", user.id);

  if (error) {
    throw new Error(
      `Failed to save Stripe customer ID: ${error.message}`
    );
  }
}


   
// Create a checkout session
const origin = process.env.NEXT_PUBLIC_SITE_URL; 

const session = await stripe.checkout.sessions.create({
  mode: "subscription",

  // Reuse the existing Stripe Customer
  customer: customerId,

  // Billing address collection
  billing_address_collection: "required",

  // Save the address collected during Checkout
  // to the existing Stripe Customer
  customer_update: {
    address: "auto",
  },

  // Automatic tax calculation
  automatic_tax: {
    enabled: true,
  },

  // Explicitly collect payment methods, including during trials
  payment_method_collection: "always",

  // Require acceptance of Ecocompute's Terms of Service
  consent_collection: {
    terms_of_service: "required",
  },

  line_items: [
    {
      price: priceId,
      quantity: 1,
    },
  ],

  subscription_data: {
  ...(service.trialDays > 0
    ? { trial_period_days: service.trialDays }
    : {}),
    metadata: {
      userId: user.id,
      serviceKey,
      planType: service.type,
    },
  },

  success_url:
    `${origin}/payment_success?type=checkout&session_id={CHECKOUT_SESSION_ID}`,

  cancel_url:
    `${origin}/cancel?type=checkout_cancelled`,

  client_reference_id: user.id,

  metadata: {
    userId: user.id,
    priceId,
    serviceKey,
    toolName: service.name || "",
    planType: service.type,
  },
});

console.log("Checkout URL:", session.url);



    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error('Stripe checkout error:', error);
    return NextResponse.json({ error: 'Failed to create checkout session' }, { status: 500 });
  }
}

