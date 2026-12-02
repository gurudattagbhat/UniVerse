import React from 'react';
import { motion } from 'framer-motion';
import {
  Cpu,
  Sparkles,
  ArrowRight,
  Database,
  ShieldCheck,
  BarChart3,
  MessageSquareText,
  Layers,
  CheckCircle2,
  Terminal,
  Smartphone,
  Lock,
} from 'lucide-react';

export default function LandingPage({ onNavigateAuth }) {
  const capabilities = [
    {
      icon: MessageSquareText,
      title: 'Natural Language to SQL',
      desc: 'Ask complex academic, attendance, or financial questions in plain English—no SQL expertise needed.',
      accent: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    },
    {
      icon: Cpu,
      title: 'Autonomous 5-Stage Agent',
      desc: 'Plans multi-table joins, executes read-only queries, validates results, and self-corrects automatically.',
      accent: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    },
    {
      icon: BarChart3,
      title: 'Adaptive Data Visualizations',
      desc: 'Automatically selects Bar, Line, Pie, or sortable Data Tables tailored to the retrieved dataset.',
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      icon: Database,
      title: 'Relational Schema Intelligence',
      desc: 'Understands 6 interconnected university tables—students, courses, enrollments, attendance, assessments, and fees.',
      accent: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    },
    {
      icon: ShieldCheck,
      title: 'Strict Read-Only Security',
      desc: 'Enforces read-only SQLite connections and query validation so institutional records remain untouched.',
      accent: 'text-teal-400 bg-teal-500/10 border-teal-500/20',
    },
    {
      icon: Smartphone,
      title: 'Laptop & Mobile Ready',
      desc: 'Responsive glassmorphic workspace with smooth scrolling and touch-optimized navigation on any screen.',
      accent: 'text-slate-200 bg-white/10 border-white/15',
    },
  ];

  const pipelineStages = [
    { step: '01', title: 'Intent & Context Resolution', desc: 'Parses natural language and resolves conversational follow-ups.' },
    { step: '02', title: 'Schema & Graph Mapping', desc: 'Identifies relevant tables, columns, and foreign-key join paths.' },
    { step: '03', title: 'Autonomous Query Planning', desc: 'Generates optimized, read-only SQLite SELECT operations.' },
    { step: '04', title: 'Safe Execution & Recovery', desc: 'Validates SQL syntax and adapts automatically if a query errors.' },
    { step: '05', title: 'Grounded Insight Synthesis', desc: 'Summarizes verified rows and renders interactive charts & tables.' },
  ];

  return (
    <div className="min-h-screen universe-grid-bg text-slate-100 relative overflow-x-hidden">
      {/* Subtle Ambient Glows */}
      <motion.div
        animate={{ opacity: [0.35, 0.55, 0.35], scale: [1, 1.06, 1] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none fixed -top-32 left-1/4 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl"
      />
      <motion.div
        animate={{ opacity: [0.25, 0.45, 0.25], scale: [1, 1.08, 1] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none fixed bottom-0 right-1/5 h-96 w-96 rounded-full bg-blue-600/10 blur-3xl"
      />

      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-[#090C10]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <a href="#top" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-500 via-blue-600 to-emerald-500 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Cpu className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-extrabold tracking-tight text-white font-display">
              Uni<span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">Verse</span>
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-400">
            <a href="#capabilities" className="hover:text-white transition-colors">Capabilities</a>
            <a href="#architecture" className="hover:text-white transition-colors">Agent Pipeline</a>
            <a href="#security" className="hover:text-white transition-colors">Security</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => onNavigateAuth('login')}
              className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-200 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              Sign In
            </button>
            <button
              onClick={() => onNavigateAuth('signup')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-cyan-500/20 transition-all cursor-pointer"
            >
              <span>Get Started</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-14 sm:pt-20 pb-16 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/25 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-medium text-cyan-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Autonomous University Intelligence Platform</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08] font-display">
              Decision Intelligence for{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-400 to-emerald-400">
                Modern Universities
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-400 leading-relaxed max-w-xl">
              Explore student performance, attendance risks, course enrollments, and fee analytics
              through natural language. Powered by <strong className="text-slate-200 font-semibold">UniVerse AI</strong> with
              transparent SQL inspection and live interactive visualizations.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                onClick={() => onNavigateAuth('signup')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-sm font-semibold text-white shadow-xl shadow-cyan-500/25 transition-all cursor-pointer"
              >
                <span>Launch UniVerse</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigateAuth('login')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-sm font-semibold text-slate-200 transition-all cursor-pointer"
              >
                <span>Sign In to Workspace</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-white/[0.08] max-w-md">
              {[
                { val: '250+', label: 'Student Records' },
                { val: '6 Tables', label: 'Relational Graph' },
                { val: '100%', label: 'Read-Only Safe' },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="text-xl sm:text-2xl font-extrabold text-white font-display">{stat.val}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{stat.label}</p>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Interactive Preview Mockup Card */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="lg:col-span-6"
          >
            <div className="rounded-3xl border border-white/10 bg-[#0E131B]/90 backdrop-blur-xl p-5 sm:p-6 shadow-2xl">
              <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                  <span className="ml-2 text-xs font-mono text-slate-400">universe-ai-workspace</span>
                </div>
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                  Live Agent Trace
                </span>
              </div>

              <div className="mt-4 space-y-4">
                <div className="flex justify-end">
                  <div className="rounded-2xl rounded-tr-sm bg-gradient-to-r from-cyan-600 to-blue-600 px-4 py-2.5 text-xs sm:text-sm text-white max-w-[88%]">
                    Compare average attendance and total marks across all departments
                  </div>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-[#090C10]/80 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400">
                    <Terminal className="w-3.5 h-3.5" />
                    <span>UniVerse AI • 5 Stages Completed</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    {[
                      { dept: 'BCA', att: '64.2%', marks: '59.8' },
                      { dept: 'BSc DS', att: '63.8%', marks: '60.1' },
                      { dept: 'MCA', att: '62.9%', marks: '58.6' },
                    ].map((row) => (
                      <div key={row.dept} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5">
                        <p className="text-xs font-bold text-white">{row.dept}</p>
                        <p className="text-[11px] text-emerald-400 font-mono mt-1">{row.att} att</p>
                        <p className="text-[11px] text-cyan-300 font-mono">{row.marks} avg</p>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400 pt-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">SELECT s.department, ROUND(AVG(...)) FROM students s JOIN ...</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="capabilities" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-white/[0.06]">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-semibold uppercase tracking-widest text-cyan-400">Capabilities</span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-2 font-display">
            Built Beyond a Conventional Chatbot
          </h2>
          <p className="text-sm text-slate-400 mt-2">
            Every query is planned, executed against live relational records, validated, and paired with interactive visuals.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {capabilities.map((item, idx) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.06 }}
              className="rounded-2xl border border-white/[0.08] bg-[#0E131B]/80 p-6 hover:border-cyan-500/30 transition-colors"
            >
              <div className={`w-10 h-10 rounded-xl border flex items-center justify-center mb-4 ${item.accent}`}>
                <item.icon className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white">{item.title}</h3>
              <p className="text-xs sm:text-sm text-slate-400 mt-2 leading-relaxed">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 5-Stage Autonomous Pipeline */}
      <section id="architecture" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-white/[0.06]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-emerald-400">Architecture</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-2 font-display">
              5-Stage Autonomous Execution Pipeline
            </h2>
          </div>
          <div className="inline-flex items-center gap-2 text-xs text-slate-400">
            <Layers className="w-4 h-4 text-cyan-400" />
            <span>Inspectable in real time on every query</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {pipelineStages.map((st, idx) => (
            <motion.div
              key={st.step}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.07 }}
              className="rounded-2xl border border-white/[0.08] bg-[#0E131B]/70 p-5 flex flex-col justify-between"
            >
              <div>
                <span className="font-mono text-xs font-bold text-cyan-400">STAGE {st.step}</span>
                <h3 className="text-sm font-bold text-white mt-2">{st.title}</h3>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">{st.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Security & Account Recovery CTA */}
      <section id="security" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-white/[0.06]">
        <div className="rounded-3xl border border-cyan-500/20 bg-gradient-to-br from-[#0E1622] to-[#0A0F18] p-8 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <Lock className="w-4 h-4" />
              <span>Enterprise-Grade Access & Read-Only Integrity</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white font-display">
              Ready to explore your university intelligence?
            </h2>
            <p className="text-sm text-slate-400">
              Create your account with built-in security question recovery, or sign in to start querying.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => onNavigateAuth('signup')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-sm font-semibold text-white shadow-lg cursor-pointer"
            >
              <span>Create Free Account</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => onNavigateAuth('login')}
              className="px-6 py-3 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-sm font-semibold text-slate-200 cursor-pointer"
            >
              Sign In
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] py-6 text-center text-xs text-slate-500">
        UniVerse — Autonomous University Intelligence System • Powered by UniVerse AI
      </footer>
    </div>
  );
}
