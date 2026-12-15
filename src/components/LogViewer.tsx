import {Terminal} from 'lucide-react';
import {PipelineStage} from '../types/pipeline';

interface LogViewerProps {
  stage: PipelineStage | undefined;
}

export function LogViewer({stage}: LogViewerProps) {
  if (!stage) {
    return null;
  }

  return (
    <section
      aria-label="Stage Runner Logs"
      className="bg-slate-950 text-slate-100 border border-slate-800 rounded-xl overflow-hidden"
    >
      <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Terminal className="w-4 h-4 text-slate-400" aria-hidden="true" />
          <span className="text-sm font-semibold text-white">{stage.name}</span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="text-xs font-mono text-slate-400">{stage.jobKey}</span>
        </div>

        <div className="text-xs font-mono tabular-nums text-slate-400">
          Duration: {stage.durationSec}s
        </div>
      </div>

      <div className="p-5 font-mono text-xs leading-6 space-y-2 overflow-x-auto">
        {stage.commands.map((cmd, idx) => (
          <div key={idx} className="text-blue-300">
            <span className="text-slate-500 select-none mr-2">$</span>
            {cmd}
          </div>
        ))}

        <div className="pt-2 border-t border-slate-900 space-y-1">
          {stage.logs.length === 0 ? (
            <div className="text-slate-500">Waiting for runner assignment...</div>
          ) : (
            stage.logs.map((line, i) => {
              const isError =
                line.toLowerCase().includes('error') ||
                line.toLowerCase().includes('failed');
              const isSuccess =
                line.includes('HTTP 200') ||
                line.includes('passed') ||
                line.includes('Published GitHub Deployment Link');
              return (
                <div
                  key={i}
                  className={`flex items-start gap-3 ${
                    isError
                      ? 'text-red-400'
                      : isSuccess
                        ? 'text-emerald-400'
                        : 'text-slate-300'
                  }`}
                >
                  <span className="text-slate-600 tabular-nums select-none w-5 text-right shrink-0">
                    {i + 1}
                  </span>
                  <span>{line}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
