import {CloudTarget, PipelineConfig} from '../types/pipeline';

export const CLOUD_TARGET_META: Record<
  CloudTarget,
  {
    label: string;
    shortLabel: string;
    defaultRegion: string;
    regions: string[];
    authMethod: string;
    registryName: string;
    endpointExample: (cfg: PipelineConfig) => string;
  }
> = {
  'gcp-cloud-run': {
    label: 'Google Cloud Run',
    shortLabel: 'Cloud Run',
    defaultRegion: 'us-central1',
    regions: ['us-central1', 'us-east1', 'europe-west1', 'asia-east1'],
    authMethod: 'Workload Identity Federation (OIDC)',
    registryName: 'Google Artifact Registry',
    endpointExample: (cfg) =>
      `https://${cfg.serviceName}-${cfg.environment === 'production' ? 'prod' : cfg.environment}-${cfg.region}.a.run.app`,
  },
  'aws-ecs': {
    label: 'AWS ECS Fargate',
    shortLabel: 'AWS ECS',
    defaultRegion: 'us-east-1',
    regions: ['us-east-1', 'us-west-2', 'eu-west-1', 'ap-southeast-1'],
    authMethod: 'AWS IAM OIDC Role',
    registryName: 'Amazon ECR',
    endpointExample: (cfg) =>
      `https://${cfg.serviceName}.${cfg.environment}.${cfg.region}.elb.amazonaws.com`,
  },
  'azure-aca': {
    label: 'Azure Container Apps',
    shortLabel: 'Azure ACA',
    defaultRegion: 'eastus',
    regions: ['eastus', 'westus2', 'westeurope', 'southeastasia'],
    authMethod: 'Azure Federated OIDC Credentials',
    registryName: 'Azure Container Registry',
    endpointExample: (cfg) =>
      `https://${cfg.serviceName}-${cfg.environment}.${cfg.region}.azurecontainerapps.io`,
  },
  'github-pages': {
    label: 'GitHub Pages',
    shortLabel: 'GitHub Pages',
    defaultRegion: 'global-cdn',
    regions: ['global-cdn'],
    authMethod: 'GITHUB_TOKEN (Native OIDC)',
    registryName: 'GitHub Actions Artifacts',
    endpointExample: (cfg) =>
      `https://${cfg.owner.toLowerCase()}.github.io/${cfg.repo}/`,
  },
};

export function getGitHubDeploymentLinks(cfg: PipelineConfig, runId = 1042891402) {
  const repoBase = `https://github.com/${cfg.owner}/${cfg.repo}`;
  return {
    repoUrl: repoBase,
    deploymentsUrl: `${repoBase}/deployments`,
    environmentDeploymentsUrl: `${repoBase}/deployments/${encodeURIComponent(cfg.environment)}`,
    actionsUrl: `${repoBase}/actions`,
    runUrl: `${repoBase}/actions/runs/${runId}`,
    liveEndpointUrl: CLOUD_TARGET_META[cfg.cloudTarget].endpointExample(cfg),
  };
}

