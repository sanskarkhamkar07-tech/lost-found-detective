import { useState } from "react";
import { ShieldCheck, X } from "lucide-react";

export default function ClaimModal({ item, match, user, onClose, onSubmit, submitting }) {
  const [claimantName, setClaimantName] = useState(user?.fullName || "");
  const [claimantEmail, setClaimantEmail] = useState(user?.email || "");
  const [ownershipProof, setOwnershipProof] = useState("");
  const [answers, setAnswers] = useState(
    (match?.verification_questions || []).map(() => "")
  );

  if (!item) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({
      item_id: item.id,
      match_id: match?.id || null,
      claimant_name: claimantName,
      claimant_email: claimantEmail,
      ownership_proof: ownershipProof,
      verification_answers: answers.filter((a) => a.trim().length > 0),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/80 p-4 backdrop-blur-sm">
      <div className="glass-panel w-full max-w-lg rounded-2xl p-6 shadow-glow-blue">
        <div className="flex items-start justify-between gap-4 border-b border-cyan-500/15 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
              <ShieldCheck className="h-4 w-4" />
              Ownership Claim Verification
            </div>
            <h3 className="mt-1 text-lg font-bold text-white">{item.title}</h3>
            <p className="text-xs text-slate-400">
              Custody: {item.custody_location || "Reported by campus finder"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-navy-800 hover:text-white"
            aria-label="Close claim dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Full Name</label>
              <input
                required
                value={claimantName}
                onChange={(e) => setClaimantName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Campus Email</label>
              <input
                required
                type="email"
                value={claimantEmail}
                onChange={(e) => setClaimantEmail(e.target.value)}
                placeholder="you@campus.edu"
                className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Specific Proof of Ownership
            </label>
            <textarea
              required
              rows={3}
              value={ownershipProof}
              onChange={(e) => setOwnershipProof(e.target.value)}
              placeholder="Describe unique contents, wallpaper, serial digits, stickers, or marks only the owner knows..."
              className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
            />
          </div>

          {match?.verification_questions?.length > 0 && (
            <div className="space-y-3 rounded-xl border border-electric-400/25 bg-navy-950/60 p-3.5">
              <p className="text-xs font-semibold text-cyan-300">
                Gemini Verification Questions
              </p>
              {match.verification_questions.map((question, idx) => (
                <div key={idx}>
                  <label className="mb-1 block text-xs text-slate-300">{question}</label>
                  <input
                    required
                    value={answers[idx] || ""}
                    onChange={(e) => {
                      const next = [...answers];
                      next[idx] = e.target.value;
                      setAnswers(next);
                    }}
                    placeholder="Your answer..."
                    className="w-full rounded-lg border border-slate-700 bg-navy-900 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-gradient-to-r from-cyan-500 to-electric-500 px-5 py-2 text-xs font-semibold text-navy-950 shadow-glow disabled:opacity-50"
            >
              {submitting ? "Submitting Claim..." : "Submit Verification Claim"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

