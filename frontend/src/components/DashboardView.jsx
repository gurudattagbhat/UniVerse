import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Users,
  BookOpen,
  CalendarCheck,
  Award,
  Wallet,
  AlertTriangle,
  Sparkles,
  ArrowUpRight,
  Activity,
  Download,
  FileSpreadsheet,
} from 'lucide-react';
import { exportChartAsPng, exportTableAsExcel } from '../utils/exportUtils';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.06 },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.38, ease: 'easeOut' } },
};

function AnimatedNumber({ value, prefix = '', suffix = '', decimals = 0 }) {
  const [display, setDisplay] = useState(0);
  const numeric = Number(value) || 0;

  useEffect(() => {
    let start = 0;
    const duration = 750;
    const startTime = performance.now();
    let raf;

    const step = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = start + (numeric - start) * eased;
      setDisplay(current);
      if (progress < 1) {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [numeric]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString('en-IN');

  return (
    <span>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

function RadialRing({ percent = 0, color = '#06b6d4', size = 46 }) {
  const stroke = 4;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <svg width={size} height={size} className="-rotate-90 shrink-0">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="transparent"
        stroke="rgba(148,163,184,0.15)"
        strokeWidth={stroke}
      />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="transparent"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        initial={{ strokeDashoffset: circumference }}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
      />
    </svg>
  );
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/15 bg-[#0E131B]/95 backdrop-blur-md px-3.5 py-2.5 shadow-xl text-xs">
      <p className="font-semibold text-white mb-1">{label || payload[0]?.name}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey || entry.name} className="flex items-center justify-between gap-4 py-0.5">
          <span className="text-slate-300 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color || entry.fill }} />
            {entry.name}
          </span>
          <span className="font-mono font-semibold text-white">{entry.value}</span>
        </div>
      ))}
    </div>
  );
}