export function generateWorkflowYaml(cfg: PipelineConfig): string {
  const safeName = cfg.serviceName || 'cloud-service';
  const branch = cfg.branch || 'main';
  const nodeVer = cfg.nodeVersion || '22';
  const buildCmd = cfg.buildCommand || 'npm run build';
  const testCmd = cfg.testCommand || 'npm test';

  if (cfg.cloudTarget === 'github-pages') {
    return `name: Deploy ${safeName} to GitHub Pages

on:
  push:
    branches: ["${branch}"]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write
  deployments: write

concurrency:
  group: "pages-\${{ github.ref }}"
  cancel-in-progress: false

jobs:
  build_and_test:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js ${nodeVer}
        uses: actions/setup-node@v4
        with:
          node-version: "${nodeVer}"
          cache: "npm"

      - name: Install dependencies
        run: npm ci

      - name: Run automated tests
        run: ${testCmd}

      - name: Build production bundle
        run: ${buildCmd}

      - name: Upload GitHub Pages artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: ./dist

  deploy:
    needs: build_and_test
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    steps:
      - name: Deploy to GitHub Pages (creates GitHub Deployment Link)
        id: deployment
        uses: actions/deploy-pages@v4
`;
  }

  if (cfg.cloudTarget === 'aws-ecs') {
    return `name: Deploy ${safeName} to AWS ECS Fargate

on:
  push:
    branches: ["${branch}"]
  workflow_dispatch:

permissions:
  contents: read
  id-token: write
  deployments: write

concurrency:
  group: "ecs-${cfg.environment}-\${{ github.ref }}"
  cancel-in-progress: false

env:
  AWS_REGION: "${cfg.region}"
  ECR_REPOSITORY: "${safeName}"
  ECS_SERVICE: "${safeName}-${cfg.environment}"
  ECS_CLUSTER: "cloudrail-${cfg.environment}"
  CONTAINER_NAME: "${safeName}"

jobs:
  build_and_test:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js ${nodeVer}
        uses: actions/setup-node@v4
        with:
          node-version: "${nodeVer}"
          cache: "npm"

      - name: Install, lint, and test
        run: |
          npm ci
          ${testCmd}
          ${buildCmd}

  deploy:
    needs: build_and_test
    runs-on: ubuntu-latest
    environment:
      name: ${cfg.environment}
      url: \${{ steps.deploy_ecs.outputs.service_url }}
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Configure AWS credentials via OIDC
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: \${{ secrets.AWS_OIDC_ROLE_ARN }}
          aws-region: \${{ env.AWS_REGION }}

      - name: Login to Amazon ECR
        id: login_ecr
        uses: aws-actions/amazon-ecr-login@v2

      - name: Build and push container image
        id: build_image
        env:
          ECR_REGISTRY: \${{ steps.login_ecr.outputs.registry }}
          IMAGE_TAG: \${{ github.sha }}
        run: |
          docker build -t $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG .
          docker push $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG
          echo "image=$ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG" >> $GITHUB_OUTPUT

      - name: Render ECS task definition
        id: task_def
        uses: aws-actions/amazon-ecs-render-task-definition@v1
        with:
          task-definition: infra/ecs-task-definition.json
          container-name: \${{ env.CONTAINER_NAME }}
          image: \${{ steps.build_image.outputs.image }}

      - name: Deploy Amazon ECS service & publish GitHub Deployment Link
        id: deploy_ecs
        uses: aws-actions/amazon-ecs-deploy-task-definition@v2
        with:
          task-definition: \${{ steps.task_def.outputs.task-definition }}
          service: \${{ env.ECS_SERVICE }}
          cluster: \${{ env.ECS_CLUSTER }}
          wait-for-service-stability: true
`;
  }

  if (cfg.cloudTarget === 'azure-aca') {
    return `name: Deploy ${safeName} to Azure Container Apps

on:
  push:
    branches: ["${branch}"]
  workflow_dispatch:

permissions:
  contents: read
  id-token: write
  deployments: write

concurrency:
  group: "aca-${cfg.environment}-\${{ github.ref }}"
  cancel-in-progress: false

env:
  AZURE_REGION: "${cfg.region}"
  CONTAINER_APP_NAME: "${safeName}-${cfg.environment}"
  RESOURCE_GROUP: "rg-${safeName}-${cfg.environment}"

jobs:
  build_and_test:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js ${nodeVer}
        uses: actions/setup-node@v4
        with:
          node-version: "${nodeVer}"
          cache: "npm"

      - name: Install, test, and build
        run: |
          npm ci
          ${testCmd}
          ${buildCmd}

  deploy:
    needs: build_and_test
    runs-on: ubuntu-latest
    environment:
      name: ${cfg.environment}
      url: "https://${safeName}-${cfg.environment}.${cfg.region}.azurecontainerapps.io"
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Azure Login (OIDC)
        uses: azure/login@v2
        with:
          client-id: \${{ secrets.AZURE_CLIENT_ID }}
          tenant-id: \${{ secrets.AZURE_TENANT_ID }}
          subscription-id: \${{ secrets.AZURE_SUBSCRIPTION_ID }}

      - name: Build and push to Azure Container Registry
        run: |
          az acr build \\
            --registry \${{ secrets.AZURE_ACR_NAME }} \\
            --image ${safeName}:\${{ github.sha }} .

      - name: Deploy revision to Azure Container Apps
        uses: azure/container-apps-deploy-action@v2
        with:
          containerAppName: \${{ env.CONTAINER_APP_NAME }}
          resourceGroup: \${{ env.RESOURCE_GROUP }}
          imageToDeploy: \${{ secrets.AZURE_ACR_NAME }}.azurecr.io/${safeName}:\${{ github.sha }}
          targetPort: ${cfg.port}
`;
  }

  // Default: Google Cloud Run
  return `name: Deploy ${safeName} to Google Cloud Run

on:
  push:
    branches: ["${branch}"]
  workflow_dispatch:

permissions:
  contents: read
  id-token: write
  deployments: write

concurrency:
  group: "cloudrun-${cfg.environment}-\${{ github.ref }}"
  cancel-in-progress: false

env:
  GCP_REGION: "${cfg.region}"
  SERVICE_NAME: "${safeName}-${cfg.environment}"
  GAR_REPOSITORY: "cloudrail-images"

jobs:
  build_and_test:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js ${nodeVer}
        uses: actions/setup-node@v4
        with:
          node-version: "${nodeVer}"
          cache: "npm"

      - name: Install dependencies
        run: npm ci

      - name: Run test suite
        run: ${testCmd}

      - name: Build application
        run: ${buildCmd}

  deploy:
    needs: build_and_test
    runs-on: ubuntu-latest
    environment:
      name: ${cfg.environment}
      url: \${{ steps.deploy.outputs.url }}
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Authenticate to Google Cloud (OIDC)
        uses: google-github-actions/auth@v2
        with:
          workload_identity_provider: \${{ secrets.GCP_WORKLOAD_IDENTITY_PROVIDER }}
          service_account: \${{ secrets.GCP_SERVICE_ACCOUNT }}

      - name: Configure Docker for Artifact Registry
        run: gcloud auth configure-docker \${{ env.GCP_REGION }}-docker.pkg.dev --quiet

      - name: Build and push container image
        env:
          IMAGE_URI: \${{ env.GCP_REGION }}-docker.pkg.dev/\${{ secrets.GCP_PROJECT_ID }}/\${{ env.GAR_REPOSITORY }}/${safeName}:\${{ github.sha }}
        run: |
          docker build -t "$IMAGE_URI" .
          docker push "$IMAGE_URI"

      - name: Deploy to Cloud Run (updates GitHub Deployment Link)
        id: deploy
        uses: google-github-actions/deploy-cloudrun@v2
        with:
          service: \${{ env.SERVICE_NAME }}
          region: \${{ env.GCP_REGION }}
          image: \${{ env.GCP_REGION }}-docker.pkg.dev/\${{ secrets.GCP_PROJECT_ID }}/\${{ env.GAR_REPOSITORY }}/${safeName}:\${{ github.sha }}
          flags: "--port=${cfg.port} --allow-unauthenticated"
`;
}

