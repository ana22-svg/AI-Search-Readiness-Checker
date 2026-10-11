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
  const [activeTab, setActiveTab] = useState("text"); // 'text' or 'url'
  const [content, setContent] = useState("");
  const [url, setUrl] = useState("");
  const [urlValidationError, setUrlValidationError] = useState("");
  const [extractedMeta, setExtractedMeta] = useState(null);
  const [showExtractedPreview, setShowExtractedPreview] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [useMock, setUseMock] = useState(false);

  const charCount = content.length;

  // Real-time client-side URL validator
  const validateUrl = (input) => {
    if (!input.trim()) {
      return "Please enter a website URL.";
    }
    try {
      const parsed = new URL(input.trim());
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return "URL must begin with http:// or https://";
      }
      if (!parsed.hostname.includes(".")) {
        return "Please enter a valid domain name (e.g., example.com).";
      }
      if (parsed.hostname === "localhost" || parsed.hostname.endsWith(".local")) {
        return "Localhost and local network domains are blocked.";
      }
      return "";
    } catch {
      return "Please enter a valid, complete URL (e.g., https://example.com/blog/article).";
    }
  };

  const handleUrlChange = (e) => {
    const val = e.target.value;
    setUrl(val);
    if (val.trim()) {
      setUrlValidationError(validateUrl(val));
    } else {
      setUrlValidationError("");
    }
  };

  // Direct URL fetch handler
  const fetchUrlContent = async (targetUrl) => {
    const validationErr = validateUrl(targetUrl);
    if (validationErr) {
      throw new Error(validationErr);
    }

    setLoadingMessage("Fetching webpage & extracting clean article prose...");
    const res = await fetch("/api/fetch-content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: targetUrl.trim() }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to extract content from URL.");
    }

    return data;
  };

  const handleFetchOnly = async () => {
    setError("");
    setIsLoading(true);
    try {
      const data = await fetchUrlContent(url);
      setContent(data.textContent);
      setExtractedMeta(data);
      setShowExtractedPreview(true);
    } catch (err) {
      setError(err.message || "Failed to fetch URL content.");
    } finally {
      setIsLoading(false);
      setLoadingMessage("");
    }
  };

  const executeAudit = async (textToAudit) => {
    if (useMock) {
      setLoadingMessage("Auditing content (Mock Mode)...");
      await new Promise((r) => setTimeout(r, 700));
      setResult(MOCK_RESULT);
      return;
    }

    setLoadingMessage("Auditing content with AI Search Readiness models...");
    const res = await fetch("/api/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: textToAudit }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to complete audit.");
    }
    setResult(data);
  };

  const handleAudit = async (e) => {
    e.preventDefault();
    setError("");

    if (activeTab === "url") {
      const validationErr = validateUrl(url);
      if (validationErr) {
        setError(validationErr);
        return;
      }

      setIsLoading(true);
      try {
        const fetchedData = await fetchUrlContent(url);
        setContent(fetchedData.textContent);
        setExtractedMeta(fetchedData);
        await executeAudit(fetchedData.textContent);
      } catch (err) {
        setError(err.message || "Something went wrong.");
      } finally {
        setIsLoading(false);
        setLoadingMessage("");
      }
      return;
    }

    // Text paste mode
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
    try {
      await executeAudit(content);
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
      setLoadingMessage("");
    }
  };

  const resetForm = () => {
    setResult(null);
    setError("");
    setExtractedMeta(null);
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

            {/* Input Mode Tabs */}
            <div className="flex p-1 bg-slate-900 border border-slate-800 rounded-xl max-w-md mx-auto">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("text");
                  setError("");
                }}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition flex items-center justify-center space-x-2 ${
                  activeTab === "text"
                    ? "bg-indigo-600 text-white shadow"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span>Paste Text</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("url");
                  setError("");
                }}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition flex items-center justify-center space-x-2 ${
                  activeTab === "url"
                    ? "bg-indigo-600 text-white shadow"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
                <span>Audit URL</span>
              </button>
            </div>

            <form onSubmit={handleAudit} className="space-y-4">
              {activeTab === "url" ? (
                /* URL Input Tab */
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                      Article / Webpage URL
                    </label>
                    <div className="relative rounded-xl border border-slate-800 bg-slate-900/90 shadow-xl overflow-hidden focus-within:border-indigo-500 transition">
                      <div className="flex items-center px-4">
                        <svg className="w-5 h-5 text-slate-500 shrink-0 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                        </svg>
                        <input
                          type="url"
                          value={url}
                          onChange={handleUrlChange}
                          placeholder="https://example.com/blog/what-is-generative-engine-optimization"
                          className="w-full py-4 bg-transparent text-slate-200 placeholder-slate-500 focus:outline-none text-sm sm:text-base"
                          disabled={isLoading}
                        />
                      </div>
                    </div>
                    {urlValidationError && (
                      <p className="text-xs text-amber-400 pl-1">{urlValidationError}</p>
                    )}
                    <p className="text-xs text-slate-500 pl-1">
                      Server fetches the URL, strips headers/navigation/ads with Readability, and extracts clean prose.
                    </p>
                  </div>

                  {/* Extracted Metadata Card */}
                  {extractedMeta && (
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                            Extracted Successfully
                          </span>
                          <h3 className="text-sm font-semibold text-white mt-1 line-clamp-1">
                            {extractedMeta.title}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowExtractedPreview(!showExtractedPreview)}
                          className="text-xs text-indigo-400 hover:text-indigo-300 font-medium underline"
                        >
                          {showExtractedPreview ? "Hide Extracted Text" : "View Extracted Text"}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-slate-400 pt-2 border-t border-slate-800">
                        <div>
                          <span className="text-slate-500 block">Characters:</span>
                          <span className="font-semibold text-slate-200">
                            {extractedMeta.charCount.toLocaleString()}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Headings (H1-H3):</span>
                          <span className="font-semibold text-slate-200">
                            {extractedMeta.headingsCount} detected
                          </span>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                          <span className="text-slate-500 block">Source:</span>
                          <span className="font-semibold text-slate-200 truncate block">
                            {extractedMeta.siteName || new URL(url).hostname}
                          </span>
                        </div>
                      </div>

                      {showExtractedPreview && (
                        <div className="mt-3 pt-3 border-t border-slate-800">
                          <div className="max-h-48 overflow-y-auto text-xs text-slate-300 font-mono bg-slate-950 p-3 rounded-lg border border-slate-800/80 whitespace-pre-wrap leading-relaxed">
                            {content}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {!extractedMeta && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleFetchOnly}
                        disabled={isLoading || !url.trim() || !!urlValidationError}
                        className="text-xs font-medium text-slate-400 hover:text-indigo-400 transition flex items-center space-x-1 disabled:opacity-50 disabled:pointer-events-none"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                        <span>Preview extracted content only</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                /* Paste Text Input Tab */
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
              )}

              {error && (
                <div className="p-4 rounded-lg bg-red-950/50 border border-red-800/60 text-red-300 text-sm flex items-start space-x-2">
                  <svg className="w-5 h-5 text-red-400 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="leading-relaxed">{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={
                  isLoading ||
                  (activeTab === "text" && charCount === 0) ||
                  (activeTab === "url" && (!url.trim() || !!urlValidationError))
                }
                className="w-full py-3.5 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed font-medium text-white shadow-lg shadow-indigo-600/25 transition duration-150 flex items-center justify-center space-x-2"
              >
                {isLoading ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>{loadingMessage || "Processing..."}</span>
                  </>
                ) : (
                  <span>
                    {activeTab === "url" ? "Fetch & Analyze URL" : "Analyze Content Readiness"}
                  </span>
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
                <p className="text-slate-400 text-sm">
                  {extractedMeta?.title
                    ? `Source: ${extractedMeta.title}`
                    : "Evaluation results generated by AI Search Auditor"}
                </p>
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
        AI Search Readiness Checker &copy; {new Date().getFullYear()} - Built with Next.js, Tailwind CSS & Groq API
      </footer>
    </div>
  );
}
