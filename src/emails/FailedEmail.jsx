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

export function Failed({
  userName,
  planName = "Subscription",
  recoveryUrl,
  siteUrl = "https://ecocompute.tech",
}) {
  return (
    <Html>
      <Head />
      <Preview>
        Payment failed for your {planName} plan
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
              alt="Logo"
              width="200"
              height="40"
              style={{
                margin: "0 auto",
                paddingBottom: "40px",
                paddingLeft: "5px",
              }}
            />

            <Img
              src={`${siteUrl}/Failed-Payment.svg`}
              alt="Payment Failed"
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
                color: "#b91c1c",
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
                ⚠️
              </span>{" "}
              Payment Failed — Action Needed
            </Text>
          </Section>

          <Text
            style={{
              fontSize: "16px",
              color: "#374151",
              marginTop: "12px",
            }}
          >
            Dear {userName || "Customer"}, we were unable to
            process your most recent payment for the{" "}
            <strong>{planName}</strong> plan.
          </Text>

          <Text
            style={{
              fontSize: "16px",
              color: "#374151",
              marginTop: "12px",
            }}
          >
            Please update your payment information to avoid
            any interruption in your access.
          </Text>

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
                  backgroundColor: "#dc2626",
                  color: "#ffffff",
                  padding: "12px 24px",
                  borderRadius: "8px",
                  textDecoration: "none",
                  fontWeight: "bold",
                  display: "inline-block",
                }}
              >
                Update Payment Info
              </Button>
            </Section>
          )}

          <Text
            style={{
              fontSize: "14px",
              color: "#6b7280",
              marginTop: "20px",
              marginBottom: "50px",
            }}
          >
            If you recently updated your payment details,
            you can ignore this email.
          </Text>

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


export default Failed;




// import {
//   Html,
//   Head,
//   Preview,
//   Body,
//   Container,
//   Text,
//   Button,
//   Section,
// } from "@react-email/components";
// import { Img } from "@react-email/img";

// export function Failed({
//   userName,
//   planName = "Subscription",
//   recoveryUrl,
//   paymentActionRequired = true,
//   siteUrl = "https://ecocompute.tech",
// }) {
//   const previewText = paymentActionRequired
//     ? `Authentication required for your ${planName} payment`
//     : `Payment failed for your ${planName} plan`;

//   const heading = paymentActionRequired
//     ? "Payment Authentication Required"
//     : "Payment Failed — Action Needed";

//   const buttonText = paymentActionRequired
//     ? "Complete Payment"
//     : "Update Payment Info";

//   return (
//     <Html>
//       <Head />
//       <Preview>{previewText}</Preview>

//       <Body style={{ backgroundColor: "#f9fafb", fontFamily: "Arial, sans-serif" }}>
//         <Container
//           style={{
//             backgroundColor: "#ffffff",
//             padding: "24px",
//             borderRadius: "12px",
//             maxWidth: "600px",
//             margin: "40px auto",
//           }}
//         >
//           <Section style={{ textAlign: "center" }}>
//             <Img
//               src={`${siteUrl}/logo.png`}
//               alt="Logo"
//               width="200"
//               height="40"
//               style={{
//                 margin: "0 auto",
//                 paddingBottom: "40px",
//                 paddingLeft: "5px",
//               }}
//             />
//             <Img
//               src={`${siteUrl}/Failed-Payment.svg`}
//               alt="Payment issue"
//               width={300}
//               height={300}
//               style={{ display: "block", margin: "0 auto" }}
//             />
//             <Text
//               style={{
//                 fontSize: "20px",
//                 fontWeight: "bold",
//                 color: "#b91c1c",
//                 lineHeight: "24px",
//                 marginTop: "-10px",
//               }}
//             >
//               <span style={{ fontSize: "17px", verticalAlign: "bottom", lineHeight: "27px" }}>
//                 ⚠️
//               </span>{" "}
//               {heading}
//             </Text>
//           </Section>

//           <Text style={{ fontSize: "16px", color: "#374151", marginTop: "12px" }}>
//             Dear {userName || "Customer"},{" "}
//             {paymentActionRequired
//               ? "your recent payment for the"
//               : "we were unable to process your most recent payment for the"}{" "}
//             <strong>{planName}</strong> plan
//             {paymentActionRequired
//               ? " requires additional authentication before it can be completed."
//               : "."}
//           </Text>

//           <Text style={{ fontSize: "16px", color: "#374151", marginTop: "12px" }}>
//             {paymentActionRequired
//               ? "Please complete the required authentication to avoid any interruption in your access."
//               : "Please update your payment information to avoid any interruption in your access."}
//           </Text>

//           {(
//             <Section style={{ textAlign: "left", marginTop: "24px" }}>
//               <Button
//                 href={recoveryUrl || "https://example.com/test-recovery"}
//                 style={{
//                   backgroundColor: "#dc2626",
//                   color: "#ffffff",
//                   padding: "12px 24px",
//                   borderRadius: "8px",
//                   textDecoration: "none",
//                   fontWeight: "bold",
//                   display: "inline-block",
//                 }}
//               >
//                 {buttonText}
//               </Button>
//             </Section>
//           )}

//           <Text style={{ fontSize: "14px", color: "#6b7280", marginTop: "20px", marginBottom: "50px" }}>
//             {paymentActionRequired
//               ? "If you have already completed the authentication, you can ignore this email."
//               : "If you recently updated your payment details, you can ignore this email."}
//           </Text>

//           <Section
//             style={{
//               borderTop: "1px solid #e5e7eb",
//               paddingTop: "25px",
//               marginTop: "30px",
//               textAlign: "center",
//               width: "100%",
//             }}
//           >
//             <Text style={{ color: "#9ca3af", fontSize: "12px", lineHeight: 1.8, margin: 0 }}>
//               © 2026 Ecocompute. All rights reserved.
//               <br />
//               Secure tools and services built for modern teams.
//             </Text>
//           </Section>
//         </Container>
//       </Body>
//     </Html>
//   );
// }

// export const PreviewProps = {
//   userName: "Test Customer",
//   planName: "Basic Plan",
//   recoveryUrl: "https://example.com/test-recovery",
//   paymentActionRequired: false,
//   siteUrl: "https://ecocompute.tech",
// };

// export default Failed;



