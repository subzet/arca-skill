---
name: arca-invoicing
description: "Create and manage electronic invoices (factura electrónica) through ARCA (ex-AFIP) using @afipsdk/afip.js (TypeScript/JavaScript). Use when: (1) Generating invoices/facturas electrónicas, (2) Managing CAE/CAEA authorization codes, (3) Consulting invoice status or AFIP servers, (4) Working with PADRON data, (5) Any AFIP/ARCA web service operations including WSFE, WSFEv1, WSAA authentication, (6) Constatación de comprobantes y consulta de facturación histórica."
---

# ARCA Invoicing (@afipsdk/afip.js)

Electronic invoicing for Argentina's tax authority (ARCA, formerly AFIP) via the `@afipsdk/afip.js` JavaScript/TypeScript library.

## Setup

See [SETUP.md](SETUP.md) for complete configuration instructions.

### Quick Start

```bash
cd skills/arca-invoicing
npm install
npm run setup
```

## Configuration Directory

The skill uses `~/.arca/` for configuration:

```
~/.arca/
├── arca.key                    # Private key (chmod 600)
├── arca.crt                    # Certificate from ARCA
├── arca.csr                    # Certificate signing request
├── cuit.txt                    # Your CUIT
├── afipsdk_access_token.txt    # Access token from afipsdk.com (chmod 600)
├── puntos_de_venta.txt         # Enabled sales points
└── config.json                 # General configuration
```

**Note:** User data in `~/.arca/` is never committed to git.

## CLI Usage

### Basic Commands

```bash
# Show available commands
npm run cli

# List sales points
npm run cli -- puntos-venta

# Get last invoice number (PV 3, Factura C)
npm run cli -- ultimo 3 11

# Get invoice info (PV 3, Factura C, number 1)
npm run cli -- info 3 11 1

# List invoice types
npm run cli -- tipos

# Check ARCA server status
npm run cli -- status

# View current configuration
npm run cli -- config
```

### List Invoices (Constatación)

```bash
# List invoices in a range
npm run cli -- listar 3 11 1 100

# List last 50 invoices
npm run cli -- listar 3 11 1 50
```

### Calculate Billing by Period

```bash
# Calculate total billing for a date range
npm run cli -- facturacion 3 11 2025-01-01 2025-01-31

# For a specific quarter
npm run cli -- facturacion 3 11 2025-01-01 2025-03-31

# For a full year
npm run cli -- facturacion 3 11 2025-01-01 2025-12-31
```

This command shows:
- Total invoiced amount
- Total net amount
- Total IVA
- Number of invoices
- Detailed list of all invoices in the period

### Verify Invoice (Constatar Comprobante)

```bash
# Verify an invoice using the WSCDC service
npm run cli -- constatar 3 11 1 20250115 12100 60428000005029 20123456789
```

Parameters:
- `3`: Punto de Venta
- `11`: Tipo de Comprobante (11=Factura C)
- `1`: Número de Comprobante
- `20250115`: Fecha (YYYYMMDD)
- `12100`: Importe total en centavos ($121.00)
- `60428000005029`: CAE (Código de Autorización Electrónica)
- `20123456789`: CUIT del receptor

## TypeScript Usage

### Loading Configuration

```typescript
import { loadFullConfig, initAfip } from './lib.js';

// Load configuration from ~/.arca
const config = loadFullConfig();

// Initialize Afip SDK
const afip = await initAfip();
```

### Get Last Invoice Number

```typescript
const afip = await initAfip();

const lastVoucher = await afip.ElectronicBilling.getLastVoucher(
  3,   // Sales point
  11   // Invoice type (11=Factura C)
);
console.log('Last invoice:', lastVoucher);
```

### Get Invoice Info

```typescript
const info = await afip.ElectronicBilling.getVoucherInfo(
  1,   // Invoice number
  3,   // Sales point
  11   // Invoice type (Factura C)
);
console.log('Invoice date:', info.CbteFch);
console.log('Total:', info.ImpTotal);
console.log('CAE:', info.CodAutorizacion);
```

### Calculate Billing for a Period

```typescript
import { calcularFacturacionPeriodo } from './constatacion.js';

const afip = await initAfip();
const resumen = await calcularFacturacionPeriodo(
  afip,
  3,              // Punto de Venta
  11,             // Tipo Comprobante (Factura C)
  '2025-01-01',   // Fecha desde
  '2025-01-31'    // Fecha hasta
);

console.log('Total facturado:', resumen.totalFacturado);
console.log('Total neto:', resumen.totalNeto);
console.log('Total IVA:', resumen.totalIVA);
console.log('Cantidad de comprobantes:', resumen.cantidadComprobantes);

// List all invoices
resumen.comprobantes.forEach(c => {
  console.log(`${c.numero}: ${c.fecha} - $${c.total}`);
});
```

### List Invoices in a Range

```typescript
import { listarComprobantesRango } from './constatacion.js';

const afip = await initAfip();
const comprobantes = await listarComprobantesRango(
  afip,
  3,    // Punto de Venta
  11,   // Tipo Comprobante
  1,    // Desde
  100   // Hasta
);

comprobantes.forEach(c => {
  console.log(`${c.numero} - ${c.fecha} - $${c.total} - CAE: ${c.cae}`);
});
```

### Verify Invoice (Constatación)

