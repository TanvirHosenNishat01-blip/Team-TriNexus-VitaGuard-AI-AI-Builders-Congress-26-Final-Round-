import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Calendar,
  ClipboardCheck,
  FileDown,
  HeartPulse,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import API, { getApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import ClinicalCard from './ui/ClinicalCard';
import StatusBadge from './ui/StatusBadge';
import MedicalButton from './ui/MedicalButton';

function MiniTrendChart({ points, maxVal = 100, threshold = null, unit = '', color = '#0D9488', emptyLabel }) {
  if (!points || points.length === 0) {
    return (
      <div className="h-36 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FBFA] flex items-center justify-center text-xs text-[#64748B] px-4 text-center">
        {emptyLabel}
      </div>
    );
  }

  const w = 360;
  const h = 135;
  const padX = 28;
  const padY = 18;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  const coords = points.map((pt, i) => {
    const x = points.length === 1 ? padX + innerW / 2 : padX + (i / (points.length - 1)) * innerW;
    const clamped = Math.max(0, Math.min(maxVal, Number(pt.value) || 0));
    const y = padY + innerH - (clamped / maxVal) * innerH;
    return { x, y, ...pt };
  });

  const poly = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const threshY = threshold != null ? padY + innerH - (Math.min(maxVal, threshold) / maxVal) * innerH : null;

  return (
    <div className="rounded-xl border border-[#DCE7E5] bg-[#F8FBFA] p-3">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-36 overflow-visible" role="img" aria-label="Trend visualization">
        {/* Grid lines */}
        {[0, 0.5, 1].map((frac) => {
          const gy = padY + innerH * (1 - frac);
          return (
            <g key={frac}>
              <line x1={padX} y1={gy} x2={w - padX} y2={gy} stroke="#DCE7E5" strokeWidth="1" />
              <text x={2} y={gy + 3} fontSize="9" fill="#64748B">
                {Math.round(maxVal * frac)}
              </text>
            </g>
          );
        })}

        {/* Threshold dashed line */}
        {threshY !== null && (
          <g>
            <line x1={padX} y1={threshY} x2={w - padX} y2={threshY} stroke="#D97706" strokeDasharray="4 3" strokeWidth="1.4" />
            <text x={w - padX - 48} y={threshY - 4} fontSize="9" fill="#B45309" fontWeight="bold">
              Cutoff {threshold}
            </text>
          </g>
        )}

        {/* Line */}
        {coords.length > 1 && (
          <polyline fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={poly} />
        )}

        {/* Points */}
        {coords.map((c, idx) => (
          <g key={idx}>
            <circle cx={c.x} cy={c.y} r="4.5" fill="#FFFFFF" stroke={c.flagged ? '#DC2626' : color} strokeWidth="2.2" />
            <text x={c.x} y={c.y - 8} textAnchor="middle" fontSize="9" fontWeight="bold" fill="#102A43">
              {c.value}{unit}
            </text>
            <text x={c.x} y={h - 2} textAnchor="middle" fontSize="8.5" fill="#64748B">
              {c.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function UnifiedInsightPanel({ onOpenSummaryReport, onNavigateTab }) {
  const { lang } = useLanguage();
  const isBn = lang === 'bn';

  const [data, setData] = useState(null);
  const [chartMode, setChartMode] = useState('diabd');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    API.get('/api/patient/insights', { params: { lang } })
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) setError(getApiError(err, isBn ? 'ইনসাইট ডেটা লোড করা যায়নি।' : 'Could not load unified health insights.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [lang, isBn]);

  if (loading) {
    return <div className="h-48 rounded-2xl bg-white border border-[#DCE7E5] animate-pulse" aria-busy="true" />;
  }
  if (error || !data) {
    return (
      <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-xs text-rose-800">
        {error || (isBn ? 'ইনসাইট পাওয়া যায়নি।' : 'Insights unavailable.')}
      </div>
    );
  }

  const diabdPoints = (data.diabd_trend || []).slice(-8).map((r) => ({
    label: r.label,
    value: r.score_index,
    flagged: r.flagged,
  }));
  const bpPoints = (data.vitals_trend || [])
    .filter((v) => v.systolic_bp != null)
    .slice(-8)
    .map((v) => ({ label: v.label, value: Math.round(v.systolic_bp), flagged: v.systolic_bp >= 140 }));
  const bmiPoints = (data.vitals_trend || [])
    .filter((v) => v.bmi != null)
    .slice(-8)
    .map((v) => ({ label: v.label, value: Number(v.bmi).toFixed(1), flagged: v.bmi >= 27.5 }));

  const planSummary = data.action_plan_summary || { completed: 0, total: 0, percent: 0 };

  return (
    <ClinicalCard
      accent="teal"
      title={isBn ? 'সমন্বিত স্বাস্থ্য ইনসাইট ড্যাশবোর্ড' : 'Unified Health Insight Dashboard'}
      subtitle={
        isBn
          ? 'আলাদা আলাদা পাথওয়ে ট্রেন্ড, অ্যাকশন প্ল্যান অগ্রগতি, রিমাইন্ডার ও অ্যাপয়েন্টমেন্ট — কোনো মিশ্র স্কোর নয়'
          : 'Separate pathway trends, action plan progress, reminders, and appointments — never merged into one misleading score'
      }
      icon={TrendingUp}
      headerAction={
        onOpenSummaryReport && (
          <MedicalButton
            variant="outline"
            size="sm"
            onClick={onOpenSummaryReport}
            leftIcon={<FileDown className="w-4 h-4" />}
          >
            {isBn ? 'সমন্বিত PDF রিপোর্ট' : 'Bilingual Summary PDF'}
          </MedicalButton>
        )
      }
    >
      <div className="space-y-5">
        {/* Strict Pathway Separation Notice */}
        <div className="rounded-xl bg-[#F0FDFA] border border-[#B2E5DD] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#0F766E]">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{isBn ? data.pathway_separation_note?.bn : data.pathway_separation_note?.en}</span>
        </div>

        {/* Top 4 Live Progress KPI Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => onNavigateTab && onNavigateTab('planner')}
            className="text-left rounded-2xl border border-[#DCE7E5] hover:border-[#0D9488] bg-[#F8FBFA] p-3.5 transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-[#486581]">
              <span>{isBn ? 'অ্যাকশন প্ল্যান' : 'Action Plan'}</span>
              <ClipboardCheck className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold font-mono text-[#102A43] mt-1">{planSummary.percent}%</p>
            <p className="text-[11px] text-[#486581]">
              {isBn ? `${planSummary.completed}/${planSummary.total} সম্পন্ন` : `${planSummary.completed}/${planSummary.total} done`}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab && onNavigateTab('reminders')}
            className="text-left rounded-2xl border border-[#DCE7E5] hover:border-[#0D9488] bg-[#F8FBFA] p-3.5 transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-[#486581]">
              <span>{isBn ? 'সক্রিয় রিমাইন্ডার' : 'Active Reminders'}</span>
              <Bell className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold font-mono text-[#102A43] mt-1">
              {(data.upcoming_reminders || []).length}
            </p>
            <p className="text-[11px] text-[#486581]">
              {data.reminder_preferences?.opted_in
                ? isBn ? `সম্পন্ন: ${data.completed_reminders_count}` : `Completed: ${data.completed_reminders_count}`
                : isBn ? 'সম্মতি বন্ধ আছে' : 'Opt-in off'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab && onNavigateTab('appointments')}
            className="text-left rounded-2xl border border-[#DCE7E5] hover:border-[#0D9488] bg-[#F8FBFA] p-3.5 transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-[#486581]">
              <span>{isBn ? 'আসন্ন অ্যাপয়েন্টমেন্ট' : 'Appointments'}</span>
              <Calendar className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold font-mono text-[#102A43] mt-1">
              {(data.upcoming_appointments || []).length}
            </p>
            <p className="text-[11px] text-[#486581]">
              {isBn ? `ডাক্তারের নোট: ${data.doctor_guidelines_count}` : `Doctor notes: ${data.doctor_guidelines_count}`}
            </p>
          </button>

          <div className="rounded-2xl border border-[#DCE7E5] bg-[#F8FBFA] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#486581]">
              <span>{isBn ? 'WHO হৃদঝুঁকি রেকর্ড' : 'WHO CVD Records'}</span>
              <HeartPulse className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold font-mono text-[#102A43] mt-1">
              {(data.who_history || []).length}
            </p>
            <p className="text-[11px] text-[#486581]">
              {data.who_history?.length
                ? data.who_history[data.who_history.length - 1].risk_label
                : isBn ? 'এখনো কোনো রেকর্ড নেই' : 'None saved yet'}
            </p>
          </div>
        </div>

        {/* Separate Trend Switcher (Never Merges Incompatible Pathways) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5" role="tablist">
              {[
                { id: 'diabd', en: 'DiaBD Index (0–100)', bn: 'DiaBD সূচক (০–১০০)' },
                { id: 'bp', en: 'Systolic BP (mmHg)', bn: 'সিস্টোলিক রক্তচাপ' },
                { id: 'bmi', en: 'BMI (kg/m²)', bn: 'বিএমআই (BMI)' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={chartMode === tab.id}
                  onClick={() => setChartMode(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer border ${
                    chartMode === tab.id
                      ? 'bg-[#E6F6F4] text-[#0F766E] border-[#99E2D8]'
                      : 'bg-white text-[#486581] border-[#DCE7E5] hover:text-[#102A43]'
                  }`}
                >
                  {isBn ? tab.bn : tab.en}
                </button>
              ))}
            </div>

            {((data.archived_legacy_excluded?.pima_count || 0) + (data.archived_legacy_excluded?.cleveland_count || 0)) > 0 && (
              <StatusBadge
                tone="neutral"
                size="sm"
                label={
                  isBn
                    ? `আর্কাইভ Pima/Cleveland (${(data.archived_legacy_excluded.pima_count || 0) + (data.archived_legacy_excluded.cleveland_count || 0)}) চার্ট থেকে বাদ`
                    : `Archived Pima/Cleveland (${(data.archived_legacy_excluded.pima_count || 0) + (data.archived_legacy_excluded.cleveland_count || 0)}) excluded`
                }
              />
            )}
          </div>

          {chartMode === 'diabd' && (
            <MiniTrendChart
              points={diabdPoints}
              maxVal={100}
              threshold={51}
              color="#0D9488"
              emptyLabel={
                isBn
                  ? 'এখনো কোনো সংরক্ষিত DiaBD স্ক্রিনিং নেই। /bangladesh থেকে যাচাই করলে এখানে ট্রেন্ড দেখা যাবে।'
                  : 'No saved DiaBD screenings yet. Run a signed-in check on /bangladesh to visualize your trend.'
              }
            />
          )}
          {chartMode === 'bp' && (
            <MiniTrendChart
              points={bpPoints}
              maxVal={220}
              threshold={140}
              color="#0284C7"
              emptyLabel={isBn ? 'রক্তচাপের সংরক্ষিত রেকর্ড এখনো নেই।' : 'No saved blood pressure readings yet.'}
            />
          )}
          {chartMode === 'bmi' && (
            <MiniTrendChart
              points={bmiPoints}
              maxVal={45}
              threshold={23}
              color="#0F766E"
              emptyLabel={isBn ? 'বিএমআইয়ের সংরক্ষিত রেকর্ড এখনো নেই।' : 'No saved BMI readings yet.'}
            />
          )}
        </div>
      </div>
    </ClinicalCard>
  );
}

export default UnifiedInsightPanel;
