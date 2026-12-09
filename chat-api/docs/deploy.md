# Deploying the Chat API to AWS EKS

This guide builds a small EKS cluster with Terraform, installs the Helm chart, checks that it
works, rehearses a bad release and rolls it back, then destroys the cluster to stop the cost.

The cluster costs roughly 0.35 USD per hour while it exists. Do not leave it running.

## What you need

- An AWS account and the AWS CLI configured (`aws sts get-caller-identity` should work).
  Use a short-lived access key and delete it when you finish.
- `terraform` (1.5.7 or newer), `kubectl` and `helm`.
- The image from CI. Open the Actions tab, find the latest green `chat-api` run on `master`, and
  copy its commit SHA. The image is `ghcr.io/adekunleproject/chat-api:<sha>`.
- The package must be public, or the cluster cannot pull it. In GitHub: your profile, Packages,
  `chat-api`, Package settings, Change visibility. (Otherwise create an image pull secret.)

## 1. Create the cluster (about 10 minutes)

    cd terraform
    terraform init
    terraform plan
    terraform apply

Read the plan before you type `yes`. It creates about 38 resources in eu-north-1: the EKS control
plane, a managed node group of two `m7i-flex.large` nodes and the add-ons. It uses the default
VPC, so there is no NAT gateway to pay for.

## 2. Point kubectl at it

    aws eks update-kubeconfig --region eu-north-1 --name chat-eks
    kubectl get nodes

Both nodes should be `Ready`.

## 3. Install metrics-server

The autoscaler in the chart reads CPU from metrics-server, which EKS does not install by default.

    kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
    kubectl -n kube-system rollout status deployment/metrics-server

## 4. Create the Secret (never stored in Git)

    cd ..
    SUPERADMIN_EMAIL=you@example.com SUPERADMIN_PASSWORD='choose-a-long-one' scripts/create-secret.sh

The database and Redis passwords, both JWT secrets and the two-factor key are generated randomly
by the script. Do not paste any of these values into chat or a screenshot.

## 5. Install

    helm upgrade --install chat helm/chat --set image.tag=<commit-sha> --wait --timeout 8m
    kubectl get pods

All pods (api, postgres, redis) should be `Running` and `Ready`.

Each API pod first runs a `migrate` init container. It applies pending migrations under a
PostgreSQL advisory lock, so pods that start together go one at a time and the later ones find
nothing to do. The API container itself runs with `RUN_MIGRATIONS=false`. To read what it did:

    kubectl logs deploy/chat-api -c migrate

## 6. Check it works

    kubectl port-forward svc/chat-api 3000:3000

In another terminal:

    curl -i http://localhost:3000/health
    curl -i http://localhost:3000/ready
    curl -i http://localhost:3000/users/me

`/health` says the process is alive. `/ready` also checks PostgreSQL. `/users/me` without a token
must answer 401. Swagger (`/docs`) is off in production.

In production the superadmin must turn on two-factor sign-in before using the API
(`REQUIRE_ADMIN_2FA`), so sign in once and follow the prompt.

## 7. Rehearse a bad release, then roll back

    helm upgrade chat helm/chat --set image.tag=thisdoesnotexist --wait --timeout 90s
    kubectl get pods
    helm history chat
    helm rollback chat 1 --wait
    kubectl get pods

The upgrade fails with `ImagePullBackOff`, but the old pods keep serving because the rolling update
(`maxUnavailable: 0`) never removes a working pod until its replacement is ready. The rollback then
restores revision 1.

`scripts/deploy-rehearsal.sh <commit-sha>` runs steps 3 to 7 for you and records a log.

## 8. Destroy it

    helm uninstall chat
    cd terraform
    terraform destroy

Then check in the AWS console (EKS and EC2, region eu-north-1) that the cluster and nodes are gone,
and delete the AWS access key you used.

## Before you test locally

`scripts/smoke.sh` builds the image, starts PostgreSQL and Redis in Docker, runs the migration
script twice at once, starts the API and checks it. It uses random throw-away secrets and its own
network and port (13002), so it never touches your `.env` or a stack you already run.

## Limits to know

- PostgreSQL and Redis in this chart are demo-grade: one pod each, data in an `emptyDir`, lost if a
  pod restarts. For real data use a managed PostgreSQL (RDS, Neon) and a managed Redis, point
  `DB_HOST` and `DB_SSL` in `values.yaml` and `DB_PASSWORD` and `REDIS_URL` in the Secret at them,
  and set `postgres.enabled` and `redis.enabled` to `false`.
- Live updates work across several pods because the API uses the Socket.IO Redis adapter. That was
  tested with two servers sharing one Redis, not load tested. The web app connects with WebSocket
  only; a client that starts with long polling needs the Service's client-IP affinity (already set)
  or sticky sessions on your ingress.
- The chart has no ingress or TLS yet. Reach the API with `kubectl port-forward`, or add an ingress
  controller and certificates before exposing it.
- Payments and calls use the `fake` providers, and SMS prints codes to the log. Email, S3 uploads,
  Google sign-in and push notifications are off until you set their values.
- Status: write the date of your first successful install here once you have done it, and do not
  claim a live deployment before then.
