import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Sparkles,
  Database,
  LogOut,
  Cpu,
  UserCircle2,
} from 'lucide-react';
import { api, clearAuthSession, getStoredUser, getToken } from './api';
import LandingPage from './components/LandingPage';
import AuthPages from './components/AuthPages';
import DashboardView from './components/DashboardView';
import AgentWorkspace from './components/AgentWorkspace';
import SchemaExplorer from './components/SchemaExplorer';

export default function App() {
  const [user, setUser] = useState(() => getStoredUser());
  const [authChecking, setAuthChecking] = useState(Boolean(getToken()));
  const [authView, setAuthView] = useState(null); // null (Landing) | 'login' | 'signup'
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'agent' | 'schema'
  const [selectedDept, setSelectedDept] = useState('All');
  const [dashboardData, setDashboardData] = useState(null);
  const [schemaData, setSchemaData] = useState(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [queuedPrompt, setQueuedPrompt] = useState(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    api
      .getMe()
      .then((res) => setUser(res.user))
      .catch(() => {
        clearAuthSession();
        setUser(null);
      })
      .finally(() => setAuthChecking(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    setDataLoading(true);
    Promise.all([api.getDashboard(selectedDept), api.getSchema()])
      .then(([dash, schema]) => {
        setDashboardData(dash);
        setSchemaData(schema);
      })
      .catch(() => {})
      .finally(() => setDataLoading(false));
  }, [user]);

  const handleSelectDepartment = (dept) => {
    setSelectedDept(dept);
    api
      .getDashboard(dept)
      .then((dash) => setDashboardData(dash))
      .catch(() => {});
  };

  const handleLogout = () => {
    clearAuthSession();
    setUser(null);
    setDashboardData(null);
    setSchemaData(null);
  };

  const handleAskAgentFromDashboard = (prompt) => {
    setQueuedPrompt(prompt);
    setActiveTab('agent');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (authChecking) {
    return (
      <div className="min-h-screen universe-grid-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-emerald-500 flex items-center justify-center animate-pulse">
            <Cpu className="w-6 h-6 text-white" />
          </div>
          <p className="text-sm text-slate-300 font-medium">Loading UniVerse...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    if (!authView) {
      return <LandingPage onNavigateAuth={(mode) => setAuthView(mode)} />;
    }
    return (
      <AuthPages
        initialMode={authView}
        onBackToHome={() => setAuthView(null)}
        onAuthSuccess={(u) => {
          setUser(u);
          setAuthView(null);
        }}
      />
    );
  }

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'agent', label: 'UniVerse AI', icon: Sparkles },
    { id: 'schema', label: 'Schema Explorer', icon: Database },
  ];

  return (
    <div className="min-h-screen universe-grid-bg flex flex-col pb-20 md:pb-8">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#090C10]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-500 via-blue-600 to-emerald-500 flex items-center justify-center shadow-md shadow-cyan-500/20">
              <Cpu className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-lg sm:text-xl font-extrabold tracking-tight text-white font-display">
                Uni<span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">Verse</span>
              </span>
              <span className="hidden sm:inline-block ml-2.5 text-[11px] px-2 py-0.5 rounded-full border border-cyan-400/25 bg-cyan-500/10 text-cyan-300 font-medium">
                Autonomous Intelligence
              </span>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1.5 bg-[#0E131B]/90 p-1 rounded-xl border border-white/[0.08]">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`relative flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 shadow-md"
                    />
                  )}
                  <item.icon className="w-4 h-4 relative z-10" />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* User Profile & Logout */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 text-right">
              <div>
                <p className="text-xs font-semibold text-white leading-tight">{user.full_name}</p>
                <p className="text-[11px] text-slate-400">{user.role}</p>
              </div>
              <UserCircle2 className="w-7 h-7 text-cyan-400" />
            </div>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-rose-500/15 hover:border-rose-500/30 text-xs font-medium text-slate-300 hover:text-rose-200 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
            >
              <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-white">
                    University Intelligence Overview
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400">
                    Real-time metrics dynamically retrieved from the university relational database.
                  </p>
                </div>
                <button
                  onClick={() => setActiveTab('agent')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-xs font-semibold text-white shadow-lg w-fit cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Open UniVerse AI Workspace</span>
                </button>
              </div>
              <DashboardView
                data={dashboardData}
                loading={dataLoading}
                selectedDept={selectedDept}
                onSelectDept={handleSelectDepartment}
                onAskAgent={handleAskAgentFromDashboard}
              />
            </motion.div>
          )}

          {activeTab === 'agent' && (
            <motion.div
              key="agent"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
            >
              <AgentWorkspace
                initialPrompt={queuedPrompt}
                onPromptConsumed={() => setQueuedPrompt(null)}
              />
            </motion.div>
          )}

          {activeTab === 'schema' && (
            <motion.div
              key="schema"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
            >
              <SchemaExplorer schema={schemaData} loading={dataLoading} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/[0.08] bg-[#090C10]/95 backdrop-blur-xl px-2 py-1.5 flex items-center justify-around">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-1 px-4 py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
                active ? 'text-cyan-400 bg-cyan-500/10' : 'text-slate-400'
              }`}
            >
              <item.icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
