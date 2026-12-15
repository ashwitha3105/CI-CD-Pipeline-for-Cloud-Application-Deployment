import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

interface GitHubRepoSummary {
  fullName: string;
  description: string | null;
  defaultBranch: string;
  htmlUrl: string;
  deploymentsUrl: string;
  actionsUrl: string;
  stars: number;
  language: string | null;
  updatedAt: string;
  latestCommitSha: string | null;
  latestCommitMessage: string | null;
  latestCommitAuthor: string | null;
  branches: string[];
  recentDeployments: Array<{
    id: number;
    environment: string;
    sha: string;
    ref: string;
    createdAt: string;
    state: string;
    targetUrl: string | null;
    githubDeploymentUrl: string;
  }>;
  recentWorkflowRuns: Array<{
    id: number;
    name: string;
    status: string;
    conclusion: string | null;
    branch: string;
    sha: string;
    htmlUrl: string;
    createdAt: string;
    updatedAt: string;
  }>;
  source: 'github_api';
}

function isValidSegment(value: string): boolean {
  return /^[A-Za-z0-9_.-]{1,100}$/.test(value);
}

async function fetchGitHubJson<T>(url: string): Promise<{ok: boolean; status: number; data: T | null}> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'CloudRail-CICD-Console/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const response = await fetch(url, {headers});
  if (!response.ok) {
    return {ok: false, status: response.status, data: null};
  }
  const data = (await response.json()) as T;
  return {ok: true, status: response.status, data};
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({status: 'ok', timestamp: new Date().toISOString()});
  });

  // Real GitHub REST API inspection endpoint for public repositories
  app.get('/api/github/inspect', async (req, res) => {
    const owner = String(req.query.owner ?? '').trim();
    const repo = String(req.query.repo ?? '').trim();

    if (!isValidSegment(owner) || !isValidSegment(repo)) {
      res.status(400).json({
        error: 'Invalid GitHub owner or repository name. Expected format: owner/repo.',
      });
      return;
    }

    try {
      const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
      const repoRes = await fetchGitHubJson<{
        full_name: string;
        description: string | null;
        default_branch: string;
        html_url: string;
        stargazers_count: number;
        language: string | null;
        updated_at: string;
      }>(base);

      if (!repoRes.ok || !repoRes.data) {
        const message =
          repoRes.status === 404
            ? `Repository "${owner}/${repo}" was not found or is private.`
            : repoRes.status === 403
              ? 'GitHub API rate limit reached for unauthenticated requests.'
              : `GitHub API returned status ${repoRes.status}.`;
        res.status(repoRes.status || 502).json({error: message});
        return;
      }

      const defaultBranch = repoRes.data.default_branch || 'main';

      const [branchesRes, commitsRes, deploymentsRes, runsRes] = await Promise.all([
        fetchGitHubJson<Array<{name: string}>>(`${base}/branches?per_page=8`),
        fetchGitHubJson<
          Array<{
            sha: string;
            commit: {message: string; author: {name: string}};
          }>
        >(`${base}/commits?sha=${encodeURIComponent(defaultBranch)}&per_page=1`),
        fetchGitHubJson<
          Array<{
            id: number;
            environment: string;
            sha: string;
            ref: string;
            created_at: string;
            statuses_url: string;
          }>
        >(`${base}/deployments?per_page=6`),
        fetchGitHubJson<{
          workflow_runs: Array<{
            id: number;
            name: string;
            status: string;
            conclusion: string | null;
            head_branch: string;
            head_sha: string;
            html_url: string;
            created_at: string;
            updated_at: string;
          }>;
        }>(`${base}/actions/runs?per_page=6`),
      ]);

      const latestCommit = commitsRes.data?.[0];

      const recentDeployments = await Promise.all(
        (deploymentsRes.data ?? []).slice(0, 5).map(async (dep) => {
          let state = 'active';
          let targetUrl: string | null = null;
          const statusRes = await fetchGitHubJson<
            Array<{state: string; environment_url?: string; target_url?: string}>
          >(`${base}/deployments/${dep.id}/statuses?per_page=1`);

          if (statusRes.ok && statusRes.data && statusRes.data.length > 0) {
            state = statusRes.data[0].state || 'active';
            targetUrl = statusRes.data[0].environment_url || statusRes.data[0].target_url || null;
          }

          return {
            id: dep.id,
            environment: dep.environment,
            sha: dep.sha.slice(0, 7),
            ref: dep.ref,
            createdAt: dep.created_at,
            state,
            targetUrl,
            githubDeploymentUrl: `${repoRes.data!.html_url}/deployments/${encodeURIComponent(dep.environment)}`,
          };
        }),
      );

      const summary: GitHubRepoSummary = {
        fullName: repoRes.data.full_name,
        description: repoRes.data.description,
        defaultBranch,
        htmlUrl: repoRes.data.html_url,
        deploymentsUrl: `${repoRes.data.html_url}/deployments`,
        actionsUrl: `${repoRes.data.html_url}/actions`,
        stars: repoRes.data.stargazers_count,
        language: repoRes.data.language,
        updatedAt: repoRes.data.updated_at,
        latestCommitSha: latestCommit ? latestCommit.sha.slice(0, 7) : null,
        latestCommitMessage: latestCommit ? latestCommit.commit.message.split('\n')[0] : null,
        latestCommitAuthor: latestCommit ? latestCommit.commit.author.name : null,
        branches: (branchesRes.data ?? []).map((b) => b.name),
        recentDeployments,
        recentWorkflowRuns: (runsRes.data?.workflow_runs ?? []).map((run) => ({
          id: run.id,
          name: run.name,
          status: run.status,
          conclusion: run.conclusion,
          branch: run.head_branch,
          sha: run.head_sha.slice(0, 7),
          htmlUrl: run.html_url,
          createdAt: run.created_at,
          updatedAt: run.updated_at,
        })),
        source: 'github_api',
      };

      res.json(summary);
    } catch (error) {
      console.error('GitHub inspect error:', error);
      res.status(502).json({
        error: 'Unable to reach GitHub API from server. You can continue configuring and simulating locally.',
      });
    }
  });

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CloudRail server listening on http://localhost:${PORT}`);
  });
}

startServer();
