import React, { useMemo, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  BarChart2,
  TrendingUp,
  PieChart as PieIcon,
  Table as TableIcon,
  Code2,
  Copy,
  Check,
  Search,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
} from 'lucide-react';
import { exportChartAsPng, exportTableAsExcel } from '../utils/exportUtils';

const PALETTE = ['#38bdf8', '#34d399', '#fbbf24', '#60a5fa', '#2dd4bf', '#a78bfa'];

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/15 bg-slate-900/95 backdrop-blur-md px-3 py-2 shadow-xl text-xs">
      <p className="font-semibold text-white mb-1">{label || payload[0]?.name}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey || entry.name} className="flex items-center justify-between gap-3 py-0.5">
          <span className="text-slate-300">{entry.name}:</span>
          <span className="font-mono font-semibold text-white">{entry.value}</span>
        </div>
      ))}
    </div>
  );
}

export default function DataVisualiser({ sqlQuery, columns = [], rows = [], chartConfig = {} }) {
  const canChart = Boolean(chartConfig?.xKey && chartConfig?.yKeys?.length > 0 && rows.length > 0);
  const [viewType, setViewType] = useState(
    canChart ? chartConfig.type || 'bar' : 'table'
  );
  const [showSql, setShowSql] = useState(false);
  const [copied, setCopied] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortCol, setSortCol] = useState(null);
  const [sortAsc, setSortAsc] = useState(true);
  const chartContainerRef = useRef(null);

  const filteredRows = useMemo(() => {
    let data = rows;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      data = data.filter((r) =>
        columns.some((c) => String(r[c] ?? '').toLowerCase().includes(q))
      );
    }
    if (sortCol) {
      data = [...data].sort((a, b) => {
        const av = a[sortCol];
        const bv = b[sortCol];
        if (typeof av === 'number' && typeof bv === 'number') {
          return sortAsc ? av - bv : bv - av;
        }
        return sortAsc
          ? String(av ?? '').localeCompare(String(bv ?? ''))
          : String(bv ?? '').localeCompare(String(av ?? ''));
      });
    }
    return data;
  }, [rows, columns, searchTerm, sortCol, sortAsc]);

  const handleSort = (col) => {
    if (sortCol === col) {
      setSortAsc(!sortAsc);
    } else {
      setSortCol(col);
      setSortAsc(true);
    }
  };

  const handleCopySql = () => {
    if (!sqlQuery) return;
    navigator.clipboard.writeText(sqlQuery);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (!sqlQuery && rows.length === 0) return null;

  const xKey = chartConfig?.xKey || columns[0];
  const yKeys = chartConfig?.yKeys || [];
  const chartData = rows.slice(0, 20);

  return (
    <div className="mt-3 rounded-2xl border border-white/10 bg-slate-950/60 overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-white/10 bg-white/[0.02]">
        <div className="flex items-center gap-1">
          {canChart && (
            <>
              {[
                { id: 'bar', icon: BarChart2, label: 'Bar' },
                { id: 'line', icon: TrendingUp, label: 'Line' },
                { id: 'pie', icon: PieIcon, label: 'Pie' },
              ].map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setViewType(btn.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    viewType === btn.id
                      ? 'bg-indigo-500/25 text-indigo-300 border border-indigo-400/30'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <btn.icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{btn.label}</span>
                </button>
              ))}
            </>
          )}
          <button
            type="button"
            onClick={() => setViewType('table')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              viewType === 'table'
                ? 'bg-indigo-500/25 text-indigo-300 border border-indigo-400/30'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <TableIcon className="w-3.5 h-3.5" />
            <span>Table ({rows.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {viewType !== 'table' && canChart && (
            <button
              type="button"
              onClick={() =>
                exportChartAsPng(chartContainerRef.current, `universe-chart-${viewType}-${Date.now()}`)
              }
              title="Download Chart as PNG"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/20 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">PNG</span>
            </button>
          )}
          {rows.length > 0 && (
            <button
              type="button"
              onClick={() =>
                exportTableAsExcel(
                  columns,
                  filteredRows,
                  `universe-results-${Date.now()}`,
                  'Query Results'
                )
              }
              title="Download Table as Excel (.xlsx)"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Excel</span>
            </button>
          )}
          {sqlQuery && (
            <button
              type="button"
              onClick={() => setShowSql(!showSql)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>{showSql ? 'Hide SQL' : 'Inspect SQL'}</span>
              {showSql ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          )}
        </div>
      </div>

      {/* SQL Inspector */}
      {showSql && sqlQuery && (
        <div className="px-3.5 py-3 border-b border-white/10 bg-slate-900/90">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              Generated Read-Only SQLite Query
            </span>
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className="text-xs font-mono text-indigo-200 overflow-x-auto whitespace-pre-wrap leading-relaxed">
            {sqlQuery}
          </pre>
        </div>
      )}

      {/* Visualization Body */}
      <div ref={chartContainerRef} className="p-3.5">
        {viewType === 'bar' && canChart && (
          <div className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey={xKey} stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                {yKeys.map((yk, idx) => (
                  <Bar
                    key={yk}
                    dataKey={yk}
                    name={yk.replace(/_/g, ' ')}
                    fill={PALETTE[idx % PALETTE.length]}
                    radius={[5, 5, 0, 0]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {viewType === 'line' && canChart && (
          <div className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey={xKey} stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                {yKeys.map((yk, idx) => (
                  <Line
                    key={yk}
                    type="monotone"
                    dataKey={yk}
                    name={yk.replace(/_/g, ' ')}
                    stroke={PALETTE[idx % PALETTE.length]}
                    strokeWidth={2.5}
                    dot={{ r: 3.5 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {viewType === 'pie' && canChart && (
          <div className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Pie
                  data={chartData}
                  dataKey={yKeys[0]}
                  nameKey={xKey}
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  {chartData.map((_, idx) => (
                    <Cell key={idx} fill={PALETTE[idx % PALETTE.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}

        {viewType === 'table' && (
          <div>
            {rows.length > 5 && (
              <div className="relative mb-3 max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter results..."
                  className="w-full rounded-lg border border-white/10 bg-slate-900/80 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}

            {filteredRows.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No matching rows found.</p>
            ) : (
              <div className="overflow-x-auto max-h-80 overflow-y-auto rounded-xl border border-white/5">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-900 border-b border-white/10 text-slate-300">
                    <tr>
                      {columns.map((col) => (
                        <th
                          key={col}
                          onClick={() => handleSort(col)}
                          className="px-3 py-2 font-semibold whitespace-nowrap cursor-pointer hover:text-white select-none"
                        >
                          <span className="inline-flex items-center gap-1">
                            {col.replace(/_/g, ' ')}
                            {sortCol === col && (sortAsc ? '↑' : '↓')}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-white/[0.03]">
                        {columns.map((col) => (
                          <td key={col} className="px-3 py-2 text-slate-200 whitespace-nowrap font-mono text-[11px]">
                            {row[col] !== null && row[col] !== undefined ? String(row[col]) : '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
