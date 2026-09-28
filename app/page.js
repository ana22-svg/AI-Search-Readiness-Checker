"use client";

import { useState } from "react";

const MOCK_RESULT = {
  overallScore: 78,
  dimensions: {
    answerability: {
      score: 85,
      justification: "The content defines GEO clearly in the opening section and addresses key requirements directly.",
      recommendations: [
        "Move the core definition of GEO to the very first sentence.",
        "Add a direct FAQ section answering 'What is AI search readiness?'."
      ]
    },
    entityClarity: {
      score: 70,
      justification: "Main entities like Google AI Overviews and Perplexity are named, but some ambiguous pronouns are used in body paragraphs.",
      recommendations: [
        "Replace 'these tools' with explicit platform names in paragraph 3.",
        "Include brand schema or explicit terminology anchors for proprietary features."
      ]
    },
    structure: {
      score: 80,
      justification: "Good header structure and bullet points, but paragraphs 2 and 4 are slightly dense walls of text.",
      recommendations: [
        "Break paragraph 2 into 2-3 shorter sentences.",
        "Use bolding for key takeaways inside lists."
      ]
    }
  }
};

export default function Home() {
  const [content, setContent] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [useMock, setUseMock] = useState(false);

  const charCount = content.length;

  const handleAudit = async (e) => {
    e.preventDefault();
    setError("");

    if (!content.trim()) {
      setError("Please enter content to audit.");
      return;
    }

    if (content.trim().length < 50) {
      setError("Content must be at least 50 characters long.");
      return;
    }

    if (content.length > 50000) {
      setError("Content exceeds maximum limit of 50,000 characters.");
      return;
    }

    setIsLoading(true);

    if (useMock) {
      setTimeout(() => {
        setResult(MOCK_RESULT);
        setIsLoading(false);
      }, 800);
      return;
    }

    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to complete audit.");
      }

      setResult(data);
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setResult(null);
    setError("");
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-indigo-500 selection:text-white">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="h-8 w-8 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-lg text-white shadow-lg shadow-indigo-500/30">
              AI
            </div>
            <span className="font-semibold text-lg tracking-tight text-white">
              GEO & AI Search Readiness Checker
            </span>
          </div>
          <div className="flex items-center space-x-2 text-xs text-slate-400">
            <label className="cursor-pointer flex items-center space-x-2 bg-slate-800/80 px-3 py-1.5 rounded-full border border-slate-700 hover:border-slate-600 transition">
              <input
                type="checkbox"
                checked={useMock}
                onChange={(e) => setUseMock(e.target.checked)}
                className="rounded border-slate-700 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Mock Mode</span>
            </label>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8">
        {!result ? (
          /* Input View */
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="text-center space-y-2">
              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Is your content ready for AI Search?
              </h1>
              <p className="text-slate-400 text-base max-w-xl mx-auto">
                Audit your webpage prose for Answerability, Entity Clarity, and Structural Extraction before publishing.
              </p>
            </div>

            <form onSubmit={handleAudit} className="space-y-4">
              <div className="relative rounded-xl border border-slate-800 bg-slate-900/90 shadow-2xl overflow-hidden focus-within:border-indigo-500 transition">
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Paste your article draft, landing page copy, or web content here..."
                  className="w-full h-64 p-4 bg-transparent text-slate-200 placeholder-slate-500 focus:outline-none resize-y text-sm sm:text-base leading-relaxed"
                  disabled={isLoading}
                />
                <div className="px-4 py-2 bg-slate-900 border-t border-slate-800/60 flex items-center justify-between text-xs text-slate-400">
                  <span>Minimum 50 characters required</span>
                  <span className={charCount > 50000 ? "text-red-400 font-medium" : ""}>
                    {charCount.toLocaleString()} / 50,000 chars
                  </span>
                </div>
              </div>

              {error && (
                <div className="p-4 rounded-lg bg-red-950/50 border border-red-800/60 text-red-300 text-sm flex items-start space-x-2">
                  <svg className="w-5 h-5 text-red-400 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading || charCount === 0}
                className="w-full py-3.5 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed font-medium text-white shadow-lg shadow-indigo-600/25 transition duration-150 flex items-center justify-center space-x-2"
              >
                {isLoading ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Auditing Content with Gemini...</span>
                  </>
                ) : (
                  <span>Analyze Content Readiness</span>
                )}
              </button>
            </form>
          </div>
        ) : (
          /* Results View */
          <div className="space-y-8 animate-fadeIn">
            {/* Top Bar / Reset */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-2xl font-bold text-white tracking-tight">Audit Report</h2>
                <p className="text-slate-400 text-sm">Evaluation results generated by Gemini AI</p>
              </div>
              <button
                onClick={resetForm}
                className="self-start sm:self-auto px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium border border-slate-700 transition flex items-center space-x-2"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                <span>Audit Another Piece</span>
              </button>
            </div>

            {/* Overall Score Banner */}
            <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/40 border border-slate-800 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="space-y-2 text-center sm:text-left">
                <span className="text-xs font-semibold tracking-wider text-indigo-400 uppercase">Overall AI Search Score</span>
                <h3 className="text-3xl font-extrabold text-white">
                  {result.overallScore >= 80
                    ? "Excellent AI Readiness"
                    : result.overallScore >= 60
                    ? "Moderate AI Readiness"
                    : "Needs Optimization"}
                </h3>
                <p className="text-slate-400 text-sm max-w-md">
                  Based on direct answerability, entity clarity, and scannable structural layout.
                </p>
              </div>
              <div className="relative flex items-center justify-center">
                <div className={`w-28 h-28 rounded-full border-4 flex flex-col items-center justify-center shadow-lg ${
                  result.overallScore >= 80
                    ? "border-emerald-500 bg-emerald-500/10 text-emerald-400 shadow-emerald-500/20"
                    : result.overallScore >= 60
                    ? "border-amber-500 bg-amber-500/10 text-amber-400 shadow-amber-500/20"
                    : "border-rose-500 bg-rose-500/10 text-rose-400 shadow-rose-500/20"
                }`}>
                  <span className="text-4xl font-extrabold">{result.overallScore}</span>
                  <span className="text-xs font-medium text-slate-400">/ 100</span>
                </div>
              </div>
            </div>

            {/* 3 Dimension Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Answerability */}
              <div className="p-6 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col justify-between space-y-4 shadow-md">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-white">1. Answerability</h4>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      result.dimensions.answerability.score >= 80
                        ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                        : result.dimensions.answerability.score >= 60
                        ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                        : "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                    }`}>
                      {result.dimensions.answerability.score}/100
                    </span>
                  </div>
                  <p className="text-slate-300 text-sm leading-relaxed">
                    {result.dimensions.answerability.justification}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <span className="text-xs font-semibold text-indigo-400 uppercase tracking-wider">Recommendations</span>
                  <ul className="space-y-2 text-xs text-slate-300">
                    {result.dimensions.answerability.recommendations.map((rec, idx) => (
                      <li key={idx} className="flex items-start space-x-2">
                        <span className="text-indigo-400 font-bold shrink-0">•</span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Entity Clarity */}
              <div className="p-6 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col justify-between space-y-4 shadow-md">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-white">2. Entity Clarity</h4>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      result.dimensions.entityClarity.score >= 80
                        ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                        : result.dimensions.entityClarity.score >= 60
                        ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                        : "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                    }`}>
                      {result.dimensions.entityClarity.score}/100
                    </span>
                  </div>
                  <p className="text-slate-300 text-sm leading-relaxed">
                    {result.dimensions.entityClarity.justification}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <span className="text-xs font-semibold text-indigo-400 uppercase tracking-wider">Recommendations</span>
                  <ul className="space-y-2 text-xs text-slate-300">
                    {result.dimensions.entityClarity.recommendations.map((rec, idx) => (
                      <li key={idx} className="flex items-start space-x-2">
                        <span className="text-indigo-400 font-bold shrink-0">•</span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Structure */}
              <div className="p-6 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col justify-between space-y-4 shadow-md">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-white">3. Structure</h4>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      result.dimensions.structure.score >= 80
                        ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                        : result.dimensions.structure.score >= 60
                        ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                        : "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                    }`}>
                      {result.dimensions.structure.score}/100
                    </span>
                  </div>
                  <p className="text-slate-300 text-sm leading-relaxed">
                    {result.dimensions.structure.justification}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <span className="text-xs font-semibold text-indigo-400 uppercase tracking-wider">Recommendations</span>
                  <ul className="space-y-2 text-xs text-slate-300">
                    {result.dimensions.structure.recommendations.map((rec, idx) => (
                      <li key={idx} className="flex items-start space-x-2">
                        <span className="text-indigo-400 font-bold shrink-0">•</span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-6 text-center text-xs text-slate-500">
        AI Search Readiness Checker &copy; {new Date().getFullYear()} — Built with Next.js, Tailwind CSS & Google Gemini API
      </footer>
    </div>
  );
}
