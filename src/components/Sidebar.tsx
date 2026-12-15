import {
  FileCode2,
  GitBranch,
  History,
  Layers,
  RotateCcw,
} from 'lucide-react';
import {NavSection, PipelineConfig} from '../types/pipeline';
import {CLOUD_TARGET_META} from '../utils/workflowTemplates';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  config: PipelineConfig;
  deploymentsCount: number;
  onResetDefaults: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof GitBranch;
}> = [
  {id: 'pipeline', label: 'Pipeline & Runner', icon: GitBranch},
  {id: 'deployments', label: 'GitHub Deployments', icon: History},
  {id: 'workflow', label: 'Actions YAML & Docker', icon: FileCode2},
  {id: 'environments', label: 'Environments & Secrets', icon: Layers},
];

export function Sidebar({
  activeSection,
  onSelectSection,
  config,
  deploymentsCount,
  onResetDefaults,
}: SidebarProps) {
  const cloudMeta = CLOUD_TARGET_META[config.cloudTarget];

  return (
    <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white flex flex-col justify-between">
      <div>
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            CloudRail
          </span>
        </div>

        <div className="p-4">
          <p className="px-3 mb-2 text-xs font-medium text-slate-500">
            Workspace
          </p>
          <nav className="flex lg:flex-col gap-1 overflow-x-auto" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'deployments' && (
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        isActive ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {deploymentsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="hidden lg:block p-5 border-t border-slate-200 space-y-3">
        <div className="space-y-1">
          <div className="text-xs font-medium text-slate-500">Active Target</div>
          <div className="text-sm font-semibold text-slate-900 truncate">
            {config.owner}/{config.repo}
          </div>
          <div className="text-xs text-slate-500 flex items-center gap-1.5 truncate">
            <span>{cloudMeta.shortLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{config.region}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onResetDefaults}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset saved state</span>
        </button>
      </div>
    </aside>
  );
}