export function generateDockerfile(cfg: PipelineConfig): string {
  const nodeVer = cfg.nodeVersion || '22';
  const port = cfg.port || 3000;

  if (cfg.cloudTarget === 'github-pages') {
    return `# Static SPA artifacts are uploaded directly via actions/upload-pages-artifact@v3.
# Optional local preview Dockerfile using nginx:alpine
FROM node:${nodeVer}-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN ${cfg.buildCommand || 'npm run build'}

FROM nginx:1.27-alpine
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
`;
  }

  return `# Multi-stage production container for ${cfg.serviceName}
FROM node:${nodeVer}-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN ${cfg.buildCommand || 'npm run build'}

FROM node:${nodeVer}-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=${port}

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.ts ./server.ts

USER node
EXPOSE ${port}
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \\
  CMD wget -qO- http://127.0.0.1:${port}/api/health || exit 1

CMD ["node", "server.ts"]
`;
}

export function getRequiredSecrets(cloudTarget: CloudTarget): Array<{name: string; purpose: string}> {
  switch (cloudTarget) {
    case 'gcp-cloud-run':
      return [
        {name: 'GCP_PROJECT_ID', purpose: 'Google Cloud Project ID hosting Cloud Run & Artifact Registry'},
        {name: 'GCP_WORKLOAD_IDENTITY_PROVIDER', purpose: 'OIDC provider resource name for passwordless GitHub auth'},
        {name: 'GCP_SERVICE_ACCOUNT', purpose: 'Deployer service account email with run.developer + artifactregistry.writer'},
      ];
    case 'aws-ecs':
      return [
        {name: 'AWS_OIDC_ROLE_ARN', purpose: 'IAM role ARN trusted by token.actions.githubusercontent.com'},
      ];
    case 'azure-aca':
      return [
        {name: 'AZURE_CLIENT_ID', purpose: 'Microsoft Entra ID application client ID for federated OIDC'},
        {name: 'AZURE_TENANT_ID', purpose: 'Azure AD directory tenant ID'},
        {name: 'AZURE_SUBSCRIPTION_ID', purpose: 'Target Azure subscription UUID'},
        {name: 'AZURE_ACR_NAME', purpose: 'Azure Container Registry name (without .azurecr.io)'},
      ];
    case 'github-pages':
      return [
        {name: 'GITHUB_TOKEN', purpose: 'Automatically injected by GitHub Actions — no manual secret required'},
      ];
  }
}