export default function DashboardView({
  data,
  loading,
  selectedDept = 'All',
  onSelectDept,
  onAskAgent,
}) {
  const deptBarRef = useRef(null);
  const radarRef = useRef(null);
  const feeDonutRef = useRef(null);
  const semAreaRef = useRef(null);
  const feeBarRef = useRef(null);

  if (loading || !data) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-36 rounded-2xl bg-[#0E131B]/80 border border-white/[0.08]" />
        ))}
      </div>
    );
  }

  const {
    kpis,
    department_summary,
    course_performance,
    fee_breakdown,
    semester_distribution,
    available_departments = [],
  } = data;

  const departments = ['All', ...(available_departments.length ? available_departments : department_summary.map((d) => d.department))];
  const filteredCourses = course_performance;

  // Fee donut totals
  const totalPaidStudents = fee_breakdown.reduce((acc, f) => acc + (f.paid_count || 0), 0);
  const totalPartialStudents = fee_breakdown.reduce((acc, f) => acc + (f.partial_count || 0), 0);
  const feeDonutData = [
    { name: 'Fully Paid', value: totalPaidStudents, color: '#10b981' },
    { name: 'Partial / Due', value: totalPartialStudents, color: '#f43f5e' },
  ];

  // Radar chart data (metrics across departments)
  const radarData = [
    {
      metric: 'Attendance %',
      ...Object.fromEntries(department_summary.map((d) => [d.department, d.avg_attendance])),
    },
    {
      metric: 'Total Marks',
      ...Object.fromEntries(department_summary.map((d) => [d.department, d.avg_score])),
    },
    {
      metric: 'Assignment',
      ...Object.fromEntries(department_summary.map((d) => [d.department, d.avg_assignment])),
    },
  ];

  const kpiCards = [
    {
      label: 'Total Students',
      rawValue: kpis.total_students,
      decimals: 0,
      sub: `${kpis.total_enrollments} active course enrollments`,
      icon: Users,
      gradient: 'from-cyan-500/15 to-blue-500/5',
      iconColor: 'text-cyan-400',
      prompt: 'Show department-wise student distribution and average marks',
    },
    {
      label: 'Active Courses',
      rawValue: kpis.total_courses,
      decimals: 0,
      sub: 'Across 3 academic departments',
      icon: BookOpen,
      gradient: 'from-blue-500/15 to-sky-500/5',
      iconColor: 'text-blue-400',
      prompt: 'Compare faculty and course performance across all courses',
    },
    {
      label: 'Avg Attendance',
      rawValue: kpis.avg_attendance_pct,
      decimals: 1,
      suffix: '%',
      ringPercent: kpis.avg_attendance_pct,
      ringColor: '#10b981',
      sub: `${kpis.at_risk_attendance_students} students with <75% in ≥1 course`,
      icon: CalendarCheck,
      gradient: 'from-emerald-500/15 to-teal-500/5',
      iconColor: 'text-emerald-400',
      prompt: 'Which students have attendance below 75% and what are their marks?',
    },
    {
      label: 'Avg Assessment Score',
      rawValue: kpis.avg_total_marks,
      decimals: 1,
      ringPercent: kpis.avg_total_marks,
      ringColor: '#38bdf8',
      sub: `Assignment avg: ${kpis.avg_assignment_score}`,
      icon: Award,
      gradient: 'from-amber-500/15 to-orange-500/5',
      iconColor: 'text-amber-400',
      prompt: 'Top 10 students by average total marks across all courses',
    },
    {
      label: 'Fee Collection Rate',
      rawValue: kpis.fee_collection_pct,
      decimals: 1,
      suffix: '%',
      ringPercent: kpis.fee_collection_pct,
      ringColor: '#06b6d4',
      sub: `${kpis.partial_fee_students} students with partial payments`,
      icon: Wallet,
      gradient: 'from-cyan-500/15 to-sky-500/5',
      iconColor: 'text-cyan-400',
      prompt: 'Show department-wise fee collection and pending dues',
    },
    {
      label: 'Pending Fee Dues',
      rawValue: kpis.pending_fees_total || 0,
      prefix: '₹',
      decimals: 0,
      sub: 'Click to inspect partial fee records',
      icon: AlertTriangle,
      gradient: 'from-rose-500/15 to-pink-500/5',
      iconColor: 'text-rose-400',
      prompt: 'Show students with partial fee payments sorted by highest pending amount',
    },
  ];

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="space-y-6"
    >
      {/* Live Status Banner + Department Filter */}
      <motion.div
        variants={cardVariants}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#0E131B]/80 px-4 py-3"
      >
        <div className="flex items-center gap-2.5 text-xs text-slate-300">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
          </span>
          <Activity className="w-3.5 h-3.5 text-cyan-400" />
          <span>
            Live SQLite Telemetry • {kpis.total_students} Students • {kpis.total_enrollments} Enrollments
            {selectedDept !== 'All' ? ` (${selectedDept})` : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-[#090C10]/70 p-1 rounded-xl border border-white/[0.06]">
          {departments.map((dept) => {
            const active = selectedDept === dept;
            return (
              <button
                key={dept}
                type="button"
                onClick={() => onSelectDept?.(dept)}
                className={`relative px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="dept-filter-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                    className="absolute inset-0 rounded-lg bg-gradient-to-r from-cyan-500/80 to-blue-600/80"
                  />
                )}
                <span className="relative z-10">{dept}</span>
              </button>
            );
          })}
        </div>
      </motion.div>

      {/* KPI Grid with Animated Counters & Radial Progress Rings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpiCards.map((card) => (
          <motion.button
            key={card.label}
            variants={cardVariants}
            whileHover={{ y: -4, scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => onAskAgent(card.prompt)}
            className={`group relative overflow-hidden text-left rounded-2xl border border-white/[0.08] bg-gradient-to-br ${card.gradient} bg-[#0E131B]/90 backdrop-blur-md p-5 transition-all hover:border-cyan-400/40 shadow-lg cursor-pointer`}
          >
            <div className="flex items-start justify-between">
              <div className={`p-2.5 rounded-xl bg-[#090C10]/80 border border-white/10 ${card.iconColor}`}>
                <card.icon className="w-5 h-5" />
              </div>
              <div className="flex items-center gap-2">
                {card.ringPercent !== undefined && (
                  <RadialRing percent={card.ringPercent} color={card.ringColor} size={40} />
                )}
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 group-hover:text-cyan-300 transition-colors">
                  Ask AI <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
            <div className="mt-4">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">{card.label}</p>
              <p className="text-2xl sm:text-3xl font-extrabold text-white mt-1 font-display">
                <AnimatedNumber
                  value={card.rawValue}
                  prefix={card.prefix || ''}
                  suffix={card.suffix || ''}
                  decimals={card.decimals || 0}
                />
              </p>
              <p className="text-xs text-slate-400 mt-1.5">{card.sub}</p>
            </div>
          </motion.button>
        ))}
      </div>

      {/* Primary Charts Row: Department Bar + Department Radar + Fee Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <motion.div
          variants={cardVariants}
          className="lg:col-span-5 rounded-2xl border border-white/[0.08] bg-[#0E131B]/85 backdrop-blur-md p-5 shadow-xl"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">Department Attendance vs. Marks</h3>
              <p className="text-xs text-slate-400">
              {selectedDept === 'All'
                ? `Live aggregation across ${kpis.total_students} students`
                : `Live aggregation for ${selectedDept} (${kpis.total_students} students)`}
            </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => exportChartAsPng(deptBarRef.current, `department-performance-${selectedDept}`)}
                title="Download Chart (PNG)"
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onAskAgent('Compare average attendance and marks across all departments')}
                className="text-xs px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" /> Analyze
              </button>
            </div>
          </div>
          <div ref={deptBarRef} className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={department_summary} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.10)" />
                <XAxis dataKey="department" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="avg_attendance" name="Avg Attendance %" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="avg_score" name="Avg Total Marks" fill="#38bdf8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="avg_assignment" name="Avg Assignment" fill="#fbbf24" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Multi-Metric Department Radar */}
        <motion.div
          variants={cardVariants}
          className="lg:col-span-4 rounded-2xl border border-white/[0.08] bg-[#0E131B]/85 backdrop-blur-md p-5 shadow-xl"
        >
          <div className="flex items-start justify-between mb-3">
            <div>
              <h3 className="text-base font-bold text-white">Department Capability Radar</h3>
              <p className="text-xs text-slate-400">Multi-axis academic profile</p>
            </div>
            <button
              type="button"
              onClick={() => exportChartAsPng(radarRef.current, `department-radar-${selectedDept}`)}
              title="Download Chart (PNG)"
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
          <div ref={radarRef} className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="72%" data={radarData}>
                <PolarGrid stroke="rgba(148,163,184,0.18)" />
                <PolarAngleAxis dataKey="metric" stroke="#cbd5e1" fontSize={11} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#64748b" fontSize={10} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                {department_summary.map((d, idx) => (
                  <Radar
                    key={d.department}
                    name={d.department}
                    dataKey={d.department}
                    stroke={['#38bdf8', '#10b981', '#fbbf24'][idx % 3]}
                    fill={['#38bdf8', '#10b981', '#fbbf24'][idx % 3]}
                    fillOpacity={0.22}
                  />
                ))}
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Fee Payment Status Donut */}
        <motion.div
          variants={cardVariants}
          className="lg:col-span-3 rounded-2xl border border-white/[0.08] bg-[#0E131B]/85 backdrop-blur-md p-5 shadow-xl flex flex-col justify-between"
        >
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-base font-bold text-white">Fee Payment Ratio</h3>
              <p className="text-xs text-slate-400">Paid vs. Partial status</p>
            </div>
            <button
              type="button"
              onClick={() => exportChartAsPng(feeDonutRef.current, `fee-ratio-${selectedDept}`)}
              title="Download Chart (PNG)"
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
          <div ref={feeDonutRef} className="h-52 w-full relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip content={<CustomTooltip />} />
                <Pie
                  data={feeDonutData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={76}
                  paddingAngle={4}
                >
                  {feeDonutData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-extrabold text-white font-display">
                {totalPaidStudents + totalPartialStudents}
              </span>
              <span className="text-[10px] text-slate-400 uppercase tracking-wider">Students</span>
            </div>
          </div>
          <div className="space-y-1.5 text-xs pt-2 border-t border-white/[0.06]">
            {feeDonutData.map((d) => (
              <div key={d.name} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                  {d.name}
                </span>
                <span className="font-mono font-semibold text-white">{d.value}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Semester Trend + Fee Breakdown Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div
          variants={cardVariants}
          className="rounded-2xl border border-white/[0.08] bg-[#0E131B]/85 backdrop-blur-md p-5 shadow-xl"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">Semester Enrollment & Attendance</h3>
              <p className="text-xs text-slate-400">Cohort distribution across active semesters</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => exportChartAsPng(semAreaRef.current, `semester-trend-${selectedDept}`)}
                title="Download Chart (PNG)"
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onAskAgent('Analyze semester-wise attendance and assessment trends')}
                className="text-xs px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" /> Analyze
              </button>
            </div>
          </div>
          <div ref={semAreaRef} className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={semester_distribution} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorStud" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="colorAtt" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.10)" />
                <XAxis dataKey="semester_label" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="student_count"
                  name="Students"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorStud)"
                />
                <Area
                  type="monotone"
                  dataKey="avg_attendance"
                  name="Avg Attendance %"
                  stroke="#10b981"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorAtt)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div
          variants={cardVariants}
          className="rounded-2xl border border-white/[0.08] bg-[#0E131B]/85 backdrop-blur-md p-5 shadow-xl"
        >
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">Fee Collection by Department</h3>
              <p className="text-xs text-slate-400">Collected vs. pending amounts (INR)</p>
            </div>
            <button
              type="button"
              onClick={() => exportChartAsPng(feeBarRef.current, `fee-collection-${selectedDept}`)}
              title="Download Chart (PNG)"
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
          <div ref={feeBarRef} className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={fee_breakdown} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.10)" />
                <XAxis dataKey="department" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="collected_amount" name="Collected (₹)" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="pending_amount" name="Pending (₹)" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      {/* Course & Faculty Performance Table with Animated Visual Bars */}
      <motion.div
        variants={cardVariants}
        className="rounded-2xl border border-white/[0.08] bg-[#0E131B]/85 backdrop-blur-md p-5 shadow-xl"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-bold text-white">Course & Faculty Performance</h3>
            <p className="text-xs text-slate-400">
              Showing {filteredCourses.length} course{filteredCourses.length !== 1 ? 's' : ''} ({selectedDept})
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              exportTableAsExcel(
                ['course_id', 'course_name', 'department', 'faculty_name', 'enrolled', 'avg_attendance', 'avg_marks'],
                filteredCourses,
                `course-performance-${selectedDept}`,
                'Course Performance'
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-xs font-semibold text-emerald-300 transition-colors w-fit cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Download Excel (.xlsx)</span>
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="pb-2.5 pr-3 font-medium">Course</th>
                <th className="pb-2.5 pr-3 font-medium">Department</th>
                <th className="pb-2.5 pr-3 font-medium">Faculty</th>
                <th className="pb-2.5 pr-3 font-medium text-right">Enrolled</th>
                <th className="pb-2.5 pr-3 font-medium min-w-[140px]">Attendance %</th>
                <th className="pb-2.5 font-medium min-w-[140px]">Avg Marks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {filteredCourses.map((c) => (
                <tr key={c.course_id} className="hover:bg-white/[0.03] transition-colors">
                  <td className="py-3 pr-3 font-medium text-white whitespace-nowrap">{c.course_name}</td>
                  <td className="py-3 pr-3 text-slate-300 whitespace-nowrap">{c.department}</td>
                  <td className="py-3 pr-3 text-slate-400 whitespace-nowrap">{c.faculty_name}</td>
                  <td className="py-3 pr-3 text-right font-mono text-slate-200">{c.enrolled}</td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, c.avg_attendance || 0)}%` }}
                          transition={{ duration: 0.7, ease: 'easeOut' }}
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                        />
                      </div>
                      <span className="font-mono text-xs text-emerald-400 w-12 text-right">{c.avg_attendance}%</span>
                    </div>
                  </td>
                  <td className="py-3">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, c.avg_marks || 0)}%` }}
                          transition={{ duration: 0.7, ease: 'easeOut' }}
                          className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-500"
                        />
                      </div>
                      <span className="font-mono text-xs text-cyan-300 w-10 text-right">{c.avg_marks}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>
    </motion.div>
  );
}
