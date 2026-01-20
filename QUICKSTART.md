# Quick Start Guide

Get your SFTP-to-S3 proxy server running in minutes!

## Prerequisites

- Node.js 20+ (for local development)
- Docker & Docker Compose (for containerized deployment)
- AWS Account with S3 bucket
- AWS credentials (access key ID and secret access key)

## Option 1: Local Development

### 1. Install Dependencies

```bash
npm install
```

### 2. Create Configuration

**Interactive (Recommended):**
```bash
npm run generate-config
```

**Manual:**
```bash
cp config/users.json.example config/users.json
# Edit config/users.json with your users
```

### 3. Hash Passwords

If using password authentication:

```bash
npm run hash-password
# Enter your password when prompted
# Copy the generated hash to config/users.json
```

### 4. Validate Configuration

```bash
npm run validate-config
```

### 5. Set Environment Variables

```bash
cp .env.example .env
# Edit .env with your AWS credentials
```

Example `.env`:
```bash
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
AWS_REGION=us-east-1
LOG_LEVEL=info
```

### 6. Start Server

```bash
npm run dev
```

### 7. Connect with SFTP Client

```bash
sftp -P 2222 user1@localhost
```

## Option 2: Docker Deployment

### 1. Create Configuration

```bash
npm install  # Only needed for CLI tools
npm run generate-config
npm run validate-config
```

### 2. Create .env File

```bash
# Create .env in project root
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
AWS_REGION=us-east-1
LOG_LEVEL=info
```

### 3. Build and Start Container

```bash
cd docker
docker-compose up -d
```

### 4. Check Logs

```bash
docker-compose logs -f
```

### 5. Connect with SFTP Client

```bash
sftp -P 2222 user1@your-server-ip
```

## Option 3: Production Docker Deployment

### 1. Build Production Image

```bash
docker build -t sftp-to-s3:latest -f docker/Dockerfile .
```

### 2. Run Container

```bash
docker run -d \
  --name sftp-to-s3 \
  -p 2222:2222 \
  -e AWS_ACCESS_KEY_ID=your_access_key \
  -e AWS_SECRET_ACCESS_KEY=your_secret_key \
  -e AWS_REGION=us-east-1 \
  -e LOG_LEVEL=info \
  -v $(pwd)/config:/app/config:ro \
  -v sftp-keys:/app/keys \
  --restart unless-stopped \
  sftp-to-s3:latest
```

### 3. View Logs

```bash
docker logs -f sftp-to-s3
```

## Testing Your Setup

### 1. Basic Connection Test

```bash
sftp -P 2222 user1@localhost
```

### 2. Upload a File

```bash
echo "Hello S3!" > test.txt
sftp -P 2222 user1@localhost <<EOF
put test.txt
ls
bye
EOF
```

### 3. Verify in S3

```bash
aws s3 ls s3://your-bucket/user1/
```

## Common Configuration Examples

### Password-Only User

```json
{
  "username": "simpleuser",
  "authMethod": "password",
  "password": "$2b$10$...",
  "s3": {
    "bucket": "my-bucket",
    "prefix": "uploads",
    "region": "us-east-1"
  },
  "permissions": {
    "allowRead": true,
    "allowWrite": true,
    "allowDelete": false
  }
}
```

### SSH Key-Only User

```json
{
  "username": "keyuser",
  "authMethod": "publickey",
  "publicKeys": [
    "ssh-rsa AAAAB3NzaC1yc2EA... user@host"
  ],
  "s3": {
    "bucket": "secure-bucket",
    "prefix": "keyuser",
    "region": "eu-west-1"
  },
  "permissions": {
    "allowRead": true,
    "allowWrite": true,
    "allowDelete": true
  }
}
```

### Read-Only User

```json
{
  "username": "readonly",
  "authMethod": "password",
  "password": "$2b$10$...",
  "s3": {
    "bucket": "public-files",
    "prefix": "downloads",
    "region": "us-east-1"
  },
  "permissions": {
    "allowRead": true,
    "allowWrite": false,
    "allowDelete": false
  }
}
```

## Troubleshooting

### Connection Refused

- Check if server is running: `docker ps` or check dev server logs
- Verify port 2222 is not blocked by firewall
- Ensure you're connecting to the correct host

### Authentication Failed

- Verify password hash is correct (use `npm run hash-password`)
- For SSH keys, ensure public key format is correct
- Check logs for authentication errors: `docker-compose logs -f`
- Verify username exists in config

### Permission Denied

- Check user permissions in config (allowRead, allowWrite, allowDelete)
- Verify AWS credentials have S3 access
- Check S3 bucket policy allows the operations

### Files Not Appearing in S3

- Verify S3 bucket name is correct
- Check AWS region matches
- Ensure AWS credentials are valid
- Look at S3 prefix - files will be under bucket/prefix/

### Configuration Validation Errors

```bash
npm run validate-config
```

This will show exactly what's wrong with your configuration.

## Next Steps

- Read the full [README.md](README.md) for detailed documentation
- Set up monitoring and logging
- Configure automatic backups
- Set up SSL/TLS termination (use a reverse proxy)
- Implement rate limiting at infrastructure level

## Support

For issues and questions:
- Check logs: `docker-compose logs -f` or `npm run dev`
- Validate config: `npm run validate-config`
- Review [README.md](README.md) for detailed documentation
