import { useState } from "react";
import { api } from "./api";

export default function Auth({ onLogin }) {
  const [isNew, setNew] = useState(false);
  const [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    try {
      if (isNew) await api("/auth/register", { method: "POST", body });
      onLogin(await api("/auth/login", { method: "POST", body }));
    } catch (err) { setError(err.message); }
  }
  return (
    <form onSubmit={submit} className="card mx-auto mt-16 max-w-sm space-y-3">
      <h1 className="text-2xl font-bold">{isNew ? "Create account" : "Log in"}</h1>
      <input className="input" name="email" type="email" placeholder="Email" required />
      <input className="input" name="password" type="password" placeholder="Password (min 8)" minLength={8} required />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className="btn w-full">{isNew ? "Register" : "Log in"}</button>
      <button type="button" className="link" onClick={() => setNew(!isNew)}>{isNew ? "I already have an account" : "Create a new account"}</button>
    </form>
  );
}
