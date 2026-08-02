import { FormEvent, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { useAuth } from "../context/AuthContext";
import { VaultDial } from "../components/VaultDial";
import { LedgerClock } from "../components/LedgerClock";

type Mode = "signin" | "register";

function extractErrorMessage(err: unknown): string {
  const anyErr = err as { response?: { data?: { detail?: string } } };
  return anyErr?.response?.data?.detail ?? "Something went wrong. Try again.";
}

function passwordStrength(password: string): number {
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
  return Math.min(score, 4);
}

const STRENGTH_LABEL = ["Too short", "Weak", "Okay", "Strong", "Very strong"];
const STRENGTH_COLOR = ["#c1443b", "#c1443b", "#c9a227", "#6b8f71", "#6b8f71"];

export default function AuthPage() {
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [unlocking, setUnlocking] = useState(false);

  const { login, register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const strength = useMemo(() => passwordStrength(password), [password]);

  function switchMode(next: Mode) {
    setMode(next);
    setFieldErrors({});
    setFormError(null);
  }

  function validate(): boolean {
    const errors: Record<string, string> = {};
    if (mode === "register" && name.trim().length < 2) {
      errors.name = "Enter your full name.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = "Enter a valid email address.";
    }
    if (password.length < 8) {
      errors.password = "Use at least 8 characters.";
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      if (mode === "signin") {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
      setUnlocking(true);
      setTimeout(() => navigate("/dashboard"), 650);
    } catch (err) {
      setFormError(extractErrorMessage(err));
      setSubmitting(false);
    }
  }

  async function handleGoogleSuccess(credential: string) {
    setFormError(null);
    setSubmitting(true);
    try {
      await loginWithGoogle(credential);
      setUnlocking(true);
      setTimeout(() => navigate("/dashboard"), 650);
    } catch (err) {
      setFormError(extractErrorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <div className="vault-screen">
      <section className="vault-brand">
        <div className="vault-mark">
          <span className="dot" />
          <strong>Vault</strong>
          <span>Access Control</span>
        </div>

        <div className="vault-hero">
          <VaultDial turns={password.length} unlocking={unlocking} />
          <h1>
            Your work deserves <em>a vault</em>, not a doorbell.
          </h1>
          <p>
            One combination gets you in — email and password, or your Google
            account. Sessions stay short-lived and every entry is logged.
          </p>
        </div>

        <div className="vault-footer">
          <span>Checkpoint 01 · Identity</span>
          <LedgerClock />
        </div>
      </section>

      <section className="vault-stage">
        <div className="vault-card">
          <div className="vault-card-eyebrow">
            <span>Deposit slip</span>
            <span>Ref. {mode === "signin" ? "SIGN-IN" : "NEW-ACCT"}</span>
          </div>
          <h2>{mode === "signin" ? "Enter the vault" : "Open an account"}</h2>

          <div className="vault-toggle" role="tablist" aria-label="Auth mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signin"}
              className={mode === "signin" ? "active" : ""}
              onClick={() => switchMode("signin")}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              className={mode === "register" ? "active" : ""}
              onClick={() => switchMode("register")}
            >
              Create account
            </button>
          </div>

          {formError && (
            <div className="vault-banner" role="alert">
              {formError}
            </div>
          )}

          <form className="vault-form" onSubmit={handleSubmit} noValidate>
            {mode === "register" && (
              <div className={`field${fieldErrors.name ? " has-error" : ""}`}>
                <label htmlFor="name">Full name</label>
                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Shashwat"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                {fieldErrors.name && <span className="field-error">{fieldErrors.name}</span>}
              </div>
            )}

            <div className={`field${fieldErrors.email ? " has-error" : ""}`}>
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
            </div>

            <div className={`field${fieldErrors.password ? " has-error" : ""}`}>
              <label htmlFor="password">Password</label>
              <div className="field-input-row">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="field-toggle-visibility"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              {fieldErrors.password && (
                <span className="field-error">{fieldErrors.password}</span>
              )}

              {mode === "register" && password.length > 0 && (
                <>
                  <div className="strength-meter">
                    {[0, 1, 2, 3].map((i) => (
                      <span
                        key={i}
                        style={{
                          background:
                            i < strength ? STRENGTH_COLOR[strength] : undefined,
                        }}
                      />
                    ))}
                  </div>
                  <span className="strength-label">{STRENGTH_LABEL[strength]}</span>
                </>
              )}
            </div>

            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting && <span className="spinner" />}
              <span>
                {submitting
                  ? "Verifying"
                  : mode === "signin"
                  ? "Unlock account"
                  : "Create account"}
              </span>
              {!submitting && <span className="stamp">→</span>}
            </button>
          </form>

          <div className="vault-divider">or continue with</div>

          <div className="google-btn-wrap">
            <GoogleLogin
              onSuccess={(credentialResponse) => {
                if (credentialResponse.credential) {
                  handleGoogleSuccess(credentialResponse.credential);
                }
              }}
              onError={() => setFormError("Google sign-in failed. Try again.")}
              theme="outline"
              shape="pill"
              width="336"
            />
          </div>

          <div className="vault-card-footer">
            {mode === "signin" ? (
              <>
                New here?{" "}
                <button type="button" onClick={() => switchMode("register")}>
                  Open an account
                </button>
              </>
            ) : (
              <>
                Already have access?{" "}
                <button type="button" onClick={() => switchMode("signin")}>
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
