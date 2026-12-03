import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api, ApiError } from "../lib/api.js";
import { Field, Input, ToastProvider, useToast } from "./ui.jsx";

export default function Login() {
  return (
    <ToastProvider>
      <LoginCard />
    </ToastProvider>
  );
}

function LoginCard() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [form, setForm] = useState({ email: "", password: "" });
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .session()
      .then(({ user }) => {
        if (user) navigate("/admin/dashboard", { replace: true });
      })
      .catch(() => {});
  }, [navigate]);

  const submit = async (event) => {
    event.preventDefault();
    if (status === "loading") return;
    setStatus("loading");
    setError("");
    try {
      await api.login({ email: form.email.trim(), password: form.password });
      toast.success("Authenticated. Welcome back.");
      const target = location.state?.from || "/admin/dashboard";
      navigate(target, { replace: true });
    } catch (apiError) {
      setError(apiError instanceof ApiError ? apiError.message : "Sign in failed.");
      setStatus("idle");
    }
  };

  return (
    <div className="login">
      <div className="login__bg" aria-hidden="true" />
      <div className="login__grid" aria-hidden="true" />

      <div className="login__card">
        <Link to="/" className="login__back mono">
          ← Back to site
        </Link>

        <div className="login__brand">
          <span className="brand__mark">AR</span>
          <div>
            <strong>Control</strong>
            <span className="mono">Private administration</span>
          </div>
        </div>

        <h1>Authenticate</h1>
        <p className="muted login__intro">
          This area is restricted to the portfolio owner. There is no public registration.
        </p>

        <form onSubmit={submit} className="login__form">
          <Field label="Email">
            <Input
              type="email"
              autoComplete="username"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              placeholder="admin@arnavroy.dev"
              required
            />
          </Field>

          <Field label="Password">
            <Input
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              placeholder="••••••••••"
              required
            />
          </Field>

          {error ? (
            <p className="login__error" role="alert">
              {error}
            </p>
          ) : null}

          <button type="submit" className="btn btn--solid login__submit" disabled={status === "loading"}>
            {status === "loading" ? "Verifying…" : "Enter console"}
          </button>
        </form>

        <p className="mono dim login__foot">Sessions expire after 7 days · Argon2id hashing</p>
      </div>
    </div>
  );
}
