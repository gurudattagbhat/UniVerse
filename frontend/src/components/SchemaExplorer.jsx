import React from 'react';
import { motion } from 'framer-motion';
import { Database, KeyRound, Link2, Table2 } from 'lucide-react';

export default function SchemaExplorer({ schema, loading }) {
  if (loading || !schema) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-56 rounded-2xl bg-slate-900/60 border border-white/10" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-white/10 bg-slate-900/70 backdrop-blur-md p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-300 border border-cyan-400/20">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">Relational Schema Explorer</h2>
            <p className="text-xs text-slate-400">
              Live read-only introspection of university_intelligence.db ({schema.tables.length} tables)
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 w-fit">
          Read-Only Mode Active
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {schema.tables.map((table, idx) => (
          <motion.div
            key={table.name}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            className="rounded-2xl border border-white/10 bg-slate-900/70 backdrop-blur-md p-5 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Table2 className="w-4 h-4 text-cyan-400" />
                  <h3 className="text-sm font-bold text-white font-mono">{table.name}</h3>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-white/5 text-slate-300">
                  {table.row_count} rows
                </span>
              </div>

              <div className="space-y-1.5">
                {table.columns.map((col) => (
                  <div
                    key={col.name}
                    className="flex items-center justify-between text-xs py-1 px-2 rounded-lg hover:bg-white/[0.03]"
                  >
                    <span className="flex items-center gap-1.5 font-mono text-slate-200">
                      {col.primary_key && <KeyRound className="w-3 h-3 text-amber-400" />}
                      {col.name}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">{col.type}</span>
                  </div>
                ))}
              </div>
            </div>

            {table.foreign_keys.length > 0 && (
              <div className="mt-4 pt-3 border-t border-white/10 space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Relationships
                </span>
                {table.foreign_keys.map((fk, i) => (
                  <div key={i} className="flex items-center gap-1.5 text-[11px] font-mono text-emerald-300">
                    <Link2 className="w-3 h-3 shrink-0" />
                    <span>
                      {fk.column} → {fk.references_table}.{fk.references_column}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        ))}
      </div>
    </div>
  );
}
