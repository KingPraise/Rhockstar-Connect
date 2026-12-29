"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, Lock, ArrowRight, Loader2, Eye, EyeOff } from "lucide-react";
import { loginUser, signInWithGoogle } from "@/lib/auth";
import Image from "next/image";
import ResetPasswordModal from "@/components/auth/ResetPasswordModal";
import { useAuthStore } from "@/store/useAuthStore";

export default function LoginPage() {
  const router = useRouter();
  const { profile } = useAuthStore();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const isFormValid =
    email.trim().length > 0 &&
    password.trim().length > 0;

  useEffect(() => {
    if (profile) {
      router.replace("/feed");
      return;
    }

    const savedEmail = localStorage.getItem("rhockstar_remembered_email");

    if (savedEmail) {
      setEmail(savedEmail);
      setRememberMe(true);
    }
  }, [profile, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isFormValid || loading) return;

    setError("");
    setLoading(true);

    if (rememberMe) {
      localStorage.setItem("rhockstar_remembered_email", email);
    } else {
      localStorage.removeItem("rhockstar_remembered_email");
    }

    const { user, error } = await loginUser(
      email,
      password,
      rememberMe
    );

    if (error) {
      setError(error);
      setLoading(false);
    } else if (user) {
      window.location.replace("/feed");
    }
  };

  const handleGoogleLogin = async () => {
    if (loading) return;
    setError("");
    setLoading(true);
    const { user, error: gErr } = await signInWithGoogle();
    if (gErr) {
      setError(gErr);
      setLoading(false);
    } else if (user) {
      window.location.replace("/feed");
    } else {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#020617] text-white flex">
      {/* LEFT SIDE: Form */}
      <div className="w-full lg:w-1/2 flex flex-col relative z-10 p-6 sm:p-12">
        {/* NAV */}
        <nav className="flex justify-between items-center w-full max-w-lg mx-auto mb-auto animate-fade-in">
          <Link href="/" className="flex items-center group">
            <Image
              src="/logo-light.png"
              alt="Rhockstar Connect"
              width={140}
              height={32}
              className="group-hover:opacity-80 transition-opacity"
            />
          </Link>

          <Link
            href="/register"
            className="text-sm font-medium text-slate-300 hover:text-white transition-colors relative group"
          >
            Create Account
            <span className="absolute -bottom-1 left-0 w-0 h-[2px] bg-brand group-hover:w-full transition-all duration-300"></span>
          </Link>
        </nav>

        {/* AUTH WRAPPER */}
        <div
          className="w-full max-w-md mx-auto my-auto py-12 animate-slide-up"
          style={{
            animationDelay: "0.1s",
            animationFillMode: "both",
          }}
        >
          <div className="text-left mb-10">
            <h2 className="text-4xl font-extrabold mb-3 text-white tracking-tight">
              Welcome Back
            </h2>

            <p className="text-slate-400 font-medium">
              Login to continue to Rhockstar Connect
            </p>
          </div>

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-start gap-3 backdrop-blur-md">
              <span className="mt-0.5">⚠️</span>
              <p>{error}</p>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2 relative group">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10 pt-7">
                <Mail className="w-5 h-5 text-slate-400 group-focus-within:text-brand transition-colors" />
              </div>

              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">
                Email Address
              </label>

              <input
                type="email"
                className="w-full bg-slate-800/40 border border-white/5 rounded-xl pl-12 pr-4 py-4 text-white placeholder:text-slate-500 focus:outline-none focus:border-brand/50 focus:ring-1 focus:ring-brand/50 transition-all shadow-inner"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                required
              />
            </div>

            <div className="space-y-2 relative group">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10 pt-7">
                <Lock className="w-5 h-5 text-slate-400 group-focus-within:text-brand transition-colors" />
              </div>

              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">
                Password
              </label>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  className="w-full bg-slate-800/40 border border-white/5 rounded-xl pl-12 pr-12 py-4 text-white placeholder:text-slate-500 focus:outline-none focus:border-brand/50 focus:ring-1 focus:ring-brand/50 transition-all shadow-inner"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={loading}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center z-10 text-slate-400 hover:text-brand transition-colors disabled:opacity-50"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-3 text-sm text-slate-400 cursor-pointer hover:text-white transition-colors group">
                <div className="relative flex items-center">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    disabled={loading}
                    className="peer appearance-none w-5 h-5 border border-slate-600 rounded bg-slate-800/50 checked:bg-brand checked:border-brand transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                  />

                  <svg
                    className="absolute w-3 h-3 text-white left-1 pointer-events-none opacity-0 peer-checked:opacity-100"
                    viewBox="0 0 14 10"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M1 5L4.5 8.5L13 1"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <span className="font-medium group-hover:text-white transition-colors">
                  Remember me
                </span>
              </label>

              <button
                type="button"
                onClick={() => setResetModalOpen(true)}
                disabled={loading}
                className="text-sm text-slate-400 hover:text-brand font-medium transition-colors disabled:opacity-50"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading || !isFormValid}
              className="w-full relative group overflow-hidden rounded-xl bg-gradient-to-r from-brand to-brand-purple p-[1px] disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:shadow-[0_0_20px_rgba(56,189,248,0.4)] mt-4"
            >
              <div className="absolute inset-0 bg-white/20 group-hover:bg-transparent transition-colors z-0" />

              <div className="relative z-10 flex items-center justify-center gap-2 bg-slate-900 px-6 py-4 rounded-xl group-hover:bg-opacity-0 transition-all duration-300">
                {loading ? (
                  <Loader2 className="w-6 h-6 animate-spin text-white" />
                ) : (
                  <>
                    <span className="font-bold text-white text-lg tracking-wide">
                      Access Account
                    </span>

                    <ArrowRight className="w-5 h-5 text-white group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </div>
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/10" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">or</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-5 py-3.5 text-sm font-bold text-white transition-all disabled:opacity-50"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
            </svg>
            Continue with Google
          </button>

          <div className="mt-8 text-center text-sm font-medium text-slate-400">
            Don&apos;t have an account?{" "}
            <Link
              href="/register"
              className="text-white hover:text-brand transition-colors ml-1 border-b border-brand/30 hover:border-brand pb-0.5"
            >
              Create one now
            </Link>
          </div>

          <div className="mt-8 text-center text-xs text-slate-500">
            By continuing, you agree to our{" "}
            <Link
              href="/terms"
              className="hover:text-brand transition-colors underline decoration-white/20"
            >
              Terms of Service
            </Link>
          </div>
        </div>
      </div>

      {/* RIGHT SIDE: Image */}
      <div className="hidden lg:block lg:w-1/2 relative">
        <div className="absolute inset-0 bg-brand/20 mix-blend-overlay z-10" />
        <div className="absolute inset-0 bg-gradient-to-l from-transparent to-[#020617] z-20" />

        <Image
          src="/images/landing_networking.jpg"
          alt="Professional networking"
          fill
          className="object-cover"
        />

        <div className="absolute bottom-12 right-12 z-30 max-w-md text-right">
          <h2 className="text-4xl font-bold text-white mb-4">
            Your next big opportunity is waiting.
          </h2>

          <p className="text-lg text-white/80 font-medium">
            Join thousands of professionals already connecting on Rhockstar
            Connect.
          </p>
        </div>
      </div>

      <ResetPasswordModal
        isOpen={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
      />
    </div>
  );
}