
import Image from "next/image";
import Link from "next/link";
import Lottie from "lottie-react";
import { STATUS } from "./CheckoutStatus";

import checkingSubStatus from "../../../public/animations/B13caK2kl2.json";
import subCheckSuccess from "../../../public/animations/check.json";

const content = {
  [STATUS.CHECKING]: {
    animation: checkingSubStatus,
    title: "Confirming Payment...",
    message: "Please wait while we verify your subscription.",
    primaryHref: null,
    primaryText: null,
  },
  [STATUS.SUCCESS]: {
    animation: subCheckSuccess,
    title: "Payment Successful!",
    message: "Thank you for subscribing! A confirmation email has been sent to you.",
    primaryHref: "/",
    primaryText: "Go to Homepage",
  },
  [STATUS.FAILED]: {
    image: "/error.png",
    title: "Payment Not Verified",
    message: "We could not verify your subscription. If you were charged, please contact support.",
    primaryHref: "/pricing",
    primaryText: "Try Again",
  },
  [STATUS.MISSING]: {
    image: "/404.png",
    title: "Checkout Not Completed",
    message: "We could not find a completed checkout session for this visit.",
    primaryHref: "/pricing",
    primaryText: "Try Again",
  },
  [STATUS.CANCELLED]: {
    image: "/cancelled.jpg",
    title: "Checkout Cancelled",
    message: "Your subscription was not completed. You can try again whenever you are ready.",
    primaryHref: "/pricing",
    primaryText: "Try Again",
  },
};

const setupPaymentContent = {
  [STATUS.CHECKING]: {
    title: "Confirming Payment...",
    message: "Please wait while we verify your Setup & Installation payment.",
  },
  [STATUS.SUCCESS]: {
    title: "Payment Successful!",
    message: "Your one-time Setup & Installation payment has been received. Thank you for choosing Ecocompute.",
  },
  [STATUS.FAILED]: {
    title: "Payment Not Verified",
    message: "We could not verify your Setup & Installation payment. If you were charged, please contact support.",
  },
  [STATUS.MISSING]: {
    title: "Checkout Not Completed",
    message: "We could not find a completed payment session for this visit.",
  },
  [STATUS.CANCELLED]: {
    title: "Checkout Cancelled",
    message: "Your Setup & Installation payment was not completed. You can try again whenever you are ready.",
  },
};

export default function CheckoutResult({ status, type = "checkout" }) {
  const result = content[status] || content[STATUS.FAILED];

  const setupContent = setupPaymentContent[status];

  const displayResult =
    type === "setup_payment" && setupContent
      ? { ...result, ...setupContent }
      : result;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
      <div className="bg-white shadow-lg rounded-2xl max-w-md w-full p-8 text-center">
        {displayResult.animation ? (
          <Lottie
            animationData={displayResult.animation}
            loop={status === STATUS.CHECKING}
            className="w-48 h-48 mx-auto"
          />
        ) : (
          <Image
            src={displayResult.image}
            alt="Checkout status"
            width={150}
            height={150}
            className="mx-auto mb-4"
          />
        )}

        <h1 className="text-2xl font-bold text-gray-800">
          {displayResult.title}
        </h1>

        <p className="text-gray-400 mt-3 font-roboto font-thin text-sm">
          {displayResult.message}
        </p>

        {displayResult.primaryHref && (
          <Link
            href={displayResult.primaryHref}
            className="inline-block mt-6 bg-indigo-600 text-white font-semibold px-5 py-3 rounded-lg hover:bg-indigo-700 transition"
          >
            {displayResult.primaryText}
          </Link>
        )}
      </div>
    </div>
  );
}
