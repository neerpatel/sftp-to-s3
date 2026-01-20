# Deployment Guide

Production deployment guide for SFTP-to-S3 proxy server across different platforms.

## Table of Contents

1. [AWS ECS/Fargate](#aws-ecsfargate)
2. [Kubernetes](#kubernetes)
3. [Google Cloud Run](#google-cloud-run)
4. [Azure Container Instances](#azure-container-instances)
5. [DigitalOcean App Platform](#digitalocean-app-platform)
6. [Traditional VM](#traditional-vm)
7. [Security Best Practices](#security-best-practices)

---

## AWS ECS/Fargate

### Prerequisites
- AWS CLI configured
- ECR repository created
- VPC with private subnets
- S3 buckets created

### 1. Build and Push Image

```bash
# Login to ECR
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin \
  123456789012.dkr.ecr.us-east-1.amazonaws.com

# Build image
docker build -t sftp-to-s3:latest -f docker/Dockerfile .

# Tag for ECR
docker tag sftp-to-s3:latest \
  123456789012.dkr.ecr.us-east-1.amazonaws.com/sftp-to-s3:latest

# Push to ECR
docker push 123456789012.dkr.ecr.us-east-1.amazonaws.com/sftp-to-s3:latest
```

### 2. Create Task Definition

```json
{
  "family": "sftp-to-s3",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "512",
  "memory": "1024",
  "executionRoleArn": "arn:aws:iam::123456789012:role/ecsTaskExecutionRole",
  "taskRoleArn": "arn:aws:iam::123456789012:role/sftpToS3TaskRole",
  "containerDefinitions": [
    {
      "name": "sftp-to-s3",
      "image": "123456789012.dkr.ecr.us-east-1.amazonaws.com/sftp-to-s3:latest",
      "portMappings": [
        {
          "containerPort": 2222,
          "protocol": "tcp"
        }
      ],
      "environment": [
        {
          "name": "SFTP_PORT",
          "value": "2222"
        },
        {
          "name": "LOG_LEVEL",
          "value": "info"
        },
        {
          "name": "LOG_FORMAT",
          "value": "json"
        },
        {
          "name": "ENABLE_CONFIG_RELOAD",
          "value": "true"
        }
      ],
      "secrets": [
        {
          "name": "USER_CONFIG",
          "valueFrom": "arn:aws:secretsmanager:us-east-1:123456789012:secret:sftp-users-config"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/sftp-to-s3",
          "awslogs-region": "us-east-1",
          "awslogs-stream-prefix": "sftp"
        }
      },
      "healthCheck": {
        "command": ["CMD-SHELL", "nc -z localhost 2222 || exit 1"],
        "interval": 30,
        "timeout": 5,
        "retries": 3,
        "startPeriod": 60
      }
    }
  ]
}
```

### 3. Create IAM Task Role

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:ListBucket",
        "s3:GetObject",
        "s3:PutObject",
        "s3:DeleteObject"
      ],
      "Resource": [
        "arn:aws:s3:::my-sftp-bucket",
        "arn:aws:s3:::my-sftp-bucket/*"
      ]
    },
    {
      "Effect": "Allow",
      "Action": [
        "secretsmanager:GetSecretValue"
      ],
      "Resource": [
        "arn:aws:secretsmanager:us-east-1:123456789012:secret:sftp-users-config"
      ]
    }
  ]
}
```

### 4. Create Service

```bash
aws ecs create-service \
  --cluster sftp-cluster \
  --service-name sftp-to-s3 \
  --task-definition sftp-to-s3:1 \
  --desired-count 2 \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[subnet-12345],securityGroups=[sg-12345],assignPublicIp=ENABLED}" \
  --load-balancers "targetGroupArn=arn:aws:elasticloadbalancing:us-east-1:123456789012:targetgroup/sftp-tg,containerName=sftp-to-s3,containerPort=2222"
```

---

## Kubernetes

### 1. Create ConfigMap for Users

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: sftp-users-config
  namespace: sftp
data:
  users.json: |
    {
      "users": [
        {
          "username": "user1",
          "authMethod": "password",
          "password": "$2b$10$...",
          "s3": {
            "bucket": "my-bucket",
            "prefix": "user1/",
            "region": "us-east-1"
          },
          "permissions": {
            "allowRead": true,
            "allowWrite": true,
            "allowDelete": false
          }
        }
      ]
    }
```

### 2. Create Secret for AWS Credentials

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: aws-credentials
  namespace: sftp
type: Opaque
stringData:
  AWS_ACCESS_KEY_ID: "AKIAIOSFODNN7EXAMPLE"
  AWS_SECRET_ACCESS_KEY: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"
```

### 3. Create Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: sftp-to-s3
  namespace: sftp
spec:
  replicas: 3
  selector:
    matchLabels:
      app: sftp-to-s3
  template:
    metadata:
      labels:
        app: sftp-to-s3
    spec:
      containers:
      - name: sftp
        image: your-registry/sftp-to-s3:latest
        ports:
        - containerPort: 2222
          name: sftp
          protocol: TCP
        env:
        - name: SFTP_PORT
          value: "2222"
        - name: LOG_LEVEL
          value: "info"
        - name: LOG_FORMAT
          value: "json"
        - name: ENABLE_CONFIG_RELOAD
          value: "true"
        - name: USER_CONFIG_PATH
          value: "/app/config/users.json"
        envFrom:
        - secretRef:
            name: aws-credentials
        volumeMounts:
        - name: config
          mountPath: /app/config
          readOnly: true
        - name: keys
          mountPath: /app/keys
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "1Gi"
            cpu: "1000m"
        livenessProbe:
          tcpSocket:
            port: 2222
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          tcpSocket:
            port: 2222
          initialDelaySeconds: 5
          periodSeconds: 5
      volumes:
      - name: config
        configMap:
          name: sftp-users-config
      - name: keys
        emptyDir: {}
```

### 4. Create Service (NodePort for SFTP)

```yaml
apiVersion: v1
kind: Service
metadata:
  name: sftp-to-s3
  namespace: sftp
spec:
  type: NodePort
  selector:
    app: sftp-to-s3
  ports:
  - port: 2222
    targetPort: 2222
    nodePort: 30222
    protocol: TCP
    name: sftp
```

### 5. Deploy

```bash
kubectl apply -f k8s/
kubectl rollout status deployment/sftp-to-s3 -n sftp
kubectl get pods -n sftp
```

---

## Google Cloud Run

Cloud Run doesn't support TCP connections directly. Use Cloud Run with a TCP proxy or use GCE instead.

### Alternative: Google Compute Engine

```bash
# Create instance
gcloud compute instances create-with-container sftp-to-s3 \
  --container-image=gcr.io/PROJECT_ID/sftp-to-s3:latest \
  --container-env=SFTP_PORT=2222,LOG_LEVEL=info \
  --container-mount-host-path=mount-path=/app/config,host-path=/etc/sftp,mode=ro \
  --tags=sftp-server \
  --zone=us-central1-a

# Create firewall rule
gcloud compute firewall-rules create allow-sftp \
  --allow=tcp:2222 \
  --target-tags=sftp-server \
  --source-ranges=0.0.0.0/0
```

---

## Azure Container Instances

```bash
# Create resource group
az group create --name sftp-rg --location eastus

# Create container instance
az container create \
  --resource-group sftp-rg \
  --name sftp-to-s3 \
  --image your-registry/sftp-to-s3:latest \
  --cpu 1 \
  --memory 1 \
  --ports 2222 \
  --environment-variables \
    SFTP_PORT=2222 \
    LOG_LEVEL=info \
    AWS_ACCESS_KEY_ID=$AWS_ACCESS_KEY_ID \
    AWS_SECRET_ACCESS_KEY=$AWS_SECRET_ACCESS_KEY \
  --ip-address Public \
  --protocol TCP
```

---

## DigitalOcean App Platform

Create `app.yaml`:

```yaml
name: sftp-to-s3
services:
- name: sftp
  github:
    repo: your-username/sftp-to-s3
    branch: main
    deploy_on_push: true
  dockerfile_path: docker/Dockerfile
  http_port: 2222
  instance_count: 2
  instance_size_slug: basic-xs
  envs:
  - key: SFTP_PORT
    value: "2222"
  - key: LOG_LEVEL
    value: "info"
  - key: AWS_ACCESS_KEY_ID
    value: YOUR_KEY
    type: SECRET
  - key: AWS_SECRET_ACCESS_KEY
    value: YOUR_SECRET
    type: SECRET
```

Deploy:

```bash
doctl apps create --spec app.yaml
```

---

## Traditional VM

### Ubuntu/Debian

```bash
# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Pull image
docker pull your-registry/sftp-to-s3:latest

# Create config directory
sudo mkdir -p /etc/sftp-to-s3/config
sudo mkdir -p /etc/sftp-to-s3/keys

# Create users config
sudo vim /etc/sftp-to-s3/config/users.json

# Create systemd service
sudo vim /etc/systemd/system/sftp-to-s3.service
```

`/etc/systemd/system/sftp-to-s3.service`:

```ini
[Unit]
Description=SFTP to S3 Proxy Server
After=docker.service
Requires=docker.service

[Service]
TimeoutStartSec=0
Restart=always
ExecStartPre=-/usr/bin/docker stop sftp-to-s3
ExecStartPre=-/usr/bin/docker rm sftp-to-s3
ExecStart=/usr/bin/docker run \
  --name sftp-to-s3 \
  -p 2222:2222 \
  -e AWS_ACCESS_KEY_ID=${AWS_ACCESS_KEY_ID} \
  -e AWS_SECRET_ACCESS_KEY=${AWS_SECRET_ACCESS_KEY} \
  -e LOG_LEVEL=info \
  -v /etc/sftp-to-s3/config:/app/config:ro \
  -v /etc/sftp-to-s3/keys:/app/keys \
  your-registry/sftp-to-s3:latest

[Install]
WantedBy=multi-user.target
```

Start service:

```bash
sudo systemctl daemon-reload
sudo systemctl enable sftp-to-s3
sudo systemctl start sftp-to-s3
sudo systemctl status sftp-to-s3
```

---

## Security Best Practices

### 1. Network Security

**AWS Security Group**:
```
Inbound Rules:
- Port 2222 (TCP) from specific IP ranges only
- NO 0.0.0.0/0 unless absolutely necessary

Outbound Rules:
- Port 443 (HTTPS) to AWS S3 endpoints
- Port 443 (HTTPS) to AWS Secrets Manager (if used)
```

**Kubernetes Network Policy**:
```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: sftp-network-policy
spec:
  podSelector:
    matchLabels:
      app: sftp-to-s3
  policyTypes:
  - Ingress
  - Egress
  ingress:
  - from:
    - ipBlock:
        cidr: 10.0.0.0/8  # Internal only
    ports:
    - protocol: TCP
      port: 2222
  egress:
  - to:
    - namespaceSelector: {}
    ports:
    - protocol: TCP
      port: 443  # HTTPS to S3
```

### 2. Secrets Management

**AWS Secrets Manager**:
```bash
# Store user config
aws secretsmanager create-secret \
  --name sftp-users-config \
  --secret-string file://config/users.json

# Update task definition to use secret
"secrets": [{
  "name": "USER_CONFIG",
  "valueFrom": "arn:aws:secretsmanager:region:account:secret:sftp-users-config"
}]
```

**Kubernetes Sealed Secrets**:
```bash
# Install sealed-secrets controller
kubectl apply -f https://github.com/bitnami-labs/sealed-secrets/releases/download/v0.18.0/controller.yaml

# Create sealed secret
kubeseal --format yaml < secret.yaml > sealed-secret.yaml
kubectl apply -f sealed-secret.yaml
```

### 3. IAM Roles (AWS)

Use IAM roles instead of access keys:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:ListBucket"
      ],
      "Resource": "arn:aws:s3:::my-bucket",
      "Condition": {
        "StringLike": {
          "s3:prefix": ["user1/*", "user2/*"]
        }
      }
    },
    {
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject",
        "s3:DeleteObject"
      ],
      "Resource": "arn:aws:s3:::my-bucket/*"
    }
  ]
}
```

### 4. S3 Bucket Policies

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyUnencryptedObjectUploads",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::my-bucket/*",
      "Condition": {
        "StringNotEquals": {
          "s3:x-amz-server-side-encryption": "AES256"
        }
      }
    },
    {
      "Sid": "AllowSSLRequestsOnly",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": [
        "arn:aws:s3:::my-bucket",
        "arn:aws:s3:::my-bucket/*"
      ],
      "Condition": {
        "Bool": {
          "aws:SecureTransport": "false"
        }
      }
    }
  ]
}
```

