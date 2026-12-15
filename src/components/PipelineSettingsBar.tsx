import {CloudTarget, EnvironmentName, PipelineConfig} from '../types/pipeline';
import {CLOUD_TARGET_META} from '../utils/workflowTemplates';

interface PipelineSettingsBarProps {
  config: PipelineConfig;
  simulateFailure: boolean;
  onUpdateConfig: (patch: Partial<PipelineConfig>) => void;
  onToggleSimulateFailure: () => void;
}

const CLOUD_OPTIONS: CloudTarget[] = [
  'gcp-cloud-run',
  'aws-ecs',
  'azure-aca',
  'github-pages',
];

const ENV_OPTIONS: EnvironmentName[] = ['production', 'staging', 'preview'];

export function PipelineSettingsBar({
  config,
  simulateFailure,
  onUpdateConfig,
  onToggleSimulateFailure,
}: PipelineSettingsBarProps) {
  const cloudMeta = CLOUD_TARGET_META[config.cloudTarget];

  return (
    <section
      aria-label="Pipeline Execution Controls"
      className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col xl:flex-row xl:items-end justify-between gap-4"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 flex-1">
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-600">Cloud Target</span>
          <select
            value={config.cloudTarget}
            onChange={(e) => {
              const nextCloud = e.target.value as CloudTarget;
              onUpdateConfig({
                cloudTarget: nextCloud,
                region: CLOUD_TARGET_META[nextCloud].defaultRegion,
              });
            }}
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          >
            {CLOUD_OPTIONS.map((key) => (
              <option key={key} value={key}>
                {CLOUD_TARGET_META[key].label}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-600">Environment</span>
          <select
            value={config.environment}
            onChange={(e) =>
              onUpdateConfig({environment: e.target.value as EnvironmentName})
            }
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          >
            {ENV_OPTIONS.map((env) => (
              <option key={env} value={env}>
                {env}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-600">Branch</span>
          <input
            type="text"
            value={config.branch}
            onChange={(e) => onUpdateConfig({branch: e.target.value})}
            className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-600">Cloud Region</span>
          <select
            value={config.region}
            onChange={(e) => onUpdateConfig({region: e.target.value})}
            className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          >
            {cloudMeta.regions.map((region) => (
              <option key={region} value={region}>
                {region}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center justify-between xl:justify-end gap-4 pt-2 xl:pt-0 border-t xl:border-t-0 border-slate-100 shrink-0">
        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={simulateFailure}
            onChange={onToggleSimulateFailure}
            className="w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-600"
          />
          <span className="text-xs font-medium text-slate-700 whitespace-nowrap">
            Simulate test failure gate
          </span>
        </label>
      </div>
    </section>
  );
}
