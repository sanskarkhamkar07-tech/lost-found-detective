import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Cpu, ImagePlus, Sparkles, UploadCloud } from "lucide-react";
import { CAMPUS_ZONES, CUSTODY_DESKS, ITEM_CATEGORIES } from "../constants/campus";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";
import MatchCard from "./MatchCard";

function localIsoInputDefault() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

export default function ReportItemForm({ reportType }) {
  const isLost = reportType === "lost";
  const { user } = useAuth();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("wallet");
  const [description, setDescription] = useState("");
  const [brand, setBrand] = useState("");
  const [color, setColor] = useState("");
  const [distinguishingFeatures, setDistinguishingFeatures] = useState("");
  const [campusZone, setCampusZone] = useState(CAMPUS_ZONES[0]);
  const [locationDetail, setLocationDetail] = useState("");
  const [custodyLocation, setCustodyLocation] = useState(CUSTODY_DESKS[1]);
  const [eventTimestamp, setEventTimestamp] = useState(localIsoInputDefault);
  const [reporterName, setReporterName] = useState(user?.fullName || "");
  const [reporterEmail, setReporterEmail] = useState(user?.email || "");
  const [aiTags, setAiTags] = useState([]);

  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [analyzingImage, setAnalyzingImage] = useState(false);
  const [geminiNotice, setGeminiNotice] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setGeminiNotice("");
  };

  const handleAnalyzeWithGemini = async () => {
    if (!imageFile) return;
    setAnalyzingImage(true);
    setGeminiNotice("");
    try {
      const analysis = await api.analyzeItemImage(imageFile, description);
      if (!analysis.available) {
        setGeminiNotice(analysis.detail);
        return;
      }
      if (analysis.suggested_title && !title) setTitle(analysis.suggested_title);
      if (analysis.suggested_category) setCategory(analysis.suggested_category);
      if (analysis.brand && !brand) setBrand(analysis.brand);
      if (analysis.color && !color) setColor(analysis.color);
      if (analysis.distinguishing_features && !distinguishingFeatures) {
        setDistinguishingFeatures(analysis.distinguishing_features);
      }
      if (analysis.tags?.length) setAiTags(analysis.tags);
      setGeminiNotice(analysis.detail);
    } catch (err) {
      setGeminiNotice(err.message);
    } finally {
      setAnalyzingImage(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("report_type", reportType);
      formData.append("category", category);
      formData.append("title", title);
      formData.append("description", description);
      formData.append("campus_zone", campusZone);
      formData.append("location_detail", locationDetail);
      formData.append("event_timestamp", new Date(eventTimestamp).toISOString());
      formData.append("reporter_name", reporterName);
      formData.append("reporter_email", reporterEmail);
      if (brand) formData.append("brand", brand);
      if (color) formData.append("color", color);
      if (distinguishingFeatures) {
        formData.append("distinguishing_features", distinguishingFeatures);
      }
      if (!isLost && custodyLocation) {
        formData.append("custody_location", custodyLocation);
      }
      formData.append("ai_tags", JSON.stringify(aiTags));
      if (imageFile) {
        formData.append("image", imageFile);
      }

      const created = await api.createItem(formData);
      setResult(created);
    } catch (err) {
      setError(err.message || "Failed to submit item report");
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="space-y-6">
        <div className="glass-panel rounded-2xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-1 h-7 w-7 shrink-0 text-emerald-400" />
              <div>
                <h2 className="text-xl font-bold text-white">
                  {isLost ? "Lost Item Report Published" : "Found Item Logged"}
                </h2>
                <p className="mt-1 text-sm text-slate-300">
                  Report <span className="font-semibold text-cyan-300">{result.item.title}</span> is
                  now indexed and scanned against active campus reports.
                </p>
                <div className="mt-2 flex flex-wrap gap-2 font-mono text-xs">
                  <span className="rounded-md bg-navy-950 px-2.5 py-1 text-cyan-300">
                    Matching Mode: {result.matching_mode}
                  </span>
                  <span className="rounded-md bg-navy-950 px-2.5 py-1 text-slate-300">
                    CLIP Vector: {result.clip_embedding_computed ? "Computed (512d)" : "Not computed"}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                onClick={() => {
                  setResult(null);
                  setTitle("");
                  setDescription("");
                  setImageFile(null);
                  setPreviewUrl("");
                }}
                className="rounded-xl border border-cyan-400/35 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/10"
              >
                Submit Another
              </button>
              <Link
                to="/dashboard"
                className="rounded-xl bg-gradient-to-r from-cyan-500 to-electric-500 px-4 py-2 text-xs font-bold text-navy-950"
              >
                Go to Dashboard
              </Link>
            </div>
          </div>
        </div>

        <div>
          <h3 className="mb-3 text-base font-bold text-white">
            Immediate Detective Scan Results ({result.matches_found.length})
          </h3>
          {result.matches_found.length > 0 ? (
            <div className="space-y-4">
              {result.matches_found.map((match) => (
                <MatchCard key={match.id} match={match} />
              ))}
            </div>
          ) : (
            <div className="glass-panel rounded-2xl p-6 text-sm text-slate-400">
              No opposite-type candidates met the 30% minimum similarity threshold yet. Your report
              remains active and will automatically match incoming reports.
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-8">
        <div className="glass-panel rounded-2xl p-6">
          <h2 className="text-base font-bold text-white">1. Belonging Details</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Clear descriptions, brand names, and distinguishing marks substantially improve matching accuracy.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-300">Item Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  isLost
                    ? "e.g. Black Fossil Leather Wallet"
                    : "e.g. Found Silver iPhone 15 in Clear Case"
                }
                className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
              >
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                {isLost ? "Approximate Time Lost" : "Time Found"}
              </label>
              <input
                required
                type="datetime-local"
                value={eventTimestamp}
                onChange={(e) => setEventTimestamp(e.target.value)}
                className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Brand (Optional)</label>
              <input
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Apple, Fossil, Casio, Nike..."
                className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Primary Color</label>
              <input
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Black, Navy, Silver..."
                className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Detailed Description
              </label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe size, sleeve/case, contents, stickers, or circumstances..."
                className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Distinguishing Marks / Clues
              </label>
              <input
                value={distinguishingFeatures}
                onChange={(e) => setDistinguishingFeatures(e.target.value)}
                placeholder="Scratches, engraving, keychain, sticker on back..."
                className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <h2 className="text-base font-bold text-white">2. Campus Location &amp; Contact</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Campus Zone</label>
              <select
                value={campusZone}
                onChange={(e) => setCampusZone(e.target.value)}
                className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
              >
                {CAMPUS_ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Exact Spot / Room / Floor
              </label>
              <input
                required
                value={locationDetail}
                onChange={(e) => setLocationDetail(e.target.value)}
                placeholder="e.g. 2nd Floor Quiet Desk near North Stairs"
                className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>

            {!isLost && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Where is the Found Item Held? (Custody Desk)
                </label>
                <select
                  value={custodyLocation}
                  onChange={(e) => setCustodyLocation(e.target.value)}
                  className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
                >
                  {CUSTODY_DESKS.map((desk) => (
                    <option key={desk} value={desk}>
                      {desk}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Reporter Name</label>
              <input
                required
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Campus Email</label>
              <input
                required
                type="email"
                value={reporterEmail}
                onChange={(e) => setReporterEmail(e.target.value)}
                placeholder="you@campus.edu"
                className="w-full rounded-xl border border-cyan-500/20 bg-navy-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Photo Upload & AI Assist */}
      <div className="space-y-6 lg:col-span-4">
        <div className="glass-panel rounded-2xl p-6">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <ImagePlus className="h-4 w-4 text-cyan-400" />
            <span>3. Visual Evidence (CLIP + Gemini)</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Upload a clear photo (JPG, PNG, WEBP up to 5 MB) for CLIP visual similarity indexing.
          </p>

          <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-cyan-500/30 bg-navy-950/70 p-5 text-center transition hover:border-cyan-400/60">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Preview"
                className="max-h-48 w-full rounded-xl object-contain"
              />
            ) : (
              <>
                <UploadCloud className="h-8 w-8 text-cyan-400" />
                <span className="mt-2 text-xs font-semibold text-slate-200">
                  Click to upload item photo
                </span>
                <span className="mt-0.5 text-[11px] text-slate-500">
                  Optional for lost reports, recommended for found items
                </span>
              </>
            )}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {imageFile && (
            <button
              type="button"
              onClick={handleAnalyzeWithGemini}
              disabled={analyzingImage}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 py-2.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {analyzingImage ? "Inspecting with Gemini..." : "Auto-Fill Details with Gemini"}
            </button>
          )}

          {geminiNotice && (
            <p className="mt-2.5 rounded-lg bg-navy-950/80 p-2.5 text-xs text-amber-200">
              {geminiNotice}
            </p>
          )}

          {aiTags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {aiTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] text-cyan-300"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <div className="mt-4 rounded-xl border border-cyan-500/15 bg-navy-950/60 p-3 text-[11px] text-slate-400">
            <div className="flex items-center gap-1.5 font-semibold text-cyan-300">
              <Cpu className="h-3.5 w-3.5" />
              <span>Real Pipeline Transparency</span>
            </div>
            <p className="mt-1">
              On submit, the backend computes CLIP vectors (if installed) and scores all opposite-type
              open reports across visual, lexical, campus zone, and timestamp signals.
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-2xl bg-gradient-to-r from-cyan-500 to-electric-500 py-3.5 text-sm font-bold text-navy-950 shadow-glow transition hover:brightness-110 disabled:opacity-50"
        >
          {submitting
            ? "Scanning & Submitting..."
            : isLost
            ? "Submit Lost Item & Run Detective Scan"
            : "Submit Found Item & Scan Lost Reports"}
        </button>
      </div>
    </form>
  );
}

