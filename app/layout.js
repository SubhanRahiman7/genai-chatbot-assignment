import "./globals.css";

export const metadata = {
  title: "Persona-Based AI Chatbot",
  description: "Assignment chatbot with Scaler mentor personas",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
