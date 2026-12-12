import { useEffect, useState } from 'react';
import { Check, Copy, Download, FileCode2, FileSpreadsheet, FileText } from 'lucide-react';
import type {
  CauseParetoItem,
  DailyLinePoint,
  StageSummary,
} from '../types/production';
import { MatplotlibCanvasPreview } from './MatplotlibCanvasPreview';

interface DeliverablesViewProps {
  baselineStages: StageSummary[];
  improvedStages: StageSummary[];
  baselineDaily: DailyLinePoint[];
  improvedDaily: DailyLinePoint[];
  causes: CauseParetoItem[];
}

interface DeliverableFile {
  id: string;
  label: string;
  filename: string;
  url: string;
  category: 'Python' | 'Dataset' | 'Documentation';
}

const DELIVERABLE_FILES: DeliverableFile[] = [
  {
    id: 'analysis_py',
    label: 'production_analysis.py',
    filename: 'production_analysis.py',
    url: '/deliverables/production_analysis.py',
    category: 'Python',
  },
  {
    id: 'dashboard_py',
    label: 'create_dashboard.py',
    filename: 'create_dashboard.py',
    url: '/deliverables/create_dashboard.py',
    category: 'Python',
  },
  {
    id: 'generator_py',
    label: 'generate_dataset.py',
    filename: 'generate_dataset.py',
    url: '/deliverables/generate_dataset.py',
    category: 'Python',
  },
  {
    id: 'report_md',
    label: 'PROJECT_REPORT.md',
    filename: 'PROJECT_REPORT.md',
    url: '/deliverables/PROJECT_REPORT.md',
    category: 'Documentation',
  },
  {
    id: 'readme_md',
    label: 'README.md',
    filename: 'README.md',
    url: '/deliverables/README.md',
    category: 'Documentation',
  },
  {
    id: 'baseline_csv',
    label: 'production_logs_baseline.csv',
    filename: 'production_logs_baseline.csv',
    url: '/data/production_logs_baseline.csv',
    category: 'Dataset',
  },
  {
    id: 'improved_csv',
    label: 'production_logs_simulated_improved.csv',
    filename: 'production_logs_simulated_improved.csv',
    url: '/data/production_logs_simulated_improved.csv',
    category: 'Dataset',
  },
];

export function DeliverablesView({
  baselineStages,
  improvedStages,
  baselineDaily,
  improvedDaily,
  causes,
}: DeliverablesViewProps) {
  const [selectedFile, setSelectedFile] = useState<DeliverableFile>(
    DELIVERABLE_FILES[0]
  );
  const [fileContent, setFileContent] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(selectedFile.url)
      .then((res) => res.text())
      .then((txt) => {
        if (active) {
          setFileContent(txt);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setFileContent('Unable to load file preview.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [selectedFile]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fileContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleDownloadFile = () => {
    const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = selectedFile.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getIcon = (category: DeliverableFile['category']) => {
    if (category === 'Python') return <FileCode2 className="h-3.5 w-3.5 shrink-0" />;
    if (category === 'Dataset')
      return <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />;
    return <FileText className="h-3.5 w-3.5 shrink-0" />;
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          Dashboard Screenshots & Portfolio Deliverables
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Download high-resolution PNG screenshots of the 4-panel dashboards or inspect and export the Python scripts, simulated CSV datasets, README, and technical report.
        </p>
      </div>

      {/* Matplotlib-style PNG previews */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <MatplotlibCanvasPreview
          variant="baseline"
          baselineStages={baselineStages}
          improvedStages={improvedStages}
          baselineDaily={baselineDaily}
          improvedDaily={improvedDaily}
          causes={causes}
        />
        <MatplotlibCanvasPreview
          variant="comparison"
          baselineStages={baselineStages}
          improvedStages={improvedStages}
          baselineDaily={baselineDaily}
          improvedDaily={improvedDaily}
          causes={causes}
        />
      </div>

      {/* Source code, CSV & Documentation Explorer */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {DELIVERABLE_FILES.map((file) => {
              const active = selectedFile.id === file.id;
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => setSelectedFile(file)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {getIcon(file.category)}
                  {file.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Content
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadFile}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Download {selectedFile.filename}
            </button>
          </div>
        </div>

        <div className="p-4 bg-slate-950 text-slate-100 overflow-x-auto max-h-[520px]">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400 font-mono">
              Loading {selectedFile.filename}...
            </div>
          ) : (
            <pre className="text-xs leading-relaxed font-mono whitespace-pre">
              {fileContent}
            </pre>
          )}
        </div>
      </section>
    </div>
  );
}
