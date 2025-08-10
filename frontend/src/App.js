// src/App.js
import React, { useState } from "react";
import axios from "axios";

const API = "http://localhost:4000";

export default function App() {
  const [step, setStep] = useState("register"); // register -> login -> otp -> profile
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [token, setToken] = useState(localStorage.getItem("mfa_token") || null);
  const [message, setMessage] = useState("");
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    setMessage(""); setLoading(true);
    try {
      const res = await axios.post(`${API}/register`, { email, password });
      setMessage(res.data.message || "Registered. Now login.");
      setStep("login");
    } catch (err) {
      setMessage(err.response?.data?.error || "Error registering");
    } finally { setLoading(false); }
  };

  const handleLogin = async () => {
    setMessage(""); setLoading(true);
    try {
      const res = await axios.post(`${API}/login`, { email, password });
      setMessage(
        `${res.data.message}. OTP sent to ${res.data.maskedEmail} — check server console in dev.`
      );
      setStep("otp");
    } catch (err) {
      setMessage(err.response?.data?.error || "Login failed");
    } finally { setLoading(false); }
  };

  const handleVerifyOtp = async () => {
    setMessage(""); setLoading(true);
    try {
      const res = await axios.post(`${API}/verify-otp`, { email, otp });
      setToken(res.data.token);
      localStorage.setItem("mfa_token", res.data.token);
      setMessage("OTP verified, logged in!");
      setStep("profile");
    } catch (err) {
      setMessage(err.response?.data?.error || "OTP verification failed");
    } finally { setLoading(false); }
  };

  const fetchProfile = async () => {
    setMessage(""); setLoading(true);
    try {
      const res = await axios.get(`${API}/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setProfile(res.data);
    } catch (err) {
      setMessage(err.response?.data?.error || "Error fetching profile");
    } finally { setLoading(false); }
  };

  const handleLogout = () => {
    setToken(null);
    localStorage.removeItem("mfa_token");
    setProfile(null);
    setStep("login");
    setMessage("Logged out.");
  };

  return (
    <div className="app-root">
      {/* Embedded CSS so it's a single file */}
      <style>{`
        :root{
          --bg1: #0f172a;
          --accent: #7c3aed;
          --accent-2: #06b6d4;
          --card: #ffffff;
          --muted: #6b7280;
        }
        *{box-sizing:border-box}
        body,html,#root{height:100%}
        .app-root{
          min-height:100vh;
          display:flex;
          align-items:center;
          justify-content:center;
          padding:24px;
          background: radial-gradient(1000px 600px at 10% 10%, rgba(124,58,237,0.12), transparent 10%),
                      linear-gradient(180deg, #e6eefb 0%, #f8fafc 100%);
          font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial;
        }
        .card{
          width:100%;
          max-width:420px;
          background: var(--card);
          border-radius:12px;
          box-shadow: 0 8px 30px rgba(16, 24, 40, 0.08);
          padding:22px;
          overflow:hidden;
          border: 1px solid rgba(15,23,42,0.03);
        }
        .brand {
          display:flex;
          gap:12px;
          align-items:center;
          margin-bottom:10px;
        }
        .logo {
          width:48px; height:48px;
          border-radius:10px;
          background: linear-gradient(135deg,var(--accent),var(--accent-2));
          display:inline-flex;
          align-items:center;
          justify-content:center;
          color:white;
          font-weight:700;
          font-size:18px;
          box-shadow: 0 6px 18px rgba(124,58,237,0.18);
        }
        h1{
          font-size:18px;
          margin:0;
          color:#0b1220;
        }
        p.subtitle{
          margin:6px 0 18px 0;
          color:var(--muted);
          font-size:13px;
        }
        .field{margin-bottom:12px; display:flex; flex-direction:column; gap:6px}
        label{font-size:13px; color:#0b1220; font-weight:600}
        input[type="email"], input[type="password"], input[type="text"]{
          padding:10px 12px;
          border-radius:8px;
          border:1px solid #e6e9ee;
          font-size:14px;
          outline:none;
          transition: box-shadow .15s, border-color .15s;
        }
        input:focus{
          box-shadow: 0 6px 18px rgba(99,102,241,0.12);
          border-color: rgba(124,58,237,0.7);
        }
        .row{display:flex; gap:10px}
        .btn{
          display:inline-flex;
          align-items:center;
          justify-content:center;
          gap:8px;
          padding:10px 14px;
          border-radius:8px;
          border:none;
          cursor:pointer;
          font-weight:600;
          font-size:14px;
        }
        .btn-primary{background: linear-gradient(90deg,var(--accent),var(--accent-2)); color:white; box-shadow: 0 8px 18px rgba(7,89,133,0.08);}
        .btn-ghost{background:transparent; border:1px solid #e6e9ee; color:#0b1220}
        .meta{font-size:13px; color:var(--muted); margin-top:8px}
        .message{padding:10px;border-radius:8px;margin-bottom:12px;font-size:14px}
        .message.info{background:#eef2ff;color:#4338ca;border:1px solid #e0e7ff}
        .message.error{background:#fff1f2;color:#b91c1c;border:1px solid #fee2e2}
        pre.profile{
          background:#0b1220;color:#e6eefb;padding:12px;border-radius:8px;overflow:auto;font-size:13px;
        }
        .small-link{font-size:13px;color:var(--accent);cursor:pointer;text-decoration:underline;background:none;border:none;padding:0}
        .footer-row{display:flex;align-items:center;justify-content:space-between;margin-top:14px;gap:8px}
        .loading{opacity:0.8}
        @media (max-width:420px){
          .card{padding:16px}
        }
      `}</style>

      <div className="card" role="main" aria-live="polite">
        <div className="brand">
          <div className="logo">MFA</div>
          <div>
            <h1>Human? Hacker? Either way, you can register.</h1>
            <p className="subtitle">Secure sign-in using password + OTP </p>
          </div>
        </div>

        {message && (
          <div className={`message ${message.toLowerCase().includes("error") ? "error" : "info"}`}>
            {message}
          </div>
        )}

        {step === "register" && (
          <>
            <div className="field">
              <label>Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
            </div>

            <div className="field">
              <label>Password</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Choose a strong password" />
            </div>

            <div className="row">
              <button className={`btn btn-primary ${loading ? "loading":""}`} onClick={handleRegister} disabled={loading}>Register</button>
              <button className="btn btn-ghost" onClick={() => { setStep("login"); setMessage(""); }}>Already have an account?</button>
            </div>

            <div className="meta">Tip: After registering, click <strong>Login</strong> to receive OTP (server console in dev).</div>
          </>
        )}

        {step === "login" && (
          <>
            <div className="field">
              <label>Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
            </div>

            <div className="field">
              <label>Password</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password" />
            </div>

            <div className="row">
              <button className={`btn btn-primary ${loading ? "loading":""}`} onClick={handleLogin} disabled={loading}>Send OTP</button>
              <button className="btn btn-ghost" onClick={() => { setStep("register"); setMessage(""); }}>Register</button>
            </div>

            <div className="meta">Registered? login to generate OTP. Check server console for OTP during development.</div>
          </>
        )}

        {step === "otp" && (
          <>
            <div className="field">
              <label>Enter OTP</label>
              <input type="text" value={otp} onChange={e => setOtp(e.target.value)} placeholder="6-digit code" />
            </div>

            <div className="row">
              <button className={`btn btn-primary ${loading ? "loading":""}`} onClick={handleVerifyOtp} disabled={loading}>Verify OTP</button>
              <button className="btn btn-ghost" onClick={() => { setStep("login"); setMessage(""); }}>Cancel</button>
            </div>

            <div className="meta">If testing locally the OTP is logged in the backend console (safe for dev only).</div>
          </>
        )}

        {step === "profile" && (
          <>
            <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12}}>
              <div style={{fontWeight:700}}>Account</div>
              <div style={{display:"flex", gap:8}}>
                <button className="btn btn-ghost" onClick={handleLogout}>Logout</button>
                <button className="btn btn-primary" onClick={fetchProfile}>Load profile</button>
              </div>
            </div>

            {!profile ? (
              <div className="meta">Click <strong>Load profile</strong> to fetch protected data with your token.</div>
            ) : (
              <pre className="profile">{JSON.stringify(profile, null, 2)}</pre>
            )}
          </>
        )}

        <div className="footer-row">
          <div style={{fontSize:13, color:"#64748b"}}>Only humans may proceed… hackers, take notes.😏</div>
          <div>
            {step !== "profile" && token && (
              <button className="small-link" onClick={() => { setStep("profile"); fetchProfile(); }}>Go to profile</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}