
import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Text,
  Button,
  Section,
} from "@react-email/components";
import { Img } from "@react-email/img";

export function PaymentActionRequiredEmail({
  userName,
  planName = "Subscription",
  recoveryUrl,
  siteUrl = "https://ecocompute.tech",
}) {
  return (
    <Html>
      <Head />
      <Preview>
        Action required to complete your {planName} payment
      </Preview>

      <Body
        style={{
          backgroundColor: "#f9fafb",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <Container
          style={{
            backgroundColor: "#ffffff",
            padding: "24px",
            borderRadius: "12px",
            maxWidth: "600px",
            margin: "40px auto",
          }}
        >
          {/* Header and illustration */}
          <Section style={{ textAlign: "center" }}>
            <Img
              src={`${siteUrl}/logo.png`}
              alt="Ecocompute"
              width="200"
              height="40"
              style={{
                margin: "0 auto",
                paddingBottom: "40px",
                paddingLeft: "5px",
              }}
            />

            <Img
              src={`${siteUrl}/auth.jpg`}
              alt="Payment Authentication Required"
              width={300}
              height={300}
              style={{
                display: "block",
                margin: "0 auto",
              }}
            />

            <Text
              style={{
                fontSize: "20px",
                fontWeight: "bold",
                color: "#b45309",
                lineHeight: "24px",
                marginTop: "-10px",
              }}
            >
              <span
                style={{
                  fontSize: "17px",
                  verticalAlign: "bottom",
                  lineHeight: "27px",
                }}
              >
                🔐
              </span>{" "}
              Additional Authentication Required
            </Text>
          </Section>

          {/* Main message */}
          <Text
            style={{
              fontSize: "16px",
              color: "#374151",
              marginTop: "12px",
            }}
          >
            Dear {userName || "Customer"}, your recent payment
            for the <strong>{planName}</strong> plan requires
            additional authentication before it can be completed.
          </Text>

          <Text
            style={{
              fontSize: "16px",
              color: "#374151",
              marginTop: "12px",
            }}
          >
            Your bank or card issuer may require you to verify
            this payment through a secure authentication process,
            such as 3D Secure (3DS).
          </Text>

          <Text
            style={{
              fontSize: "16px",
              color: "#374151",
              marginTop: "12px",
            }}
          >
            Please use the button below to continue to Stripe's
            secure payment page and complete the required
            authentication.
          </Text>

          {/* Authentication button */}
          {recoveryUrl && (
            <Section
              style={{
                textAlign: "left",
                marginTop: "24px",
              }}
            >
              <Button
                href={recoveryUrl}
                style={{
                  backgroundColor: "#d97706",
                  color: "#ffffff",
                  padding: "12px 24px",
                  borderRadius: "8px",
                  textDecoration: "none",
                  fontWeight: "bold",
                  display: "inline-block",
                }}
              >
                Complete Payment
              </Button>
            </Section>
          )}

          {/* Additional information */}
          <Text
            style={{
              fontSize: "14px",
              color: "#6b7280",
              marginTop: "20px",
              marginBottom: "50px",
            }}
          >
            If you have already completed the authentication
            and payment, you can ignore this email.
          </Text>

          {/* Footer */}
          <Section
            style={{
              borderTop: "1px solid #e5e7eb",
              paddingTop: "25px",
              marginTop: "30px",
              textAlign: "center",
              width: "100%",
            }}
          >
            <Text
              style={{
                color: "#9ca3af",
                fontSize: "12px",
                lineHeight: 1.8,
                margin: 0,
              }}
            >
              © 2026 Ecocompute. All rights reserved.
              <br />
              Secure tools and services built for modern teams.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export default PaymentActionRequiredEmail;
