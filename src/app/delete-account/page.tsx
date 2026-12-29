import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Trash2, ShieldCheck, Mail, Clock, CheckCircle2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Delete Your Account | Rhockstar Connect",
  description:
    "Learn how to permanently delete your Rhockstar Connect account and associated personal data from the mobile app, web dashboard, or via email request.",
};

export default function DeleteAccountPage() {
  return (
    <main className="min-h-screen bg-[#020617] text-slate-100">
      <div className="mx-auto max-w-3xl px-5 py-10 sm:py-16">
        <div className="mb-8 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-slate-900/70 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Home</span>
          </Link>

          <div className="flex items-center gap-2">
            <Image
              src="/icon-192x192.png"
              alt="Rhockstar Connect"
              width={28}
              height={28}
              className="rounded-lg"
            />
            <span className="text-sm font-bold text-white">
              Rhockstar <span className="text-purple-400">Connect</span>
            </span>
          </div>
        </div>

        <section className="rounded-3xl border border-white/10 bg-slate-900/75 p-6 sm:p-10 shadow-2xl space-y-8">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400 border border-rose-500/30">
              <Trash2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Account &amp; Data Deletion
              </h1>
              <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                Rhockstar Connect gives you full control over your personal data. You can permanently delete your account immediately from inside the Android/iOS app or web dashboard, or request manual deletion by email.
              </p>
            </div>
          </div>

          {/* Method 1: Self-Service In-App Deletion */}
          <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-5 space-y-3">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
              Option 1: Delete Instantly Inside the App or Website
            </h2>
            <ol className="list-decimal list-inside space-y-2 text-sm text-slate-300 leading-relaxed">
              <li>Sign in to your Rhockstar Connect account.</li>
              <li>
                Open the <strong className="text-white">Profile</strong> tab and tap{" "}
                <strong className="text-white">Settings &amp; Safety</strong>.
              </li>
              <li>
                Scroll to the <strong className="text-rose-400">Danger Zone</strong> section.
              </li>
              <li>
                Type <code className="rounded bg-slate-800 px-1.5 py-0.5 text-xs font-bold text-rose-300">DELETE</code>{" "}
                (mobile app) or{" "}
                <code className="rounded bg-slate-800 px-1.5 py-0.5 text-xs font-bold text-rose-300">DELETE MY ACCOUNT</code>{" "}
                (web) and confirm <strong className="text-white">Permanently Delete Account</strong>.
              </li>
            </ol>
            <div className="pt-2">
              <Link
                href="/settings"
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2.5 text-xs font-bold text-white transition-colors"
              >
                <Trash2 className="h-4 w-4" />
                <span>Go to Account Settings</span>
              </Link>
            </div>
          </div>

          {/* Method 2: Email Deletion Request */}
          <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-5 space-y-3">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Mail className="h-5 w-5 text-sky-400" />
              Option 2: Request Deletion Without Accessing the App
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              If you no longer have access to your device or installed app, email our support team from the email address registered to your account with the subject line{" "}
              <strong className="text-white">&ldquo;Account Deletion Request&rdquo;</strong> and include your username:
            </p>
            <a
              href="mailto:support@rhockstarconnect.com?subject=Account%20Deletion%20Request"
              className="inline-flex items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs font-bold text-sky-300 hover:bg-sky-500/20 transition-colors"
            >
              <Mail className="h-4 w-4" />
              <span>support@rhockstarconnect.com</span>
            </a>
          </div>

          {/* Data Deleted vs Retained */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-emerald-500/20 bg-emerald-950/20 p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                Data Permanently Deleted
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                <li>• Login credentials &amp; Firebase Auth record</li>
                <li>• Profile details, bio, DOB, location &amp; avatar</li>
                <li>• Dating profile, photos, prompts &amp; matches</li>
                <li>• Push notification tokens (FCM/APNs)</li>
                <li>• Active sessions &amp; cached app data</li>
              </ul>
            </div>

            <div className="rounded-2xl border border-amber-500/20 bg-amber-950/20 p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Retention &amp; Legal Exceptions
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                <li>• In-app deletion executes immediately; email requests are processed within <strong className="text-white">7 business days</strong>.</li>
                <li>• Minimal audit/security records (e.g. fraud/abuse reports, billing receipts required by law) may be retained up to 90 days in anonymized form.</li>
                <li>• Backups expire automatically on rolling cycles.</li>
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-white/10 pt-5 text-xs text-slate-400">
            <Link href="/privacy" className="hover:text-white underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-white underline">
              Terms of Service
            </Link>
            <span className="ml-auto">Rhockstar Connect • Data Safety</span>
          </div>
        </section>
      </div>
    </main>
  );
}
