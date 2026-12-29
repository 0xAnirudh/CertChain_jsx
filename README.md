<div align="center">

<img src="frontend/public/brand/wordmark.png" alt="Certichain" width="240" />

### Blockchain certificate issuance and verification

Certichain lets administrators issue academic certificates and lets anyone verify their authenticity using a certificate hash or QR code.

</div>

## Features

- Public certificate verification without an account
- Admin workspace for issuing and managing certificates
- Custom blockchain using SHA-256 hashing and proof-of-work
- MongoDB-backed storage for blocks and admin sessions
- QR codes and shareable verification links for new and existing certificates
- Chain explorer with block details, chain integrity validation and certificate deletion
- Responsive interface with consistent branding and typography

## How it works

Each issued certificate is stored in a block containing its credential data, timestamp, nonce, SHA-256 hash and the previous block's hash. The backend validates the chain before issuance and verification.

1. An administrator signs in and enters the certificate details.
2. The backend mines a block and stores it in MongoDB.
3. The administrator can copy the verification link or download its QR code.
4. Anyone can scan the QR code with their phone camera or enter the certificate hash on the public verification page.
5. The backend checks the chain's integrity and whether the certificate exists.

The public verification result includes a downloadable QR code and copyable verification link. The chain explorer also allows administrators to retrieve QR codes for certificates that have already been issued.

> Certichain is a centrally administered blockchain project. Hash linking makes tampering detectable, but administrators can explicitly delete certificate blocks. Deletion rebuilds subsequent hashes and invalidates their previous verification links.

## Tech stack

| Area | Technology |
|---|---|
| Frontend | React, Vite, CSS, Outfit |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose |
| Blockchain | SHA-256, Node.js crypto, proof-of-work |
| QR codes | qrcode |
| Authentication | Admin sessions stored in MongoDB |

## Project structure

```text
CertChain_jsx/
├── backend/
│   ├── blockchain.js          # Blockchain and proof-of-work
│   ├── db.js                  # MongoDB connection
│   ├── models/                # Blocks and admin sessions
│   ├── routes/certificates.js # Auth, issuance, verification and chain API
│   └── server.js              # Express server
├── frontend/
│   ├── public/brand/          # Logo variants and favicon
│   ├── src/
│   │   ├── components/        # Public and admin UI
│   │   ├── hooks/             # Authentication and chain state
│   │   ├── lib/               # API client
│   │   └── styles/            # Shared design system
│   └── index.html
└── package.json
```

## Getting started

### Prerequisites

- Node.js 20.19 or newer (a current LTS release is recommended)
- npm
- A MongoDB database

### Installation

```bash
git clone https://github.com/0xAnirudh/CertChain_jsx.git
cd CertChain_jsx

npm install
npm --prefix backend install
npm --prefix frontend install

cp backend/.env.example backend/.env
```

Set your MongoDB connection string and admin credentials in `backend/.env`:

```dotenv
PORT=3001
MONGODB_URI=your_mongodb_connection_string
ADMIN_USERNAME=your_admin_username
ADMIN_PASSWORD=your_admin_password
# Optional: URL used in QR codes when deployed
# PUBLIC_BASE_URL=https://your-domain.com
```

Keep the environment file private. Do not commit credentials or database connection strings.

### Run locally

```bash
npm run dev
```

- Frontend: http://localhost:3000
- Backend: http://localhost:3001
- Public verification: `/`
- Admin sign-in: `/admin/sign-in`
- Issue certificate: `/admin/issue`
- Chain explorer: `/admin/explorer`

Vite proxies API requests to the backend during development. If the frontend is hosted separately, set `VITE_API_BASE_URL` to your backend URL. Set `PUBLIC_BASE_URL` to a reachable website address for QR codes that will be scanned from another device; localhost links only work on the device serving the application.

To build the frontend for production:

```bash
npm --prefix frontend run build
```

## API

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/status` | Session check |
| POST | `/api/auth/logout` | Admin session |
| POST | `/api/issue` | Admin |
| GET | `/api/verify/:hash` | Public |
| GET | `/api/chain` | Admin |
| GET | `/api/chain/validate` | Admin |
| GET | `/api/chain/:hash/qr` | Admin |
| DELETE | `/api/chain/:hash` | Admin |
| GET | `/api/health` | Public |

Authenticated requests use the admin session token in the `x-admin-token` header.

Example issuance request:

```json
{
  "studentName": "Anirudh Chourey",
  "course": "Information Technology",
  "issuer": "PUSSGRC",
  "date": "2026-05-01",
  "grade": "Pass"
}
```

The issuance response contains the certificate, block hash, verification URL and a PNG QR code. The public verification endpoint returns the certificate details, chain integrity status, verification link and QR code for valid certificates.

## Future improvements

- Support multiple issuing organizations and role-based access
- Certificate delivery by email
- Automated tests for the blockchain and API
- Deployment documentation

## Author

**Anirudh Chourey** · [GitHub](https://github.com/0xAnirudh) · [LinkedIn](https://www.linkedin.com/in/8055anirudh/)
