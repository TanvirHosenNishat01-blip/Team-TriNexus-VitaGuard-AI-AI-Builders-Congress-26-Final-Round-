import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Printer,
  ShieldAlert,
  Stethoscope,
  X,
} from 'lucide-react';
import API from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import MedicalButton from './ui/MedicalButton';

function formatDate(iso, isBn) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(isBn ? 'bn-BD' : 'en-GB', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function ScreeningSection({ screening, isBn }) {
  if (!screening) return null;
  const isDiabd = screening.pathway === 'diabd';
  const expl = Array.isArray(screening.explanations) ? screening.explanations : [];
  const maxAbs = Math.max(0.05, ...expl.map((item) => Math.abs(Number(item?.shap ?? item?.value ?? 0))));
  const prov = screening.model_provenance || {};
  const inputs = screening.inputs || {};

  return (
    <section className="space-y-4 border border-[#DCE7E5] rounded-2xl p-4 sm:p-5 bg-white break-inside-avoid">
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
            <Activity className="w-3.5 h-3.5" aria-hidden="true" />
            {isDiabd
              ? isBn
                ? 'বাংলাদেশ DiaBD পরীক্ষামূলক ডায়াবেটিস স্ক্রিনিং'
                : 'Bangladesh DiaBD Experimental Screening'
              : isBn
              ? 'WHO দক্ষিণ এশিয়া ১০ বছরের হৃদঝুঁকি ছক'
              : 'WHO South Asia 10-Year CVD Risk Chart'}
          </span>
          <h3 className="text-base font-extrabold text-[#102A43] mt-0.5">
            {isBn ? screening.pathway_title_bn : screening.pathway_title_en}
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            {isBn ? 'রেকর্ড আইডি:' : 'Record ID:'}{' '}
            <span className="font-mono font-bold">#{screening.record_id}</span> ·{' '}
            {formatDate(screening.created_at, isBn)}
          </p>
        </div>

        <div className="text-right">
          {isDiabd ? (
            <div className="inline-flex flex-col items-end gap-1">
              <span
                className={`px-3 py-1 rounded-full text-xs font-extrabold border ${
                  screening.flagged
                    ? 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]'
                    : 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]'
                }`}
              >
                {screening.flagged
                  ? isBn
                    ? 'স্ক্রিনিং সূচক কাটঅফের ওপরে'
                    : 'Above Screening Cutoff'
                  : isBn
                  ? 'স্ক্রিনিং সূচক কাটঅফের নিচে'
                  : 'Below Screening Cutoff'}
              </span>
              <span className="text-xs font-mono font-bold text-[#102A43]">
                {isBn ? 'সূচক:' : 'Index:'} {screening.screening_score_index ?? '—'} / 100 (
                {isBn ? 'কাটঅফ' : 'Cutoff'}: {screening.threshold_percent ?? 51}%)
              </span>
            </div>
          ) : (
            <div className="inline-flex flex-col items-end gap-1">
              <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4]">
                {screening.risk_band || screening.risk_label || '—'}
              </span>
              {screening.risk_label && screening.risk_label !== screening.risk_band && (
                <span className="text-xs text-[#475569] font-semibold">{screening.risk_label}</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Key Biometrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="p-2.5 rounded-xl bg-[#F6FAF9] border border-[#DCE7E5]">
          <span className="text-[10px] font-bold uppercase text-[#64748B] block">
            {isBn ? 'বয়স / লিঙ্গ' : 'Age / Sex'}
          </span>
          <span className="font-bold text-[#102A43] tabular-nums">
            {inputs.age ?? '—'} {isBn ? 'বছর' : 'yrs'} · {inputs.sex || '—'}
          </span>
        </div>
        <div className="p-2.5 rounded-xl bg-[#F6FAF9] border border-[#DCE7E5]">
          <span className="text-[10px] font-bold uppercase text-[#64748B] block">BMI</span>
          <span className="font-bold text-[#102A43] tabular-nums">
            {inputs.bmi != null ? `${Number(inputs.bmi).toFixed(1)} kg/m²` : '—'}
          </span>
        </div>
        <div className="p-2.5 rounded-xl bg-[#F6FAF9] border border-[#DCE7E5]">
          <span className="text-[10px] font-bold uppercase text-[#64748B] block">
            {isBn ? 'রক্তচাপ (BP)' : 'Blood Pressure'}
          </span>
          <span className="font-bold text-[#102A43] tabular-nums">
            {inputs.systolic_bp != null
              ? `${Math.round(inputs.systolic_bp)}${inputs.diastolic_bp != null ? `/${Math.round(inputs.diastolic_bp)}` : ''} mmHg`
              : '—'}
          </span>
        </div>
        <div className="p-2.5 rounded-xl bg-[#F6FAF9] border border-[#DCE7E5]">
          <span className="text-[10px] font-bold uppercase text-[#64748B] block">
            {isDiabd ? (isBn ? 'পারিবারিক ইতিহাস' : 'Family History') : isBn ? 'ধূমপান' : 'Smoking Status'}
          </span>
          <span className="font-bold text-[#102A43]">
            {isDiabd
              ? inputs.family_diabetes
                ? isBn
                  ? 'হ্যাঁ'
                  : 'Yes'
                : isBn
                ? 'না'
                : 'No'
              : inputs.smoker
              ? isBn
                ? 'ধূমপায়ী'
                : 'Smoker'
              : isBn
              ? 'অধূমপায়ী'
              : 'Non-smoker'}
          </span>
        </div>
      </div>

      {/* TreeSHAP Local Explanations */}
      {expl.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#475569]">
            {isBn
              ? 'লোকাল TreeSHAP ফিচার ব্যাখ্যা (কারণ নয়, স্কোরের আপেক্ষিক অবদান)'
              : 'Local TreeSHAP Feature Attribution (Score Contribution, Not Causality)'}
          </h4>
          <div className="space-y-1.5">
            {expl.slice(0, 6).map((item, idx) => {
              const val = Number(item.shap ?? item.value ?? 0);
              const pct = Math.min(100, Math.round((Math.abs(val) / maxAbs) * 100));
              const isPos = val >= 0;
              return (
                <div key={idx} className="grid grid-cols-12 items-center gap-2 text-xs">
                  <div className="col-span-4 font-semibold text-[#102A43] truncate">
                    {item.feature || item.name || 'Feature'}
                  </div>
                  <div className="col-span-5 h-2.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isPos ? 'bg-[#DC2626]' : 'bg-[#0D9488]'}`}
                      style={{ width: `${Math.max(6, pct)}%` }}
                    />
                  </div>
                  <div
                    className={`col-span-3 text-right font-mono font-bold tabular-nums ${
                      isPos ? 'text-[#B91C1C]' : 'text-[#0F766E]'
                    }`}
                  >
                    {isPos ? `+${val.toFixed(3)}` : val.toFixed(3)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Model Provenance & Limitations */}
      <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-extrabold text-[#102A43]">
            {isBn ? 'মডেল সংস্করণ ও প্রোভেন্যান্স' : 'Model Version & Provenance'}
          </span>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white border border-[#DCE7E5] text-[#0F766E] font-bold">
            {prov.version || '—'}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-[#475569]">
          <div>
            <strong>{isBn ? 'ইঞ্জিন:' : 'Engine:'}</strong> {prov.engine || '—'}
          </div>
          <div>
            <strong>{isBn ? 'ব্যাখ্যা পদ্ধতি:' : 'Explanation:'}</strong> {prov.shap_method || '—'}
          </div>
          <div className="sm:col-span-2 break-all">
            <strong>{isBn ? 'আর্টিফ্যাক্ট SHA-256:' : 'Artifact SHA-256:'}</strong>{' '}
            <code className="text-[10px] bg-white px-1.5 py-0.5 rounded border border-[#E2E8F0]">
              {prov.artifact_sha256 || '—'}
            </code>
          </div>
        </div>
        <p className="text-[11px] text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-2 leading-relaxed mt-1">
          <strong>{isBn ? 'সীমাবদ্ধতা:' : 'Limitations:'}</strong>{' '}
          {isBn ? prov.limitations_bn : prov.limitations_en}
        </p>
      </div>
    </section>
  );
}

function BilingualReportModal({ isOpen, onClose, recordId = null, summaryMode = false }) {
  const { lang } = useLanguage();
  const [reportLang, setReportLang] = useState(lang === 'bn' ? 'bn' : 'en');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setReportLang(lang === 'bn' ? 'bn' : 'en');
    }
  }, [isOpen, lang]);

  const loadReport = useCallback(async () => {
    if (!isOpen) return;
    if (!summaryMode && !recordId) return;
    setLoading(true);
    setError('');
    try {
      const url = summaryMode
        ? `/api/reports/summary?lang=${reportLang}`
        : `/api/reports/screening/${recordId}?lang=${reportLang}`;
      const res = await API.get(url);
      setReport(res.data);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(
        typeof detail === 'string'
          ? detail
          : reportLang === 'bn'
          ? 'রিপোর্ট লোড করা যায়নি। সিন্থেটিক ডেমো ফলাফল ব্যক্তিগত রিপোর্ট হিসেবে এক্সপোর্ট করা যায় না।'
          : 'Unable to load report. Synthetic demo predictions cannot be exported as personal health reports.'
      );
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [isOpen, summaryMode, recordId, reportLang]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handlePrintPdf = () => {
    document.body.classList.add('carenexa-printing-report');
    const cleanup = () => {
      document.body.classList.remove('carenexa-printing-report');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1500);
    }, 80);
  };

  if (!isOpen) return null;

  const isBn = reportLang === 'bn';
  const disclaimerText = isBn ? report?.disclaimers?.bn : report?.disclaimers?.en;

  return createPortal(
    <div
      className="carenexa-report-overlay fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4 bg-[#0B1F31]/70 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={isBn ? 'দ্বিভাষিক স্বাস্থ্য স্ক্রিনিং রিপোর্ট' : 'Bilingual Health Screening Report'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="carenexa-report-shell bg-white w-full max-w-4xl rounded-2xl border border-[#DCE7E5] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Modal Controls (hidden on print) */}
        <div className="no-print px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F6FAF9] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#102A43]">
                {isBn ? 'দ্বিভাষিক পিডিএফ স্বাস্থ্য রিপোর্ট' : 'Bilingual PDF Health Report'}
              </h2>
              <p className="text-[11px] text-[#475569]">
                {isBn
                  ? 'বাংলা বা ইংরেজি নির্বাচন করে প্রিন্ট অথবা "Save as PDF" করুন'
                  : 'Select Bengali or English, then Print or Save as PDF'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Report Language Switcher */}
            <div
              role="group"
              aria-label={isBn ? 'রিপোর্টের ভাষা' : 'Report language'}
              className="inline-flex items-center p-0.5 rounded-xl border border-[#DCE7E5] bg-white text-xs"
            >
              <button
                type="button"
                onClick={() => setReportLang('bn')}
                className={`px-3 py-1.5 rounded-lg font-bengali font-bold transition-colors ${
                  isBn ? 'bg-[#0F766E] text-white' : 'text-[#475569] hover:text-[#0F766E]'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setReportLang('en')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                  !isBn ? 'bg-[#0F766E] text-white' : 'text-[#475569] hover:text-[#0F766E]'
                }`}
              >
                English
              </button>
            </div>

            <MedicalButton
              variant="primary"
              size="sm"
              disabled={!report || loading}
              onClick={handlePrintPdf}
              leftIcon={<Printer className="w-4 h-4" />}
            >
              {isBn ? 'প্রিন্ট / PDF সংরক্ষণ' : 'Print / Save PDF'}
            </MedicalButton>

            <button
              type="button"
              onClick={onClose}
              aria-label={isBn ? 'বন্ধ করুন' : 'Close report'}
              className="p-2 rounded-xl text-[#64748B] hover:text-[#102A43] hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Printable Report Content */}
        <div
          lang={reportLang}
          className={`carenexa-print-report p-5 sm:p-8 overflow-y-auto flex-1 space-y-5 bg-white ${
            isBn ? 'font-bengali' : ''
          }`}
        >
          {loading ? (
            <div className="py-12 text-center space-y-2 text-sm text-[#475569]">
              <p className="font-semibold">
                {isBn ? 'দ্বিভাষিক ক্লিনিক্যাল রিপোর্ট প্রস্তুত হচ্ছে…' : 'Preparing bilingual clinical report…'}
              </p>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C] flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">{isBn ? 'রিপোর্ট তৈরি করা যায়নি' : 'Report Unavailable'}</p>
                <p className="text-xs mt-1">{error}</p>
              </div>
            </div>
          ) : report ? (
            <>
              {/* Report Letterhead */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b-2 border-[#0F766E]">
                <div>
                  <div className="inline-flex items-center gap-2 text-[#0F766E] font-extrabold text-lg">
                    <Activity className="w-5 h-5" aria-hidden="true" />
                    <span>CareNexa AI</span>
                  </div>
                  <p className="text-xs text-[#475569] mt-0.5">
                    {isBn
                      ? 'ব্যাখ্যাযোগ্য দ্বিভাষিক স্বাস্থ্য স্ক্রিনিং-সহায়তা ও শিক্ষা প্ল্যাটফর্ম'
                      : 'Explainable Bilingual Health Screening-Support & Education Platform'}
                  </p>
                </div>
                <div className="text-right text-xs text-[#475569] space-y-0.5">
                  <div>
                    <strong>{isBn ? 'রিপোর্ট নং:' : 'Report ID:'}</strong>{' '}
                    <span className="font-mono font-bold text-[#102A43]">{report.report_id}</span>
                  </div>
                  <div>
                    <strong>{isBn ? 'প্রস্তুতির সময়:' : 'Generated:'}</strong>{' '}
                    {formatDate(report.generated_at, isBn)}
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#B45309]">
                    {report.governance_status}
                  </div>
                </div>
              </div>

              {/* Mandatory Non-Diagnostic Disclaimer Banner */}
              <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#F59E0B] text-xs text-[#78350F] flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-extrabold">
                    {isBn
                      ? 'চিকিৎসাগত সীমাবদ্ধতা — এটি রোগ নির্ণয় বা প্রেসক্রিপশন নয়'
                      : 'Clinical Boundary — NOT a Diagnosis or Prescription'}
                  </p>
                  <p className="leading-relaxed">{disclaimerText}</p>
                  <p className="text-[11px] font-semibold text-[#0F766E]">
                    ✓{' '}
                    {isBn
                      ? 'সিন্থেটিক ডেমো ফলাফল (Pima / Cleveland) এই ব্যক্তিগত রিপোর্ট থেকে সম্পূর্ণ বাদ দেওয়া হয়েছে।'
                      : 'Synthetic-only demo predictions (Pima / Cleveland) are strictly excluded from personal health reports.'}
                  </p>
                </div>
              </div>

              {/* Patient Info Block */}
              {report.patient && (
                <div className="p-4 rounded-2xl bg-[#F6FAF9] border border-[#DCE7E5] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                      {isBn ? 'নাম' : 'Name'}
                    </span>
                    <span className="font-bold text-[#102A43]">{report.patient.name || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                      {isBn ? 'বয়স / লিঙ্গ' : 'Age / Sex'}
                    </span>
                    <span className="font-bold text-[#102A43]">
                      {report.patient.age ?? '—'} · {report.patient.sex || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                      {isBn ? 'জেলা' : 'District'}
                    </span>
                    <span className="font-bold text-[#102A43]">{report.patient.district || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                      {isBn ? 'রক্তের গ্রুপ' : 'Blood Group'}
                    </span>
                    <span className="font-bold text-[#102A43]">{report.patient.blood_group || '—'}</span>
                  </div>
                </div>
              )}

              {/* Single Screening or Summary List */}
              {report.screening && <ScreeningSection screening={report.screening} isBn={isBn} />}

              {Array.isArray(report.screenings) && (
                <div className="space-y-4">
                  <h3 className="text-sm font-extrabold text-[#102A43]">
                    {isBn
                      ? `অনুমোদিত ব্যক্তিগত স্ক্রিনিং ইতিহাস (${report.screenings.length}টি রেকর্ড)`
                      : `Permitted Personal Screening Records (${report.screenings.length})`}
                  </h3>
                  {report.screenings.length === 0 ? (
                    <p className="text-xs text-[#64748B] p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      {isBn
                        ? 'এখনো কোনো ব্যক্তিগত বাংলাদেশ DiaBD বা WHO স্ক্রিনিং সংরক্ষিত নেই।'
                        : 'No saved Bangladesh DiaBD or WHO South Asia personal screenings found yet.'}
                    </p>
                  ) : (
                    report.screenings.map((sc) => (
                      <ScreeningSection key={sc.record_id} screening={sc} isBn={isBn} />
                    ))
                  )}
                </div>
              )}

              {/* Attached Action Plan Checklist */}
              {report.action_plan && Array.isArray(report.action_plan.items) && report.action_plan.items.length > 0 && (
                <section className="space-y-2.5 border border-[#DCE7E5] rounded-2xl p-4 sm:p-5 bg-white break-inside-avoid">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-[#102A43] inline-flex items-center gap-2">
                      <ClipboardCheck className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                      {isBn ? 'শিক্ষামূলক স্বাস্থ্য করণীয় তালিকা' : 'Educational Health Action Checklist'}
                    </h3>
                    <span className="text-xs font-bold text-[#0F766E]">
                      {report.action_plan.progress?.completed ?? 0}/{report.action_plan.progress?.total ?? 0}{' '}
                      {isBn ? 'সম্পন্ন' : 'completed'}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569]">
                    {isBn ? report.action_plan.risk_summary_bn : report.action_plan.risk_summary_en}
                  </p>
                  <ul className="space-y-1.5 text-xs">
                    {report.action_plan.items.map((item) => (
                      <li
                        key={item.id}
                        className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-start gap-2"
                      >
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            item.is_completed ? 'text-[#15803D]' : 'text-[#94A3B8]'
                          }`}
                          aria-hidden="true"
                        />
                        <div>
                          <p className="font-bold text-[#102A43]">{isBn ? item.title_bn : item.title_en}</p>
                          <p className="text-[#475569] mt-0.5">{isBn ? item.detail_bn : item.detail_en}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Doctor Clinical Guidelines */}
              {Array.isArray(report.doctor_guidelines) && report.doctor_guidelines.length > 0 && (
                <section className="space-y-2.5 border border-[#DCE7E5] rounded-2xl p-4 sm:p-5 bg-white break-inside-avoid">
                  <h3 className="text-sm font-extrabold text-[#102A43] inline-flex items-center gap-2">
                    <Stethoscope className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                    {isBn ? 'চিকিৎসকের সংযুক্ত নোট' : 'Attached Clinician Notes'}
                  </h3>
                  <div className="space-y-2">
                    {report.doctor_guidelines.map((g) => (
                      <div key={g.id} className="p-3 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] text-xs">
                        <div className="flex items-center justify-between gap-2 font-bold text-[#0F766E]">
                          <span>{g.doctor_name}</span>
                          <span className="text-[11px] font-normal text-[#475569]">
                            {formatDate(g.created_at, isBn)}
                          </span>
                        </div>
                        <p className="text-[#102A43] mt-1 leading-relaxed">{g.guideline_text}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Print Footer */}
              <footer className="pt-3 border-t border-[#E2E8F0] text-[11px] text-[#64748B] flex flex-wrap justify-between gap-2">
                <span>CareNexa AI · Research Screening-Support &amp; Health Education Platform</span>
                <span>{isBn ? 'চূড়ান্ত সিদ্ধান্তের জন্য নিবন্ধিত চিকিৎসকের পরামর্শ নিন।' : 'Consult a licensed physician for clinical decisions.'}</span>
              </footer>
            </>
          ) : null}
        </div>
      </div>
    </div>,
    document.body
  );
}

export default BilingualReportModal;
