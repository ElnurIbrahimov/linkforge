export default function OfflinePage() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#09090b",
        color: "#fafafa",
        fontFamily: "system-ui, sans-serif",
        textAlign: "center",
        padding: "20px",
      }}
    >
      <h1 style={{ fontSize: "2rem", marginBottom: "1rem" }}>You're offline</h1>
      <p style={{ color: "#a1a1aa", marginBottom: "1.5rem" }}>
        Check your internet connection and try again.
      </p>
      <a
        href="/"
        style={{
          backgroundColor: "#a78bfa",
          color: "#09090b",
          padding: "0.75rem 1.5rem",
          borderRadius: "0.5rem",
          textDecoration: "none",
          fontWeight: 600,
        }}
      >
        Go to LinkForge
      </a>
    </div>
  );
}