```typescript
import { constatarComprobante } from './constatacion.js';

const afip = await initAfip();

const resultado = await constatarComprobante(
  afip,
  3,                // Punto de Venta
  11,               // Tipo Comprobante
  1,                // Número
  '20250115',       // Fecha
  121.00,           // Importe total
  '60428000005029', // CAE
  '20123456789'     // CUIT Receptor
);

console.log('Resultado:', resultado);
```

### Get Sales Points

```typescript
const salesPoints = await afip.ElectronicBilling.getSalesPoints();
salesPoints.forEach(pv => {
  console.log(`PV: ${pv.Nro}, Type: ${pv.EmisionTipo}`);
});
```

### Create Invoice (Factura C)

```typescript
import { loadFullConfig, initAfip } from './lib.js';

const config = loadFullConfig();
const afip = await initAfip();

// Get current date
const date = new Date().toISOString().split('T')[0].replace(/-/g, '');

// Get last invoice number
const lastVoucher = await afip.ElectronicBilling.getLastVoucher(3, 11);

// Invoice data
const invoice = {
  CantReg: 1,
  PtoVta: 3,            // Sales point
  CbteTipo: 11,         // Factura C
  Concepto: 1,          // 1=Productos, 2=Servicios, 3=Prod+Serv
  DocTipo: 80,          // 80=CUIT
  DocNro: 20111111112,  // Client CUIT
  CbteDesde: lastVoucher + 1,
  CbteHasta: lastVoucher + 1,
  CbteFch: parseInt(date),
  ImpTotal: 121.00,
  ImpTotConc: 0,
  ImpNeto: 100.00,
  ImpOpEx: 0,
  ImpIVA: 21.00,
  ImpTrib: 0,
  MonId: 'PES',
  MonCotiz: 1,
  Iva: [
    {
      Id: 5,            // 5=21% IVA
      BaseImp: 100.00,
      Importe: 21.00
    }
  ]
};

const result = await afip.ElectronicBilling.createVoucher(invoice);
console.log('CAE:', result.CAE);
console.log('Expiration:', result.CAEFchVto);
console.log('Result:', result.Resultado);  // A=Approved, R=Rejected
```

## Invoice Types (CbteTipo)

| Code | Description |
|------|-------------|
| 1 | Factura A |
| 2 | Nota de Débito A |
| 3 | Nota de Crédito A |
| 6 | Factura B |
| 7 | Nota de Débito B |
| 8 | Nota de Crédito B |
| 11 | Factura C |
| 12 | Nota de Débito C |
| 13 | Nota de Crédito C |
| 51 | Factura M |
| 52 | Nota de Débito M |
| 53 | Nota de Crédito M |

## Document Types (DocTipo)

| Code | Description |
|------|-------------|
| 80 | CUIT |
| 86 | CUIL |
| 87 | CDI |
| 89 | LE (Libreta Enrolamiento) |
| 90 | LC (Libreta Cívica) |
| 91 | CI en el exterior |
| 94 | Pasaporte |
| 96 | DNI |
| 99 | Consumidor Final |

## Concept Types (Concepto)

| Code | Description |
|------|-------------|
| 1 | Productos |
| 2 | Servicios |
| 3 | Productos y Servicios |

## IVA Types (Iva.Id)

| Code | Rate |
|------|------|
| 3 | 0% |
| 4 | 10.5% |
| 5 | 21% |
| 6 | 27% |
| 8 | 5% |
| 9 | 2.5% |

## Common Workflows

### Service Invoice (with period)

```typescript
const serviceInvoice = {
  ...invoice,
  Concepto: 2,
  FchServDesde: 20260101,
  FchServHasta: 20260131,
  FchVtoPago: 20260210
};
```

### Credit Note (Nota de Crédito)

```typescript
const creditNote = {
  ...invoice,
  CbteTipo: 13,  // Nota de Crédito C
  CbtesAsoc: [
    {
      Tipo: 11,
      PtoVta: 3,
      Nro: 15,
      Cuit: config.CUIT
    }
  ]
};
```

### Monthly Billing Report

```typescript
import { calcularFacturacionPeriodo } from './constatacion.js';

const afip = await initAfip();

// Get last 3 months billing
const months = [
  { name: 'Enero', desde: '2025-01-01', hasta: '2025-01-31' },
  { name: 'Febrero', desde: '2025-02-01', hasta: '2025-02-28' },
  { name: 'Marzo', desde: '2025-03-01', hasta: '2025-03-31' }
];

for (const month of months) {
  const resumen = await calcularFacturacionPeriodo(
    afip, 3, 11, month.desde, month.hasta
  );
  console.log(`${month.name}: ${resumen.totalFacturado} (${resumen.cantidadComprobantes} facturas)`);
}
```

## PADRON - Taxpayer Information

```typescript
const taxpayer = await afip.RegisterInscriptionProof.getTaxpayerDetails(20111111112);
console.log(taxpayer.datosGenerales.razonSocial);
console.log(taxpayer.datosGenerales.estadoClave);
```

## Server Status

```typescript
const status = await afip.ElectronicBilling.getServerStatus();
// { AppServer: 'OK', DbServer: 'OK', AuthServer: 'OK' }
```

## References

- **Setup Guide**: [SETUP.md](SETUP.md)
- **AFIP SDK Docs**: https://docs.afipsdk.com
- **ARCA Portal**: https://portal.arca.gob.ar/
- **GitHub Repository**: https://github.com/AfipSDK/afip.js
- **WSCDC Manual**: https://www.afip.gob.ar/ws/WSCDCV1/WSCDC_manual_desarrollador_v.2.pdf
