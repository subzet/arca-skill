# ARCA Invoicing Setup Guide

Complete guide to configure electronic invoicing with ARCA (ex-AFIP) using Afip SDK.

## Prerequisites

- Node.js 18+
- Clave Fiscal Nivel 3
- OpenSSL installed

## Quick Setup

```bash
cd skills/arca-invoicing
npm install
npm run setup
```

The setup script will:
1. Ask for environment (production or homologation)
2. Ask for your CUIT and company name
3. Generate OpenSSL key and CSR
4. Save configuration to `~/.arca/`

## Manual Setup Steps

### 1. Generate Certificate with Setup Script

```bash
npm run setup
```

You'll be asked for:
- **Environment**: Production or Homologation (testing)
- **CUIT**: Your 11-digit tax ID
- **Company Name**: Your business name
- **Certificate Name**: A friendly name (default: `arca-cli`)

The script will generate:
- `~/.arca/arca.key` - Private key (chmod 600)
- `~/.arca/arca.csr` - Certificate signing request

### 2. Create Certificate in ARCA

1. Go to https://portal.arca.gob.ar/
2. Login with **Clave Fiscal Nivel 3**
3. Navigate to **"Administrador de Certificados Digitales"**
4. Click **"Nuevo Certificado"**
5. Enter the certificate name you chose
6. Copy the content of `~/.arca/arca.csr` and paste it in the form
7. Submit and wait for approval

**Note:** Certificate propagation can take from minutes to 24-48 hours.

### 3. Download Certificate

Once approved:
1. Download the certificate
2. Save it as `~/.arca/arca.crt`

### 4. Authorize Web Service

1. Go to **"Administrador de Relaciones de Clave Fiscal"**
2. Click **"Nueva Relación"**
3. Search for **"ARCA > Web Services"**
4. Select **"Factura Electrónica"** (wsfe)
5. Choose your certificate
6. Confirm the relationship

### 5. Get Access Token

1. Go to https://app.afipsdk.com
2. Create a free account
3. Generate an access token
4. Run `npm run setup` again to add the token, or create:
   ```bash
   echo "YOUR_TOKEN" > ~/.arca/afipsdk_access_token.txt
   chmod 600 ~/.arca/afipsdk_access_token.txt
   ```

### 6. Configure Sales Point

1. Go to **"ABM Puntos de Venta"**
2. Create a new sales point for electronic invoicing
3. Associate it with the wsfe web service
4. Run `npm run puntos-venta` to verify and save the list

## Verify Setup

```bash
npm run test-auth
```

Expected output:
```
=== Test de autenticación WSAA ===
CUIT: 20391600598
...
✅ AUTENTICACIÓN EXITOSA
✅ Puntos de venta encontrados: 1
✅ Última factura C: 0
```

## Configuration Files

After setup, `~/.arca/` will contain:

```
~/.arca/
├── arca.key                    # Private key (chmod 600)
├── arca.crt                    # Certificate from ARCA
├── arca.csr                    # CSR (can be deleted after cert issued)
├── cuit.txt                    # Your CUIT
├── afipsdk_access_token.txt    # Token (chmod 600)
├── puntos_de_venta.txt         # Enabled sales points
└── config.json                 # General configuration
```

## Environment Selection

During setup you choose:

- **Production** (`production: true`)
  - Real invoices
  - Real CAE numbers
  - Connects to real ARCA servers

- **Homologation** (`production: false`)
  - Test invoices
  - Test CAE numbers
  - Connects to testing servers
  - Use for development/testing

To change later, run `npm run setup` again.

## Troubleshooting

| Error | Solution |
|-------|----------|
| `401 Unauthorized` | Certificate not propagated yet. Wait 24-48h or verify it's active in ARCA |
| `11002 El punto de venta no se encuentra habilitado` | Sales point not associated with wsfe. Check step 6 |
| `602 Sin Resultados` | No sales points found. Create one in ARCA |
| `certificado no es válido` | Wrong certificate format. Ensure it's PEM format |

## Next Steps

- List invoices: `npm run facturas-c`
- List sales points: `npm run puntos-venta`
- See [SKILL.md](SKILL.md) for API usage examples
