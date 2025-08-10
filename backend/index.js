// CommonJS style
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const jwt = require("jsonwebtoken");
const { generateOtp, hashPassword, comparePassword, hashOtp, maskEmail, nowISO } = require("./utils");

const app = express();
app.use(express.json());
app.use(helmet());
app.use(cors({ origin: "http://localhost:3000", credentials: true }));

const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || "super-secret-demo"; // use env in prod
const OTP_TTL = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN = 30 * 1000; // 30 seconds
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_TIME = 15 * 60 * 1000; // 15 minutes

// Rate limiter for auth endpoints (extra layer)
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { error: "Too many requests, slow down." }
});
app.use("/login", authLimiter);
app.use("/verify-otp", authLimiter);
app.use("/resend-otp", authLimiter);

// In-memory stores for demo
const users = {}; // { email: { passwordHash, failedAttempts, lockedUntil, lastLogin, logs: [] } }
const otpStore = {}; // { email: { otpHash, expiresAt, attempts, resendCooldownUntil } }

// Helper: add log
function addLog(email, ip, status, note = "") {
  if (!users[email]) return;
  users[email].logs.unshift({ time: nowISO(), ip, status, note });
  // limit logs length
  if (users[email].logs.length > 50) users[email].logs.pop();
}

// Register
app.post("/register", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: "Email & password required" });
  if (users[email]) return res.status(400).json({ error: "User exists" });

  const passwordHash = await hashPassword(password);
  users[email] = { passwordHash, failedAttempts: 0, lockedUntil: null, lastLogin: null, logs: [] };
  res.json({ success: true, message: "Registered" });
});

// Login (step 1): password check + OTP generation
app.post("/login", async (req, res) => {
  const { email, password } = req.body;
  const ip = req.ip || req.connection.remoteAddress;
  const user = users[email];
  if (!user) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  // check lockout
  if (user.lockedUntil && Date.now() < user.lockedUntil) {
    const remaining = Math.ceil((user.lockedUntil - Date.now()) / 1000);
    return res.status(423).json({ error: `Account locked. Try again in ${remaining}s` });
  }

  const ok = await comparePassword(password, user.passwordHash);
  if (!ok) {
    user.failedAttempts = (user.failedAttempts || 0) + 1;
    addLog(email, ip, "Failed", "Wrong password");
    if (user.failedAttempts >= MAX_FAILED_ATTEMPTS) {
      user.lockedUntil = Date.now() + LOCKOUT_TIME;
      user.failedAttempts = 0;
    }
    return res.status(401).json({ error: "Invalid credentials" });
  }

  // reset failed attempts on success
  user.failedAttempts = 0;

  // create OTP
  const otp = generateOtp(6);
  const otpHash = hashOtp(otp);
  otpStore[email] = {
    otpHash,
    expiresAt: Date.now() + OTP_TTL,
    attempts: 0,
    resendCooldownUntil: Date.now() + RESEND_COOLDOWN
  };

  // For demo: log OTP to console. In prod: send via email/SMS.
  console.log(`Demo OTP for ${email}: ${otp}`);
  addLog(email, ip, "OTP_SENT", `OTP generated, expires in ${OTP_TTL/1000}s`);

  res.json({
    success: true,
    message: "OTP sent",
    maskedEmail: maskEmail(email),
    otpTtlSec: Math.floor(OTP_TTL / 1000),
    resendCooldownSec: Math.floor(RESEND_COOLDOWN / 1000)
  });
});

// Resend OTP
app.post("/resend-otp", (req, res) => {
  const { email } = req.body;
  const ip = req.ip;
  const user = users[email];
  if (!user) return res.status(400).json({ error: "No such user" });

  const existing = otpStore[email];
  if (existing && Date.now() < existing.resendCooldownUntil) {
    const remaining = Math.ceil((existing.resendCooldownUntil - Date.now()) / 1000);
    return res.status(429).json({ error: `Wait ${remaining}s before resending` });
  }

  const otp = generateOtp(6);
  otpStore[email] = {
    otpHash: hashOtp(otp),
    expiresAt: Date.now() + OTP_TTL,
    attempts: 0,
    resendCooldownUntil: Date.now() + RESEND_COOLDOWN
  };

  console.log(`Demo RESENT OTP for ${email}: ${otp}`);
  addLog(email, ip, "OTP_RESENT");
  res.json({ success: true, message: "OTP resent", resendCooldownSec: Math.floor(RESEND_COOLDOWN / 1000) });
});

// Verify OTP (step 2)
app.post("/verify-otp", (req, res) => {
  const { email, otp } = req.body;
  const ip = req.ip;
  const user = users[email];
  if (!user) return res.status(400).json({ error: "No such user" });

  const data = otpStore[email];
  if (!data) return res.status(400).json({ error: "No OTP requested" });

  if (Date.now() > data.expiresAt) {
    delete otpStore[email];
    addLog(email, ip, "Failed", "OTP expired");
    return res.status(400).json({ error: "OTP expired" });
  }

  // check attempts
  data.attempts = (data.attempts || 0) + 1;
  if (data.attempts > 5) {
    user.lockedUntil = Date.now() + LOCKOUT_TIME;
    delete otpStore[email];
    addLog(email, ip, "Failed", "OTP attempt lockout");
    return res.status(423).json({ error: "Too many OTP attempts. Account locked." });
  }

  if (hashOtp(otp) !== data.otpHash) {
    addLog(email, ip, "Failed", "Wrong OTP");
    return res.status(400).json({ error: "Invalid OTP" });
  }

  // success: clear OTP, update last login, issue token
  delete otpStore[email];
  user.lastLogin = nowISO();
  addLog(email, ip, "Success", "Logged in");

  const token = jwt.sign({ email }, JWT_SECRET, { expiresIn: "1h" });
  res.json({ success: true, token, expiresInSec: 3600 });
});

// Protected profile route — returns user info & logs
app.get("/profile", (req, res) => {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: "No token" });
  const token = auth.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = users[decoded.email];
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({
      email: decoded.email,
      lastLogin: user.lastLogin,
      logs: user.logs,
      tokenExp: Math.floor(jwt.decode(token).exp)
    });
  } catch (err) {
    return res.status(401).json({ error: "Invalid token" });
  }
});

// Simple logout endpoint for client to call (stateless demo)
app.post("/logout", (req, res) => {
  // In stateless JWT setup, logout is handled client-side by discarding token.
  res.json({ success: true });
});

// Start
app.listen(PORT, () => console.log(`MFA demo backend listening on ${PORT}`));
