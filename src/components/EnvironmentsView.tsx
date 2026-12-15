import {AlertCircle, CheckCircle2, ExternalLink, KeyRound, Plus, ShieldCheck} from 'lucide-react';
import {useState} from 'react';
import {EnvironmentName, EnvironmentTarget, PipelineConfig} from '../types/pipeline';
import {CLOUD_TARGET_META, getRequiredSecrets} from '../utils/workflowTemplates';

interface EnvironmentsViewProps {
  config: PipelineConfig;
  environments: EnvironmentTarget[];
  onAddEnvVar: (envName: EnvironmentName, key: string, value: string, isSecret: boolean) => void;
}

export function EnvironmentsView({
  config,
  environments,
  onAddEnvVar,
}: EnvironmentsViewProps) {
  const [selectedEnv, setSelectedEnv] = useState<EnvironmentName>('production');
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [isSecret, setIsSecret] = useState(false);

  const requiredSecrets = getRequiredSecrets(config.cloudTarget);
  const cloudMeta = CLOUD_TARGET_META[config.cloudTarget];
  const currentEnv =
    environments.find((env) => env.name === selectedEnv) || environments[0];

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedKey = newKey.trim().toUpperCase().replace(/\s+/g, '_');
    const trimmedVal = newValue.trim();
    if (!trimmedKey || !trimmedVal) {
      return;
    }
    onAddEnvVar(currentEnv.name, trimmedKey, trimmedVal, isSecret);
    setNewKey('');
    setNewValue('');
    setIsSecret(false);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {environments.map((env) => {
          const isSelected = env.name === currentEnv.name;
          const isHealthy = env.status === 'healthy';
          return (
            <button
              key={env.name}
              type="button"
              onClick={() => setSelectedEnv(env.name)}
              className={`text-left p-5 rounded-xl border transition-colors space-y-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-semibold">
                  {env.label}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-medium ${
                    isSelected
                      ? isHealthy
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                      : isHealthy
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                  }`}
                >
                  {isHealthy ? (
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{isHealthy ? 'Healthy' : 'Attention'}</span>
                </span>
              </div>

              <div
                className={`text-xs font-mono space-y-1 ${
                  isSelected ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                <div>
                  Branch: {env.branchRule} · {env.region}
                </div>
                <div className="tabular-nums">Active SHA: {env.activeSha}</div>
              </div>

              <div
                className={`pt-2 border-t text-xs flex items-center justify-between ${
                  isSelected
                    ? 'border-slate-800 text-slate-300'
                    : 'border-slate-100 text-slate-600'
                }`}
              >
                <span>{env.replicas}</span>
                <span className="font-mono tabular-nums">
                  {env.envVars.length} vars
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                {currentEnv.label} Variables &amp; GitHub Environment
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {currentEnv.protectionRule}
              </p>
            </div>
            <a
              href={`https://github.com/${config.owner}/${config.repo}/deployments/${encodeURIComponent(currentEnv.name)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-mono text-blue-700 hover:underline"
            >
              <span>GitHub Environment URL</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Key</th>
                  <th className="py-2.5 px-4">Value</th>
                  <th className="py-2.5 px-4 text-right">Scope</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-mono">
                {currentEnv.envVars.map((item) => (
                  <tr key={item.key}>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      {item.key}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 truncate max-w-xs">
                      {item.isSecret ? '••••••••••••••••••••' : item.value}
                    </td>
                    <td className="py-2.5 px-4 text-right text-slate-500 font-sans">
                      {item.isSecret ? 'Encrypted Secret' : 'Plaintext Var'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form onSubmit={handleAddSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2">
            <input
              type="text"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              placeholder="VARIABLE_NAME"
              aria-label="Environment variable key"
              className="sm:col-span-4 px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
            <input
              type="text"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              placeholder="Value"
              aria-label="Environment variable value"
              className="sm:col-span-4 px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
            <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-700 px-1 cursor-pointer">
              <input
                type="checkbox"
                checked={isSecret}
                onChange={(e) => setIsSecret(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Secret</span>
            </label>
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add</span>
            </button>
          </form>
        </section>

        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                OIDC &amp; Required Repository Secrets
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {cloudMeta.label} uses {cloudMeta.authMethod}
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {requiredSecrets.map((secret) => (
              <div key={secret.name} className="p-4 space-y-1">
                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-slate-900">
                  <KeyRound className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  <span>{secret.name}</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {secret.purpose}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
