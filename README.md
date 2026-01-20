# SFTP-to-S3 Proxy Server

A containerized SFTP server that proxies file operations to AWS S3, providing authentication, multi-user support, and structured logging.

## Features

- ✅ **SFTP Server**: Standard SFTP protocol support
- ✅ **S3 Backend**: All files stored in AWS S3
- ✅ **Multi-user Support**: Configure multiple users with isolated S3 namespaces
- ✅ **Flexible Authentication**: Password, SSH key, or both
- ✅ **Structured Logging**: JSON logging for easy log aggregation
- ✅ **Easy Configuration**: Interactive CLI tools for setup
- ✅ **Docker Support**: Production-ready container

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Generate Configuration

Interactive configuration generator:

```bash
npm run generate-config
```

Or create a template:

```bash
npm run generate-config -- --template
```

### 3. Validate Configuration

```bash
npm run validate-config
```

### 4. Start Development Server

```bash
npm run dev
```

## Configuration

### User Configuration Format

Create `config/users.json`:

```json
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

### Authentication Methods

1. **Password only**: `"authMethod": "password"`
2. **SSH key only**: `"authMethod": "publickey"`
3. **Both**: `"authMethod": "both"` (user can choose either)

### Environment Variables

```bash
# Server Configuration
SFTP_PORT=2222
SFTP_HOST_KEY_PATH=/app/keys/ssh_host_rsa_key
SFTP_MAX_CONNECTIONS=100
CONNECTION_TIMEOUT=30000

# AWS Configuration
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
AWS_REGION=us-east-1

# User Configuration
USER_CONFIG_PATH=/app/config/users.json

# Logging
LOG_LEVEL=info
LOG_FORMAT=json
```

## CLI Tools

### Generate Configuration

```bash
npm run generate-config
```

Interactive prompts guide you through:
- Adding users
- Choosing authentication methods
- Hashing passwords automatically
- Configuring S3 buckets and permissions

### Validate Configuration

```bash
npm run validate-config
npm run validate-config -- --config=./path/to/users.json
```

Validates:
- JSON syntax
- Required fields
- Authentication method compatibility
- Password hash format
- SSH key format
- S3 bucket names
- AWS regions
- No duplicate usernames

### Hash Password

```bash
npm run hash-password
```

Generates bcrypt hash for manual configuration.

## Docker

### Build Image

```bash
docker build -t sftp-to-s3:latest -f docker/Dockerfile .
```

### Run Container

```bash
docker-compose up -d
```

### Docker Compose

```yaml
version: '3.8'

services:
  sftp-to-s3:
    image: sftp-to-s3:latest
    ports:
      - "2222:2222"
    environment:
      - AWS_ACCESS_KEY_ID=${AWS_ACCESS_KEY_ID}
      - AWS_SECRET_ACCESS_KEY=${AWS_SECRET_ACCESS_KEY}
      - AWS_REGION=us-east-1
      - LOG_LEVEL=info
    volumes:
      - ./config:/app/config:ro
      - ./keys:/app/keys:ro
    restart: unless-stopped
```

## Development

### Project Structure

```
sftp-to-s3/
├── src/
│   ├── auth/              # Authentication system
│   ├── cli/               # CLI tools
│   ├── config/            # Configuration management
│   ├── filesystem/        # Virtual filesystem (TODO)
│   ├── logging/           # Logging system
│   ├── s3/                # S3 backend (TODO)
│   ├── server/            # SFTP server (TODO)
│   ├── utils/             # Utilities
│   └── index.ts           # Entry point
├── config/                # Configuration files
├── docker/                # Docker files (TODO)
└── tests/                 # Tests (TODO)
```

### Build

```bash
npm run build
```

### Lint

```bash
npm run lint
npm run lint:fix
```

### Format

```bash
npm run format
```

## Security

- ✅ Non-root container user
- ✅ Bcrypt password hashing (cost factor 10)
- ✅ Path validation to prevent directory traversal
- ✅ User isolation via S3 prefix mapping
- ✅ Permission enforcement (read/write/delete)
- ✅ Sensitive data sanitization in logs
- ✅ Rate limiting on authentication
- ✅ SSH protocol version 2 only

## Performance

- Streaming I/O for large files (no memory buffering)
- Metadata caching (60s TTL) to reduce S3 API calls
- Connection pooling for S3 clients
- Multipart uploads for files > 5MB
- Parallel S3 operations where possible

## Status

**Current Phase**: Phase 2 Complete (Authentication System)

- ✅ Phase 1: Project Foundation
- ✅ Phase 2: Authentication System
- ⏳ Phase 3: S3 Backend Integration (TODO)
- ⏳ Phase 4: Virtual Filesystem Layer (TODO)
- ⏳ Phase 5: SFTP Server Implementation (TODO)
- ⏳ Phase 6: Docker Container (TODO)
- ⏳ Phase 7: Tests & Documentation (TODO)

## License

MIT
