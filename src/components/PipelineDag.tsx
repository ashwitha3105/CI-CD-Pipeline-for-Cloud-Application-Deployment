import {AlertCircle, CheckCircle2, ChevronRight, Clock, Loader2, MinusCircle} from 'lucide-react';
import {PipelineStage, StageStatus} from '../types/pipeline';

interface PipelineDagProps {
  stages: PipelineStage[];
  selectedStageId: string;
  onSelectStage: (stageId: string) => void;
}

function getStatusVisual(status: StageStatus) {
  switch (status) {
    case 'success':
      return {
        label: 'Passed',
        textColor: 'text-emerald-700',
        border: 'border-slate-200',
        Icon: CheckCircle2,
        iconClass: 'text-emerald-600',
      };
    case 'running':
      return {
        label: 'Running',
        textColor: 'text-blue-700',
        border: 'border-blue-400',
        Icon: Loader2,
        iconClass: 'text-blue-600 animate-spin',
      };
    case 'failed':
      return {
        label: 'Failed',
        textColor: 'text-red-700',
        border: 'border-red-300',
        Icon: AlertCircle,
        iconClass: 'text-red-600',
      };
    case 'skipped':
      return {
        label: 'Skipped',
        textColor: 'text-slate-500',
        border: 'border-slate-200',
        Icon: MinusCircle,
        iconClass: 'text-slate-400',
      };
    case 'queued':
    default:
      return {
        label: 'Queued',
        textColor: 'text-amber-700',
        border: 'border-slate-200',
        Icon: Clock,
        iconClass: 'text-amber-600',
      };
  }
}

export function PipelineDag({stages, selectedStageId, onSelectStage}: PipelineDagProps) {
  const totalSeconds = stages.reduce((sum, stage) => sum + stage.durationSec, 0);

  return (
    <section
      aria-label="CI/CD Pipeline Stages"
      className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Deployment Pipeline Execution Graph
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Select any stage to inspect its runner commands and execution output.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-600">
          Total duration: {totalSeconds}s
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3">
        {stages.map((stage, index) => {
          const visual = getStatusVisual(stage.status);
          const StatusIcon = visual.Icon;
          const isSelected = stage.id === selectedStageId;

          return (
            <div key={stage.id} className="flex items-stretch gap-2">
              <button
                type="button"
                onClick={() => onSelectStage(stage.id)}
                className={`flex-1 text-left p-4 rounded-lg border transition-colors flex flex-col justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900'
                    : `bg-slate-50/70 hover:bg-slate-100 text-slate-900 ${visual.border}`
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      isSelected ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    0{index + 1}
                  </span>
                  <StatusIcon
                    className={`w-4 h-4 shrink-0 ${
                      isSelected && stage.status === 'success'
                        ? 'text-emerald-400'
                        : isSelected && stage.status === 'running'
                          ? 'text-blue-400 animate-spin'
                          : isSelected && stage.status === 'failed'
                            ? 'text-red-400'
                            : visual.iconClass
                    }`}
                    aria-hidden="true"
                  />
                </div>

                <div className="space-y-1">
                  <div className="text-sm font-semibold leading-snug">
                    {stage.name}
                  </div>
                  <div
                    className={`text-xs leading-relaxed line-clamp-2 ${
                      isSelected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {stage.description}
                  </div>
                </div>

                <div
                  className={`pt-2 border-t flex items-center justify-between text-xs font-mono tabular-nums ${
                    isSelected
                      ? 'border-slate-800 text-slate-300'
                      : 'border-slate-200/80 text-slate-600'
                  }`}
                >
                  <span className={isSelected ? 'text-slate-200' : visual.textColor}>
                    {visual.label}
                  </span>
                  <span>{stage.durationSec}s</span>
                </div>
              </button>

              {index < stages.length - 1 && (
                <div className="hidden xl:flex items-center text-slate-300 shrink-0" aria-hidden="true">
                  <ChevronRight className="w-4 h-4" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
