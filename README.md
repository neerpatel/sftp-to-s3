<a id="readme-top"></a>

<!-- PROJECT SHIELDS -->
<!--
*** I'm using markdown "reference style" links for readability.
*** Reference links are enclosed in brackets [ ] instead of parentheses ( ).
*** See the bottom of this document for the declaration of the reference variables
*** for contributors-url, forks-url, etc. This is an optional, concise syntax you may use.
*** https://www.markdownguide.org/basic-syntax/#reference-style-links
-->


<!-- PROJECT LOGO -->
<br />
<div align="center">
  <a href="https://github.com/neerpatel/sftp-to-s3">
    <img src="images/logo.png" alt="Logo" width="80" height="80">
  </a>

<h3 align="center">SFTP-to-S3 Proxy Server</h3>

<div align="center">

[![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![AWS S3](https://img.shields.io/badge/AWS%20S3-FF9900?style=for-the-badge&logo=amazons3&logoColor=white)](https://aws.amazon.com/s3/)
[![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)

[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg?style=flat-square)](LICENSE)
[![Stars](https://img.shields.io/github/stars/neerpatel/upsapi?style=flat-square)](https://github.com/neerpatel/upsapi/stargazers)
[![Issues](https://img.shields.io/github/issues/neerpatel/upsapi?style=flat-square)](https://github.com/neerpatel/upsapi/issues)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square)](CONTRIBUTING.md)

</div>
  <p align="center">
    A containerized SFTP server that proxies file operations to AWS S3, providing authentication, multi-user support, and structured logging.
    <br />
    <a href="https://github.com/neerpatel/sftp-to-s3"><strong>Explore the docs »</strong></a>
    <br />
    <br />
    <a href="https://github.com/neerpatel/sftp-to-s3">View Demo</a>
    ·
    <a href="https://github.com/neerpatel/sftp-to-s3/issues/new?labels=bug&template=bug-report---.md">Report Bug</a>
    ·
    <a href="https://github.com/neerpatel/sftp-to-s3/issues/new?labels=enhancement&template=feature-request---.md">Request Feature</a>
  </p>
</div>

<!-- TABLE OF CONTENTS -->
<details>
  <summary>Table of Contents</summary>
  <ol>
    <li>
      <a href="#about-the-project">About The Project</a>
      <ul>
        <li><a href="#built-with">Built With</a></li>
      </ul>
    </li>
    <li>
      <a href="#getting-started">Getting Started</a>
      <ul>
        <li><a href="#prerequisites">Prerequisites</a></li>
        <li><a href="#installation">Installation</a></li>
      </ul>
    </li>
    <li><a href="#usage">Usage</a></li>
    <li><a href="#roadmap">Roadmap</a></li>
    <li><a href="#contributing">Contributing</a></li>
    <li><a href="#license">License</a></li>
    <li><a href="#contact">Contact</a></li>
  </ol>
</details>

<!-- ABOUT THE PROJECT -->
## About The Project

A containerized SFTP server that proxies all file operations to AWS S3. This project provides a seamless SFTP interface for S3 storage, supporting multiple users with isolated namespaces, flexible authentication methods, and comprehensive logging.

**Key Features:**
- ✅ Standard SFTP protocol support
- ✅ AWS S3 backend for all file storage
- ✅ Multi-user support with isolated S3 namespaces
- ✅ Flexible authentication (password, SSH key, or both)
- ✅ Structured JSON logging for log aggregation
- ✅ Interactive CLI tools for configuration and setup
- ✅ Production-ready Docker container
- ✅ Streaming I/O for large files
- ✅ Connection pooling and performance optimization

<p align="right">(<a href="#readme-top">back to top</a>)</p>

### Built With

* [![Node.js][Node.js]][Node-url]
* [![TypeScript][TypeScript]][TypeScript-url]
* [![AWS S3][AWS]][AWS-url]
* [![Docker][Docker]][Docker-url]

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- GETTING STARTED -->
## Getting Started

To get a local copy up and running, follow these simple steps.

### Prerequisites

You'll need the following installed:
* Node.js (v16.14 or later)
* npm
  ```sh
  npm install npm@latest -g
  ```
* Docker (optional, for containerized deployment)
* AWS S3 bucket and credentials

### Installation

1. Clone the repository
   ```sh
   git clone https://github.com/neerpatel/sftp-to-s3.git
   cd sftp-to-s3
   ```

2. Install dependencies
   ```sh
   npm install
   ```

3. Generate configuration
   ```sh
   npm run generate-config
   ```
   This interactive tool will help you:
   - Add users
   - Choose authentication methods
   - Hash passwords automatically
   - Configure S3 buckets and permissions

4. Validate your configuration
   ```sh
   npm run validate-config
   ```

5. Set up environment variables
   ```bash
   export AWS_ACCESS_KEY_ID=your_access_key
   export AWS_SECRET_ACCESS_KEY=your_secret_key
   export AWS_REGION=us-east-1
   export SFTP_PORT=2222
   export LOG_LEVEL=info
   ```

6. Start the server
   ```sh
   npm run dev
   ```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- USAGE EXAMPLES -->
## Usage

### Connect via SFTP

```bash
# Using password authentication
sftp -P 2222 username@localhost

# Using SSH key authentication
sftp -P 2222 -i /path/to/private/key username@localhost
```

### CLI Tools

**Generate Configuration:**
```bash
npm run generate-config
npm run generate-config -- --template  # Create template
```

**Validate Configuration:**
```bash
npm run validate-config
npm run validate-config -- --config=./path/to/users.json
```

**Hash Password:**
```bash
npm run hash-password
```

### Configuration Format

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

### Docker Deployment

**Build the image:**
```bash
docker build -t sftp-to-s3:latest -f docker/Dockerfile .
```

**Run with Docker Compose:**
```bash
docker-compose up -d
```

**Docker Compose Example:**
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

_For more examples, please refer to the [Documentation](https://github.com/neerpatel/sftp-to-s3)_

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- ROADMAP -->
## Roadmap

- [x] Basic SFTP server
- [x] S3 backend integration
- [x] Multi-user support
- [x] Password and SSH key authentication
- [x] Configuration CLI tools
- [x] Docker support
- [ ] Web UI for user management
- [ ] Advanced permission system (per-directory)
- [ ] Audit logging with compliance features
- [ ] Bandwidth throttling
- [ ] Quota management

See the [open issues](https://github.com/neerpatel/sftp-to-s3/issues) for a full list of proposed features and known issues.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- CONTRIBUTING -->
## Contributing

Contributions are what make the open source community such an amazing place to learn, inspire, and create. Any contributions you make are **greatly appreciated**.

If you have a suggestion that would improve this, please fork the repo and create a pull request. You can also simply open an issue with the tag "enhancement".
Don't forget to give the project a star! Thanks again!

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- LICENSE -->
## License

Distributed under the MIT License. See `LICENSE` for more information.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- CONTACT -->
## Contact

Project Link: [https://github.com/neerpatel/sftp-to-s3](https://github.com/neerpatel/sftp-to-s3)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- MARKDOWN LINKS & IMAGES -->
<!-- https://www.markdownguide.org/basic-syntax/#reference-style-links -->
[contributors-shield]: https://img.shields.io/github/contributors/neerpatel/sftp-to-s3.svg?style=for-the-badge
[contributors-url]: https://github.com/neerpatel/sftp-to-s3/graphs/contributors
[forks-shield]: https://img.shields.io/github/forks/neerpatel/sftp-to-s3.svg?style=for-the-badge
[forks-url]: https://github.com/neerpatel/sftp-to-s3/network/members
[stars-shield]: https://img.shields.io/github/stars/neerpatel/sftp-to-s3.svg?style=for-the-badge
[stars-url]: https://github.com/neerpatel/sftp-to-s3/stargazers
[issues-shield]: https://img.shields.io/github/issues/neerpatel/sftp-to-s3.svg?style=for-the-badge
[issues-url]: https://github.com/neerpatel/sftp-to-s3/issues
[license-shield]: https://img.shields.io/github/license/neerpatel/sftp-to-s3.svg?style=for-the-badge
[license-url]: https://github.com/neerpatel/sftp-to-s3/blob/master/LICENSE
[Node.js]: https://img.shields.io/badge/node.js-000000?style=for-the-badge&logo=nodedotjs&logoColor=white
[Node-url]: https://nodejs.org/
[TypeScript]: https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white
[TypeScript-url]: https://www.typescriptlang.org/
[AWS]: https://img.shields.io/badge/AWS%20S3-FF9900?style=for-the-badge&logo=amazons3&logoColor=white
[AWS-url]: https://aws.amazon.com/s3/
[Docker]: https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white
[Docker-url]: https://www.docker.com/