### 5. Monitoring & Alerts

**CloudWatch Alarms (AWS)**:
```bash
# Create CPU alarm
aws cloudwatch put-metric-alarm \
  --alarm-name sftp-high-cpu \
  --alarm-description "Alert when CPU exceeds 80%" \
  --metric-name CPUUtilization \
  --namespace AWS/ECS \
  --statistic Average \
  --period 300 \
  --threshold 80 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2
```

**Prometheus + Grafana (Kubernetes)**:
```yaml
apiVersion: v1
kind: ServiceMonitor
metadata:
  name: sftp-to-s3
spec:
  selector:
    matchLabels:
      app: sftp-to-s3
  endpoints:
  - port: metrics
    interval: 30s
```

---

## Load Balancing

### AWS Network Load Balancer

```bash
# Create target group
aws elbv2 create-target-group \
  --name sftp-tg \
  --protocol TCP \
  --port 2222 \
  --vpc-id vpc-12345 \
  --target-type ip

# Create load balancer
aws elbv2 create-load-balancer \
  --name sftp-nlb \
  --type network \
  --subnets subnet-12345 subnet-67890

# Create listener
aws elbv2 create-listener \
  --load-balancer-arn arn:aws:elasticloadbalancing:... \
  --protocol TCP \
  --port 2222 \
  --default-actions Type=forward,TargetGroupArn=arn:aws:elasticloadbalancing:...
```

