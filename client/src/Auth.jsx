import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "./services/api";
import "../Auth.css"; //Imports the authentication page styling from the client root directory [by -23101024]

export default function Auth({ onAuthenticated, initialMode = "login" }) {
  const [isLogin, setIsLogin] = useState(initialMode === "login");
  const [name, setName] = useState("");
  const [role, setRole] = useState("student"); // students or employers (SMEs); employers can post gigs
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [method, setMethod] = useState("email");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const finishAuthentication = useCallback(async (response) => {
    const { token, user } = response.data;
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));

    // Load user profile to get trust score
    try {
      const profileResponse = await api.get("/profile");
      if (profileResponse.data.user) {
        user.trustScore = profileResponse.data.user.trustScore;
        user.totalReviews = profileResponse.data.user.totalReviews;
        localStorage.setItem("user", JSON.stringify(user));
      }
    } catch (err) {
      console.error("Failed to load user profile:", err);
    }

    onAuthenticated(user);
  }, [onAuthenticated]);

  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) return undefined;
    const renderGoogleButton = () => {
      const button = document.getElementById("google-signin-button");
      if (!button || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          setError("");
          setLoading(true);
          try {
            await finishAuthentication(await api.post("/auth/google", { credential, role }));
          } catch (requestError) {
            setError(requestError.response?.data?.message || "Google sign-in failed.");
          } finally {
            setLoading(false);
          }
        },
      });
      button.replaceChildren();
      window.google.accounts.id.renderButton(button, { theme: "outline", size: "large", width: 300 });
    };
    const script = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    script?.addEventListener("load", renderGoogleButton);
    renderGoogleButton();
    return () => script?.removeEventListener("load", renderGoogleButton);
  }, [finishAuthentication, role]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const endpoint = isLogin ? "/auth/login" : "/auth/register";

      const response = await api.post(endpoint, {
        ...(isLogin ? {} : { name, role }),
        email,
        password,
      });

      finishAuthentication(response);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const requestOtp = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/auth/otp/request", {
        phone,
        purpose: isLogin ? "login" : "register",
        ...(!isLogin ? { name, email, role } : {}),
      });
      setOtpSent(true);
      setError(data.message);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not send verification code.");
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      finishAuthentication(await api.post("/auth/otp/verify", { phone, code: otp }));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Phone verification failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <Link to="/" className="auth-back">← Back to GigCampus</Link>
      <div className="auth-card">
        <h1>GigCampus</h1>

        <p>
          {isLogin
            ? "Welcome back! Sign in to continue."
            : "Create your GigCampus account."}
        </p>

        <h2>{isLogin ? "Login" : "Register"}</h2>

        <div className="auth-methods" role="tablist" aria-label="Sign-in method">
          <button type="button" className={method === "email" ? "selected" : ""} onClick={() => { setMethod("email"); setError(""); }}>Email</button>
          <button type="button" className={method === "phone" ? "selected" : ""} onClick={() => { setMethod("phone"); setError(""); setOtpSent(false); }}>Phone OTP</button>
        </div>

        {method === "email" ? (
          <form onSubmit={handleSubmit}>
            {!isLogin && <>
              <label>Full Name<input type="text" value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter your name" required /></label>
              <label>I am a<select value={role} onChange={(event) => setRole(event.target.value)}><option value="student">Student</option><option value="employer">Employer (SME)</option></select></label>
            </>}
            <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Enter your email" required /></label>
            <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" minLength={8} required /></label>
            <button type="submit" disabled={loading}>{loading ? "Please wait..." : isLogin ? "Login" : "Create Account"}</button>
          </form>
        ) : <form onSubmit={otpSent ? verifyOtp : requestOtp}>
          {!isLogin && <>
            <label>Full Name<input value={name} onChange={(event) => setName(event.target.value)} required placeholder="Enter your name" /></label>
            <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="name@email.com" /></label>
            <label>I am a<select value={role} onChange={(event) => setRole(event.target.value)}><option value="student">Student</option><option value="employer">Employer (SME)</option></select></label>
          </>}
          <label>Phone number<input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+8801XXXXXXXXX" required /></label>
          {otpSent && <label>6-digit verification code<input inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(event) => setOtp(event.target.value)} pattern="[0-9]{6}" required /></label>}
          <button type="submit" disabled={loading}>{loading ? "Please wait..." : otpSent ? "Verify and continue" : "Send verification code"}</button>
          {otpSent && <button className="auth-resend" type="button" onClick={requestOtp} disabled={loading}>Send a new code</button>}
        </form>}

        {error && <p className={error.includes("sent") || error.includes("successfully") ? "auth-notice" : "auth-error"} role="status">{error}</p>}

        <div className="auth-google">
          {import.meta.env.VITE_GOOGLE_CLIENT_ID
            ? <div id="google-signin-button" />
            : <p>Google sign-in is available after the app is configured with a Google OAuth client ID.</p>}
        </div>

        <p className="auth-switch">
          {isLogin
            ? "Don't have an account?"
            : "Already have an account?"}

          <button
            type="button"
            onClick={() => {
              setIsLogin(!isLogin);
              setError("");
              setOtp("");
              setOtpSent(false);
            }}
          >
            {isLogin ? "Register" : "Login"}
          </button>
        </p>
      </div>
    </div>
  );
}
