import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { CompareResult, PrecheckReport, UploadedFile } from '../types';

interface AppState {
  files: UploadedFile[];
  caseId: string | null;
  caseLabel: string | null;
  report: PrecheckReport | null;
  previousReport: PrecheckReport | null;
  compare: CompareResult | null;
  history: PrecheckReport[];
  loading: boolean;
  error: string | null;
  stepIndex: number;
  setFiles: (files: UploadedFile[], caseId?: string | null, label?: string | null) => void;
  clearAll: () => void;
  setLoading: (v: boolean) => void;
  setError: (v: string | null) => void;
  setStepIndex: (n: number) => void;
  applyResult: (report: PrecheckReport, compare: CompareResult | null) => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [files, setFilesState] = useState<UploadedFile[]>([]);
  const [caseId, setCaseId] = useState<string | null>(null);
  const [caseLabel, setCaseLabel] = useState<string | null>(null);
  const [report, setReport] = useState<PrecheckReport | null>(null);
  const [previousReport, setPreviousReport] = useState<PrecheckReport | null>(null);
  const [compare, setCompare] = useState<CompareResult | null>(null);
  const [history, setHistory] = useState<PrecheckReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stepIndex, setStepIndex] = useState(0);

  const setFiles = useCallback(
    (next: UploadedFile[], id: string | null = null, label: string | null = null) => {
      setFilesState(next);
      setCaseId(id);
      setCaseLabel(label);
      setError(null);
      setStepIndex(next.length ? 1 : 0);
    },
    [],
  );

  const clearAll = useCallback(() => {
    setFilesState([]);
    setCaseId(null);
    setCaseLabel(null);
    setReport(null);
    setPreviousReport(null);
    setCompare(null);
    setHistory([]);
    setError(null);
    setStepIndex(0);
  }, []);

  const applyResult = useCallback((next: PrecheckReport, cmp: CompareResult | null) => {
    setPreviousReport((prev) => (report ? report : prev));
    setReport(next);
    setCompare(cmp);
    setHistory((h) => [...h, next]);
    setStepIndex(3);
  }, [report]);

  const value = useMemo(
    () => ({
      files,
      caseId,
      caseLabel,
      report,
      previousReport,
      compare,
      history,
      loading,
      error,
      stepIndex,
      setFiles,
      clearAll,
      setLoading,
      setError,
      setStepIndex,
      applyResult,
    }),
    [
      files,
      caseId,
      caseLabel,
      report,
      previousReport,
      compare,
      history,
      loading,
      error,
      stepIndex,
      setFiles,
      clearAll,
      applyResult,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
