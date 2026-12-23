"use client";

import { useState } from "react";
import { LOGIN_HASHES, SALT, STORAGE_KEY } from "@/lib/preview";

async function sha256(text: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Login screen shown on preview builds while the page is locked (see .preview-gate in globals.css).
export function PreviewGate() {
  const [error, setError] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const user = String(form.get("user") ?? "").trim().toLowerCase();
    const hash = await sha256(`${SALT}${user}:${form.get("password") ?? ""}`);
    if (!LOGIN_HASHES.includes(hash)) {
      setError(true);
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, hash);
    } catch {
      // Storage blocked: the page still unlocks, but other pages will ask again.
    }
    document.documentElement.removeAttribute("data-gate");
  }

  return (
    <div className="preview-gate">
      <form onSubmit={submit}>
        <h1>chilimigras</h1>
        <p>This is a preview of work in progress. Please sign in.</p>
        <label>
          Username
          <input name="user" autoComplete="username" autoCapitalize="none" required />
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && <p className="preview-gate-error">That username and password don&rsquo;t match.</p>}
        <button className="button" type="submit">
          Sign in
        </button>
      </form>
    </div>
  );
}
