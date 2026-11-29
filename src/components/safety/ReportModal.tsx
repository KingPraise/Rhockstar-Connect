"use client";

import { useState } from "react";
import { Flag, ShieldAlert, X, Loader2 } from "lucide-react";
import {
  submitSafetyReport,
  blockUser,
  ReportReason,
} from "@/lib/services/safety";
import toast from "react-hot-toast";

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetId: string;
  targetType: "post" | "user" | "message" | "dating_profile";
  targetUserId?: string;
  targetName?: string;
  reporterId: string;
  onBlocked?: () => void;
}

const REPORT_REASONS: Array<{ value: ReportReason; label: string }> = [
  { value: "harassment", label: "Harassment, hate speech, or bullying" },
  { value: "spam_scam", label: "Spam, financial scam, or fraud" },
  { value: "inappropriate_content", label: "Inappropriate or explicit content" },
  { value: "copyright_ip", label: "Copyright or intellectual property infringement" },
  { value: "underage_or_fake", label: "Fake profile, impersonation, or underage user" },
  { value: "other", label: "Other safety concern" },
];

export default function ReportModal({
  isOpen,
  onClose,
  targetId,
  targetType,
  targetUserId,
  targetName,
  reporterId,
  onBlocked,
}: ReportModalProps) {
  const [reason, setReason] = useState<ReportReason>("harassment");
  const [details, setDetails] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(Boolean(targetUserId));
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reporterId) return;

    setIsSubmitting(true);
    const res = await submitSafetyReport({
      targetId,
      targetType,
      reporterId,
      reason,
      details,
    });

    if (!res.success) {
      toast.error(res.error || "Could not submit report.");
      setIsSubmitting(false);
      return;
    }

    if (alsoBlock && targetUserId && targetUserId !== reporterId) {
      await blockUser(reporterId, targetUserId);
      onBlocked?.();
    }

    setIsSubmitting(false);
    toast.success(
      alsoBlock && targetUserId
        ? "Report submitted and user blocked."
        : "Report submitted for moderation review."
    );
    setDetails("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onClick={() => !isSubmitting && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-slate-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-rose-500/15 text-rose-400">
              <Flag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                Report {targetName ? targetName : "Content"}
              </h3>
              <p className="text-[11px] text-slate-400">
                Reports are reviewed by our moderation team.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => !isSubmitting && onClose()}
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
              Reason for report
            </label>
            <div className="space-y-1.5">
              {REPORT_REASONS.map((opt) => (
                <label
                  key={opt.value}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                    reason === opt.value
                      ? "bg-rose-500/15 border-rose-500/40 text-white"
                      : "bg-slate-800/40 border-white/5 text-slate-300 hover:bg-slate-800/70"
                  }`}
                >
                  <input
                    type="radio"
                    name="report-reason"
                    value={opt.value}
                    checked={reason === opt.value}
                    onChange={() => setReason(opt.value)}
                    className="accent-rose-500"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              Additional details (optional)
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Share any context that helps our safety team..."
              className="w-full px-3 py-2 bg-slate-800/60 border border-white/10 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-500/50 resize-none"
            />
          </div>

          {targetUserId && targetUserId !== reporterId && (
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-800/40 border border-white/10 cursor-pointer">
              <input
                type="checkbox"
                checked={alsoBlock}
                onChange={(e) => setAlsoBlock(e.target.checked)}
                className="mt-0.5 accent-rose-500"
              />
              <div className="text-xs">
                <span className="font-bold text-white flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                  Also block this user
                </span>
                <span className="text-slate-400 block mt-0.5">
                  Hide their posts, dating profile, and messages from your view.
                </span>
              </div>
            </label>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-white/10 bg-slate-950/60">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white flex items-center gap-1.5 disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            Submit Report
          </button>
        </div>
      </form>
    </div>
  );
}
