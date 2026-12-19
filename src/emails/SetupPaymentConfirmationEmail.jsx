
import {  Html,  Head,  Preview,  Body,  Container,  Text,  Section, } from "@react-email/components";
import { Img } from "@react-email/img";

export function SetupPaymentConfirmation({
  userName,
  amountPaid,
  siteUrl = "https://ecocompute.tech",
}) {
  return (
    <Html>
      <Head />
      <Preview>
        Your Ecocompute Setup & Installation payment is confirmed.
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
          <Section style={{ textAlign: "center" }}>
            <Img
              src={`${siteUrl}/logo.png`}
              alt="Ecocompute"
              width="200"
              height="40"
              style={{
                margin: "0 auto",
                paddingBottom: "40px",
              }}
            />

            <Text
              style={{
                fontSize: "22px",
                fontWeight: "bold",
                color: "#15803d",
              }}
            >
              Payment Confirmed
            </Text>
          </Section>

          <Text
            style={{
              fontSize: "16px",
              color: "#374151",
              marginTop: "20px",
            }}
          >
            Dear {userName || "Customer"},
          </Text>

          <Text
            style={{
              fontSize: "16px",
              color: "#374151",
              lineHeight: "1.6",
            }}
          >
            Your one-time payment for Ecocompute's{" "}
            <strong>Setup & Installation</strong> service has
            been received successfully.
          </Text>

          <Section
            style={{
              backgroundColor: "#f9fafb",
              padding: "16px",
              borderRadius: "8px",
              marginTop: "20px",
            }}
          >
            <Text
              style={{
                fontSize: "14px",
                color: "#6b7280",
                margin: "0 0 8px",
              }}
            >
              Amount paid
            </Text>

            <Text
              style={{
                fontSize: "22px",
                fontWeight: "bold",
                color: "#111827",
                margin: 0,
              }}
            >
              {amountPaid}
            </Text>
          </Section>

          <Text
            style={{
              fontSize: "16px",
              color: "#374151",
              marginTop: "24px",
              lineHeight: "1.6",
            }}
          >
            Thank you for choosing Ecocompute. We appreciate
            your business.
          </Text>

          <Text
            style={{
              fontSize: "14px",
              color: "#6b7280",
              marginTop: "24px",
            }}
          >
            The Ecocompute Team
          </Text>

          <Section
            style={{
              borderTop: "1px solid #e5e7eb",
              paddingTop: "25px",
              marginTop: "40px",
              textAlign: "center",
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

export default SetupPaymentConfirmation;
