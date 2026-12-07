import "./style.css";
export const metadata = {
  title: "Service operations · Morning review",
  description: "Find the service to investigate and inspect the evidence.",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to dashboard
        </a>
        {children}
      </body>
    </html>
  );
}
