import {Check, Copy, Play, Square} from 'lucide-react';
import {NavSection, PipelineConfig} from '../types/pipeline';

interface TopBarProps {
  activeSection: NavSection;
  config: PipelineConfig;
  isRunning: boolean;
  copiedHeaderLink: boolean;
  onCopyGitHubLink: () => void;
  onTriggerRun: () => void;
  onStopRun: () => void;
}

const SECTION_TITLES: Record<NavSection, string> = {
  pipeline: 'Pipeline & Runner',
  deployments: 'GitHub Deployments',
  workflow: 'Actions YAML & Docker',
  environments: 'Environments & Secrets',
};

export function TopBar({
  activeSection,
  config,
  isRunning,
  copiedHeaderLink,
  onCopyGitHubLink,
  onTriggerRun,
  onStopRun,
}: TopBarProps) {
  return (
    <header className="h-16 px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-6">
      <div className="flex items-center gap-2 text-sm min-w-0">
        <span className="text-slate-500 truncate hidden sm:inline">
          {config.owner}/{config.repo}
        </span>
        <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
          /
        </span>
        <span className="text-slate-500 font-mono truncate hidden md:inline">
          {config.environment}
        </span>
        <span className="text-slate-300 hidden md:inline" aria-hidden="true">
          /
        </span>
        <h1 className="font-display text-sm sm:text-base font-semibold text-slate-900 truncate">
          {SECTION_TITLES[activeSection]}
        </h1>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onCopyGitHubLink}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          {copiedHeaderLink ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              <span>Copied Link</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>Copy GitHub Link</span>
            </>
          )}
        </button>

        {isRunning ? (
          <button
            type="button"
            onClick={onStopRun}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
          >
            <Square className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cancel Run</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onTriggerRun}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Run Pipeline</span>
          </button>
        )}
      </div>
    </header>
  );
}
