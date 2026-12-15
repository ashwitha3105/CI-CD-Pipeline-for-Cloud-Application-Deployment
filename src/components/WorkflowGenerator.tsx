import {Check, Copy, Download, ExternalLink} from 'lucide-react';
import {useState} from 'react';
import {CloudTarget, EnvironmentName, PipelineConfig} from '../types/pipeline';
import {
  CLOUD_TARGET_META,
  generateDockerfile,
  generateWorkflowYaml,
  getGitHubDeploymentLinks,
  getRequiredSecrets,
} from '../utils/workflowTemplates';

interface WorkflowGeneratorProps {
  config: PipelineConfig;
  onUpdateConfig: (patch: Partial<PipelineConfig>) => void;
}

type CodeTab = 'workflow' | 'dockerfile';

export function WorkflowGenerator({config, onUpdateConfig}: WorkflowGeneratorProps) {
  const [activeTab, setActiveTab] = useState<CodeTab>('workflow');
  const [copied, setCopied] = useState(false);

  const workflowYaml = generateWorkflowYaml(config);
  const dockerfile = generateDockerfile(config);
  const activeContent = activeTab === 'workflow' ? workflowYaml : dockerfile;
  const activeFilename =
    activeTab === 'workflow' ? '.github/workflows/deploy.yml' : 'Dockerfile';
  const secrets = getRequiredSecrets(config.cloudTarget);
  const links = getGitHubDeploymentLinks(config);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDownload = (filename: string, content: string) => {
    const blob = new Blob([content], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Workflow &amp; Container Configuration
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Changes update the generated GitHub Actions workflow and Dockerfile immediately.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">GitHub Owner</span>
            <input
              type="text"
              value={config.owner}
              onChange={(e) => onUpdateConfig({owner: e.target.value})}
              className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Repository Name</span>
            <input
              type="text"
              value={config.repo}
              onChange={(e) => onUpdateConfig({repo: e.target.value})}
              className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Cloud Provider</span>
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
              {(Object.keys(CLOUD_TARGET_META) as CloudTarget[]).map((key) => (
                <option key={key} value={key}>
                  {CLOUD_TARGET_META[key].label}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Target Environment</span>
            <select
              value={config.environment}
              onChange={(e) =>
                onUpdateConfig({environment: e.target.value as EnvironmentName})
              }
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            >
              <option value="production">production</option>
              <option value="staging">staging</option>
              <option value="preview">preview</option>
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Service Name</span>
            <input
              type="text"
              value={config.serviceName}
              onChange={(e) => onUpdateConfig({serviceName: e.target.value})}
              className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Trigger Branch</span>
            <input
              type="text"
              value={config.branch}
              onChange={(e) => onUpdateConfig({branch: e.target.value})}
              className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Node.js Version</span>
            <input
              type="text"
              value={config.nodeVersion}
              onChange={(e) => onUpdateConfig({nodeVersion: e.target.value})}
              className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Container Port</span>
            <input
              type="number"
              value={config.port}
              onChange={(e) =>
                onUpdateConfig({port: Number(e.target.value) || 3000})
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
          </label>
        </div>

        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Test Command</span>
            <input
              type="text"
              value={config.testCommand}
              onChange={(e) => onUpdateConfig({testCommand: e.target.value})}
              className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Build Command</span>
            <input
              type="text"
              value={config.buildCommand}
              onChange={(e) => onUpdateConfig({buildCommand: e.target.value})}
              className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
          </label>
        </div>

        <div className="pt-4 border-t border-slate-200 space-y-3">
          <h3 className="text-xs font-semibold text-slate-900">
            How to Activate Your GitHub Deployment Link
          </h3>
          <ol className="text-xs text-slate-600 space-y-2 list-decimal list-inside leading-relaxed">
            <li>
              Save the generated YAML to{' '}
              <code className="font-mono text-slate-900">.github/workflows/deploy.yml</code>{' '}
              and commit <code className="font-mono text-slate-900">Dockerfile</code>.
            </li>
            <li>
              Add repository secrets under{' '}
              <span className="font-medium text-slate-900">
                Settings → Secrets and variables → Actions
              </span>{' '}
              ({secrets.map((s) => s.name).join(', ')}).
            </li>
            <li>
              Push to <code className="font-mono text-slate-900">{config.branch}</code>. GitHub
              publishes the live deployment link under{' '}
              <a
                href={links.deploymentsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-blue-700 hover:underline font-mono"
              >
                <span>/deployments</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              .
            </li>
          </ol>
        </div>
      </section>

      <section className="xl:col-span-7 bg-slate-950 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('workflow')}
              className={`px-3 py-1.5 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'workflow'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              .github/workflows/deploy.yml
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('dockerfile')}
              className={`px-3 py-1.5 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'dockerfile'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Dockerfile
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                handleDownload(
                  activeTab === 'workflow' ? 'deploy.yml' : 'Dockerfile',
                  activeContent,
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download {activeTab === 'workflow' ? 'deploy.yml' : 'Dockerfile'}</span>
            </button>
          </div>
        </div>

        <div className="px-5 py-2 border-b border-slate-900 bg-slate-900/50 text-xs font-mono text-slate-400 flex items-center justify-between">
          <span>{activeFilename}</span>
          <span>{activeContent.split('\n').length} lines</span>
        </div>

        <pre className="p-5 font-mono text-xs leading-6 text-slate-200 overflow-x-auto max-h-[640px]">
          <code>{activeContent}</code>
        </pre>
      </section>
    </div>
  );
}