---

## Backup & Disaster Recovery

### 1. Configuration Backup

```bash
# Backup to S3
aws s3 cp config/users.json s3://backup-bucket/sftp-config/$(date +%Y%m%d)/users.json

# Automated backup script
#!/bin/bash
DATE=$(date +%Y%m%d)
aws s3 cp /etc/sftp-to-s3/config/users.json \
  s3://backup-bucket/sftp-config/$DATE/users.json
```

### 2. SSH Keys Backup

```bash
# Backup host keys
tar -czf sftp-keys-backup.tar.gz /etc/sftp-to-s3/keys
aws s3 cp sftp-keys-backup.tar.gz s3://backup-bucket/sftp-keys/
```

### 3. Multi-Region Deployment

Deploy to multiple regions for disaster recovery:

```bash
# Primary: us-east-1
# Secondary: us-west-2

# Route53 health check + failover routing
aws route53change-resource-record-sets \
  --hosted-zone-id Z123456 \
  --change-batch file://failover-config.json
```

---

## Scaling Guidelines

### Horizontal Scaling

**Kubernetes HPA**:
```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: sftp-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: sftp-to-s3
  minReplicas: 2
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
```

### Vertical Scaling

Increase resources based on load:

- **Light**: 256MB RAM, 0.25 CPU
- **Medium**: 512MB RAM, 0.5 CPU
- **Heavy**: 1GB RAM, 1 CPU
- **Very Heavy**: 2GB RAM, 2 CPU

---

This deployment guide covers the major cloud platforms and deployment scenarios. Choose the option that best fits your infrastructure and requirements.
