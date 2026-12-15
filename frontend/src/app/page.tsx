"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowUp, BookOpen, Check, Clock3, Copy, FileText, FlaskConical,
  History, LoaderCircle, Plus, Search, Sparkles, WandSparkles,
} from "lucide-react";

type Job = {
  id: number;
  topic: string;
  status: "queued" | "running" | "completed" | "failed";
  step: string;
  message: string;
  search_results: string;
  scraped_content: string;
  report: string;
  feedback: string;
  error: string;
  created_at: string;
};

type Tab = "report" | "review" | "sources";
const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";
const stages = ["search", "reading", "writing", "reviewing", "completed"];
const suggestions = [
  { icon: Sparkles, label: "AI & technology", prompt: "What are the most important AI developments this year, and what do they mean for everyday work?" },
  { icon: BookOpen, label: "Science & discovery", prompt: "What recent discoveries are changing how we understand the human brain?" },
  { icon: Search, label: "Business & culture", prompt: "How are independent bookstores adapting to online retail and changing reading habits?" },
];

function timeAgo(value: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes === 1) return "1 min ago";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
}

export default function Home() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [newResearch, setNewResearch] = useState(false);
  const [topic, setTopic] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [apiOnline, setApiOnline] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("report");
  const [copied, setCopied] = useState(false);

  const current = newResearch ? undefined : jobs.find((job) => job.id === selected) || jobs[0];
  const readyCount = useMemo(() => jobs.filter((job) => job.status === "completed").length, [jobs]);
  const activeIndex = current ? Math.max(stages.indexOf(current.step), 0) : -1;
  const isBusy = current?.status === "queued" || current?.status === "running";

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`${API}/research/`, { cache: "no-store" });
      if (!response.ok) {
        setApiOnline(false);
        return;
      }
      const data = await response.json();
      setApiOnline(true);
      setJobs(data.results);
      setSelected((id) => id ?? data.results[0]?.id ?? null);
    } catch {
      setApiOnline(false);
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => { void refresh(); }, 0);
    const timer = window.setInterval(() => { void refresh(); }, 2_500);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [refresh]);

  function startNewResearch() {
    setNewResearch(true);
    setSelected(null);
    setTopic("");
    setError("");
    setTab("report");
  }

  async function startResearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!topic.trim() || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch(`${API}/research/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topic.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not start research.");
      setTopic("");
      setSelected(data.id);
      setNewResearch(false);
      setTab("report");
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not reach the research API.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleComposerKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  async function copyReport() {
    if (!current?.report) return;
    await navigator.clipboard.writeText(current.report);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1_600);
  }

  function chooseSuggestion(prompt: string) {
    setTopic(prompt);
    setError("");
    setNewResearch(true);
    setSelected(null);
  }

  return (
    <main className="app-shell">
      <aside className="rail">
        <a className="brand" href="#home" aria-label="Fieldnotes home">
          <span className="brand-mark"><FlaskConical size={18} strokeWidth={1.8} /></span>
          <span className="brand-name">fieldnotes<span>.</span></span>
        </a>

        <button className="new-chat" onClick={startNewResearch}>
          <Plus size={16} /> <span>New research</span>
        </button>

        <div className="rail-section-label"><span>YOUR WORKSPACE</span></div>
        <button className="rail-link rail-link-active" onClick={startNewResearch}>
          <BookOpen size={16} /><span>Research chat</span>
        </button>
        <div className="rail-section-label history-label"><span>RECENT THREADS</span><span className="history-total">{jobs.length}</span></div>
        <div className="thread-list">
          {jobs.map((job) => (
            <button
              key={job.id}
              className={`thread-link ${current?.id === job.id ? "thread-active" : ""}`}
              onClick={() => { setSelected(job.id); setNewResearch(false); setError(""); setTab("report"); }}
            >
              <span className={`thread-dot ${job.status}`} />
              <span className="thread-text"><b>{job.topic}</b><small>{job.status === "completed" ? timeAgo(job.created_at) : job.status === "failed" ? "Needs attention" : job.message}</small></span>
            </button>
          ))}
          {jobs.length === 0 && <p className="rail-empty">Your conversations will show up here.</p>}
        </div>

        <div className="rail-bottom-card">
          <div className="rail-bottom-icon"><WandSparkles size={15} /></div>
          <div><b>Research, with receipts</b><span>Sources and review in every brief.</span></div>
        </div>
        <div className="profile-row"><div className="profile-avatar">F</div><div className="profile-copy"><b>Fieldnotes</b><small>Personal workspace</small></div><span className="profile-presence" /></div>
      </aside>

      <section className="workspace" id="home">
        <header className="topbar">
          <div className="topbar-title"><span>Workspace</span><i>/</i><b>Research chat</b></div>
          <div className="topbar-actions">
            <span className={`connection ${apiOnline ? "connected" : ""}`}><i />{apiOnline ? "Connected" : "Offline"}</span>
            <button className="icon-button" aria-label="Research history" onClick={() => setNewResearch(false)}><History size={16} /></button>
            <div className="top-avatar">F</div>
          </div>
        </header>

        <div className={`chat-layout ${current ? "has-thread" : "welcome-layout"}`}>
          <div className="conversation-scroll">
            {current ? (
              <div className="conversation">
                <div className="thread-date"><span />{timeAgo(current.created_at)}<span /></div>
                <div className="user-turn">
                  <div className="turn-avatar user-avatar">F</div>
                  <div className="user-bubble"><span className="turn-label">YOU ASKED</span><p>{current.topic}</p></div>
                </div>
                <div className="assistant-turn">
                  <div className="turn-avatar assistant-avatar"><Sparkles size={16} /></div>
                  <div className="assistant-content">
                    <div className="assistant-byline"><b>Fieldnotes</b><span>Research assistant</span></div>
                    {isBusy && (
                      <div className="progress-card">
                        <div className="progress-card-top"><span className="thinking-mark"><LoaderCircle size={15} className="spin" /></span><div><b>{current.message || "Working through your question"}</b><small>Taking a closer look at the evidence.</small></div><span className="live-pill"><i /> LIVE</span></div>
                        <div className="stage-list">{[
                          ["search", "Find useful sources"], ["reading", "Read the strongest material"], ["writing", "Build a clear report"], ["reviewing", "Check the details"],
                        ].map(([key, label], index) => <div className={`stage ${index < activeIndex ? "stage-done" : index === activeIndex ? "stage-current" : ""}`} key={key}><span>{index < activeIndex ? <Check size={11} /> : index + 1}</span>{label}</div>)}</div>
                      </div>
                    )}
                    {current.status === "failed" && (
                      <div className="failed-card"><div className="failed-icon">!</div><div><b>We couldn’t finish this research.</b><p>{current.error || "Please check the API connection and try again."}</p><button onClick={() => { setTopic(current.topic); setNewResearch(true); setSelected(null); }}>Try this question again <ArrowUp size={13} /></button></div></div>
                    )}
                    {current.status === "completed" && (
                      <div className="answer-card">
                        <div className="answer-topline"><span className="answer-type"><FileText size={13} /> RESEARCH BRIEF</span><span className="answer-ready"><Check size={12} /> COMPLETE</span></div>
                        <div className="answer-title-row"><div><h1>{current.topic}</h1><p className="answer-summary">A sourced overview, with a second-pass review from the research critic.</p></div><button className="copy-button" onClick={copyReport}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copied" : "Copy"}</button></div>
                        <div className="answer-tabs" role="tablist" aria-label="Research results">
                          <button role="tab" aria-selected={tab === "report"} className={tab === "report" ? "answer-tab selected-tab" : "answer-tab"} onClick={() => setTab("report")}>Overview</button>
                          <button role="tab" aria-selected={tab === "review"} className={tab === "review" ? "answer-tab selected-tab" : "answer-tab"} onClick={() => setTab("review")}>Critic’s review</button>
                          <button role="tab" aria-selected={tab === "sources"} className={tab === "sources" ? "answer-tab selected-tab" : "answer-tab"} onClick={() => setTab("sources")}>Sources</button>
                        </div>
                        <div className="answer-body">
                          {tab === "report" && <div className="markdown-body"><ReactMarkdown remarkPlugins={[remarkGfm]}>{current.report || "No report was returned."}</ReactMarkdown></div>}
                          {tab === "review" && <div className="markdown-body review-body"><div className="review-kicker"><Sparkles size={14} /> SECOND-PASS REVIEW</div><ReactMarkdown remarkPlugins={[remarkGfm]}>{current.feedback || "No review was returned."}</ReactMarkdown></div>}
                          {tab === "sources" && <div className="source-body"><div><span className="source-index">01</span><section><h3>Search trail</h3><div className="markdown-body"><ReactMarkdown remarkPlugins={[remarkGfm]}>{current.search_results || "No search results were returned."}</ReactMarkdown></div></section></div><div><span className="source-index">02</span><section><h3>Source reading</h3><div className="source-extract">{current.scraped_content || "No source content was returned."}</div></section></div></div>}
                        </div>
                        <div className="answer-foot"><span><Check size={12} /> Report, review, and source notes saved</span><span><Clock3 size={12} /> {timeAgo(current.created_at)}</span></div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="welcome-content">
                <div className="welcome-symbol"><div className="welcome-orbit orbit-a" /><div className="welcome-orbit orbit-b" /><span><Sparkles size={22} /></span></div>
                <div className="welcome-eyebrow"><i /> YOUR RESEARCH ASSISTANT</div>
                <h1>What are we<br /><em>looking into?</em></h1>
                <p className="welcome-description">Ask a question. I’ll search the web, read the useful parts, and bring back a clear report you can check.</p>
                <div className="suggestion-grid">
                  {suggestions.map(({ icon: Icon, label, prompt }) => <button key={label} className="suggestion-card" onClick={() => chooseSuggestion(prompt)}><span className="suggestion-icon"><Icon size={15} /></span><b>{label}</b><span className="suggestion-arrow">↗</span></button>)}
                </div>
                {readyCount > 0 && <div className="welcome-note"><Check size={13} /> {readyCount} {readyCount === 1 ? "brief" : "briefs"} ready in your recent threads</div>}
              </div>
            )}
          </div>

          <div className="composer-dock">
            {error && <div className="composer-error">{error}</div>}
            <form className="composer" onSubmit={startResearch}>
              <div className="composer-context"><span className="mode-icon"><Search size={13} /></span><span>Research mode</span><span className="context-divider">·</span><span className="context-hint">Web sources + critic review</span><span className="context-spacer" /><span className="context-lock"><i /> Private workspace</span></div>
              <textarea value={topic} onChange={(event) => setTopic(event.target.value)} onKeyDown={handleComposerKey} maxLength={300} rows={2} placeholder="Ask anything you’d like to understand…" aria-label="Ask a research question" />
              <div className="composer-bottom"><span className="composer-hint"><kbd>↵</kbd> to send <span>·</span> <kbd>shift</kbd> + <kbd>↵</kbd> for a new line</span><span className="composer-count">{topic.length}/300</span><button className="send-button" type="submit" disabled={submitting || !topic.trim()} aria-label="Start research">{submitting ? <LoaderCircle size={17} className="spin" /> : <ArrowUp size={17} />}</button></div>
            </form>
            <div className="composer-footnote">Fieldnotes can make mistakes. Important claims deserve a source check.</div>
          </div>
        </div>
      </section>
    </main>
  );
}
