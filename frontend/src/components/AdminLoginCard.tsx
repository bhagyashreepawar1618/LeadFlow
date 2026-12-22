"use client";

import React, { useState } from "react";
import { Lock } from "lucide-react";
import { authApi, extractErrorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";

export function AdminLoginCard() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await authApi.login({ email: email.trim(), password });
      const data = res.data;
      console.log("Login successful:", data);
      login(data.token, {
        id: data.id,
        fullname: data.fullname,
        username: data.username,
        email: data.email,
      });
    } catch (err) {
      console.error("Login failed:", err);
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto mt-10 bg-white border border-[#e4e8e2] rounded-2xl p-6 sm:p-8 shadow-[0_2px_8px_rgba(27,67,50,0.04)]">
      <div className="w-11 h-11 rounded-xl bg-[#eae4f7] text-[#5c498b] flex items-center justify-center mb-4">
        <Lock className="w-5 h-5" />
      </div>
      <h1 className="text-xl font-semibold text-[#17261e]">
        Protected Testing Panel
      </h1>
      <p className="mt-1.5 text-sm text-[#647069] leading-relaxed">
        Sign in with the admin account to run bulk lead tests, trigger payment
        webhooks, toggle provider status, or retry failed emails.
      </p>

      {error && (
        <div className="mt-4 rounded-xl bg-[#fae4e4] border border-[#ebc2c2] px-3.5 py-2.5 text-sm text-[#8f2d2d]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="admin-email"
            className="block text-xs font-medium text-[#404d46] mb-1.5"
          >
            Admin Email
          </label>
          <input
            id="admin-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@prowider.local"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#dce1da] bg-[#fafbf9] text-sm focus:outline-none focus:ring-2 focus:ring-[#74a58e] focus:border-transparent"
          />
        </div>

        <div>
          <label
            htmlFor="admin-password"
            className="block text-xs font-medium text-[#404d46] mb-1.5"
          >
            Password
          </label>
          <input
            id="admin-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter admin password"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#dce1da] bg-[#fafbf9] text-sm focus:outline-none focus:ring-2 focus:ring-[#74a58e] focus:border-transparent"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 rounded-xl bg-[#1b4332] hover:bg-[#234e3d] text-white text-sm font-medium transition disabled:opacity-60 cursor-pointer"
        >
          {submitting ? "Signing in..." : "Sign in to Test Tools"}
        </button>
      </form>
    </div>
  );
}
