# @afipsdk/afip.js API Reference

## Installation

```bash
npm install @afipsdk/afip.js
```

## Afip Class

### Constructor

```javascript
const Afip = require('@afipsdk/afip.js');

const afip = new Afip({
  CUIT: 20111111111,              // Required: Your CUIT (11 digits)
  cert: '-----BEGIN CERTIFICATE...', // Required: Certificate content (PEM)
  key: '-----BEGIN PRIVATE KEY...',  // Required: Private key content (PEM)
  production: false,              // Optional: Environment (default: false)
  access_token: 'token'           // Optional: For managed auth
});
```

### Options

| Option | Type | Required | Description |
|--------|------|----------|-------------|
| CUIT | number | Yes | Your CUIT (11 digits, no hyphens) |
| cert | string | Yes* | Certificate content in PEM format |
| key | string | Yes* | Private key content in PEM format |
| production | boolean | No | Production environment (default: false) |
| access_token | string | No | Token for AfipSDK managed auth |

*cert/key can be omitted if using access_token for managed authentication

### Loading Certificates from Files

```javascript
const fs = require('fs');

const afip = new Afip({
  CUIT: 20111111111,
  cert: fs.readFileSync('/home/manuel/.afip/certs/cert.crt', 'utf8'),
  key: fs.readFileSync('/home/manuel/.afip/certs/private.key', 'utf8'),
  production: true
});
```

## ElectronicBilling (WSFEv1)

### Methods

#### `createVoucher(data: object): Promise<object>`
Authorize a new invoice. Returns CAE and expiration date.

```javascript
const result = await afip.ElectronicBilling.createVoucher({
  CantReg: 1,
  PtoVta: 1,
  CbteTipo: 6,
  Concepto: 1,
  DocTipo: 80,
  DocNro: 20111111112,
  CbteDesde: 1,
  CbteHasta: 1,
  CbteFch: 20260104,
  ImpTotal: 121.00,
  ImpTotConc: 0,
  ImpNeto: 100.00,
  ImpOpEx: 0,
  ImpIVA: 21.00,
  ImpTrib: 0,
  MonId: 'PES',
  MonCotiz: 1,
  Iva: [{ Id: 5, BaseImp: 100.00, Importe: 21.00 }]
});

// Returns:
// {
//   CAE: '12345678901234',
//   CAEFchVto: '20260114',
//   Resultado: 'A',  // A=Approved, R=Rejected, P=Partial
//   Observations: null
// }
```

#### `getLastVoucher(salesPoint: number, type: number): Promise<number>`
Get last authorized invoice number.

```javascript
const last = await afip.ElectronicBilling.getLastVoucher(1, 6);
console.log(last);  // 42
```

#### `getVoucherInfo(number: number, salesPoint: number, type: number): Promise<object>`
Get details of an authorized invoice.

```javascript
const info = await afip.ElectronicBilling.getVoucherInfo(42, 1, 6);
```

#### `getServerStatus(): Promise<object>`
Check WSFEv1 server status.

```javascript
const status = await afip.ElectronicBilling.getServerStatus();
// { AppServer: 'OK', DbServer: 'OK', AuthServer: 'OK' }
```

#### `getSalesPoints(): Promise<Array>`
Get authorized sales points.

```javascript
const points = await afip.ElectronicBilling.getSalesPoints();
// [{ Nro: 1, EmisionTipo: 'CAE', Bloqueado: 'N', FchBaja: null }]
```

#### `getVoucherTypes(): Promise<Array>`
Get available voucher types.

#### `getDocumentTypes(): Promise<Array>`
Get available document types.

#### `getConceptTypes(): Promise<Array>`
Get available concept types.

#### `getIVATypes(): Promise<Array>`
Get available IVA types.

```javascript
const ivaTypes = await afip.ElectronicBilling.getIVATypes();
// [{ Id: 5, Desc: '21%', FchDesde: '20100216', FchHasta: null }]
```

#### `getCurrencies(): Promise<Array>`
Get available currencies.

#### `getCotization(currencyId: string): Promise<object>`
Get currency exchange rate.

```javascript
const rate = await afip.ElectronicBilling.getCotization('DOL');
// { MonId: 'DOL', MonCotiz: 1050.50, FchCotiz: '20260104' }
```

## RegisterInscriptionProof (WSR - Padrón)

### Methods

#### `getTaxpayerDetails(cuit: number): Promise<object>`
Get full taxpayer information.

```javascript
const taxpayer = await afip.RegisterInscriptionProof.getTaxpayerDetails(20111111112);

// {
//   datosGenerales: {
//     apellido: 'GOMEZ',
//     nombre: 'JUAN',
//     razonSocial: 'GOMEZ JUAN',
//     tipoPersona: 'FISICA',
//     tipoClave: 'CUIT',
//     estadoClave: 'ACTIVO',
//     domicilio: { ... }
//   },
//   datosRegimenGeneral: {
//     actividad: [{ descripcionActividad: 'SERVICIOS' }],
//     impuesto: [{ descripcionImpuesto: 'IVA' }]
//   }
// }
```

## Other Register Services

### RegisterScopeFour (Padrón Alcance 4)
```javascript
const data = await afip.RegisterScopeFour.getTaxpayerDetails(cuit);
```

### RegisterScopeFive (Padrón Alcance 5)
```javascript
const data = await afip.RegisterScopeFive.getTaxpayerDetails(cuit);
```

### RegisterScopeTen (Padrón Alcance 10)
```javascript
const data = await afip.RegisterScopeTen.getTaxpayerDetails(cuit);
```

### RegisterScopeThirteen (Padrón Alcance 13)
```javascript
const data = await afip.RegisterScopeThirteen.getTaxpayerDetails(cuit);
```

## Invoice Types (CbteTipo)

| Code | Description |
|------|-------------|
| 1 | Factura A |
| 2 | Nota de Débito A |
| 3 | Nota de Crédito A |
| 4 | Recibo A |
| 5 | Nota de Venta al Contado A |
| 6 | Factura B |
| 7 | Nota de Débito B |
| 8 | Nota de Crédito B |
| 9 | Recibo B |
| 10 | Nota de Venta al Contado B |
| 11 | Factura C |
| 12 | Nota de Débito C |
| 13 | Nota de Crédito C |
| 15 | Recibo C |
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

## Invoice Data Structure

### Required Fields

```javascript
{
  CantReg: number,        // Quantity of vouchers (usually 1)
  PtoVta: number,         // Sales point (1-9999)
  CbteTipo: number,       // Voucher type (see table)
  Concepto: number,       // Concept (1=Products, 2=Services, 3=Both)
  DocTipo: number,        // Document type (see table)
  DocNro: number,         // Document number
  CbteDesde: number,      // First voucher number
  CbteHasta: number,      // Last voucher number (same for single)
  CbteFch: number,        // Date (YYYYMMDD format)
  ImpTotal: number,       // Total amount
  ImpTotConc: number,     // Non-taxable amount
  ImpNeto: number,        // Net taxable amount
  ImpOpEx: number,        // Exempt amount
  ImpIVA: number,         // IVA amount
  ImpTrib: number,        // Other taxes amount
  MonId: string,          // Currency code ('PES', 'DOL')
  MonCotiz: number        // Exchange rate (1 for ARS)
}
```

### Optional Fields

```javascript
{
  // For services (Concepto 2 or 3)
  FchServDesde: number,   // Service start (YYYYMMDD)
  FchServHasta: number,   // Service end (YYYYMMDD)
  FchVtoPago: number,     // Payment due date (YYYYMMDD)
  
  // Associated vouchers (for credit/debit notes)
  CbtesAsoc: [{
    Tipo: number,
    PtoVta: number,
    Nro: number,
    Cuit: number
  }],
  
  // IVA breakdown
  Iva: [{
    Id: number,         // IVA type ID
    BaseImp: number,    // Taxable base
    Importe: number     // IVA amount
  }],
  
  // Other taxes
  Tributos: [{
    Id: number,         // Tax type ID
    Desc: string,       // Description
    BaseImp: number,    // Taxable base
    Alic: number,       // Rate
    Importe: number     // Amount
  }],
  
  // Optional fields (AFIP auxiliaries)
  Opcionales: [{
    Id: number,
    Valor: string
  }],
  
  // Multiple buyers
  Compradores: [{
    DocTipo: number,
    DocNro: number,
    Porcentaje: number
  }]
}
```

## Error Handling

```javascript
try {
  const result = await afip.ElectronicBilling.createVoucher(invoice);
} catch (error) {
  console.error('AFIP Error:', error.message);
  
  // Common errors:
  // - "Unauthorized" → Check CUIT/certificate match
  // - "Internal Error" → AFIP servers down, retry
  // - "Invalid parameter" → Check invoice data format
  // - "Cert expired" → Renew certificate with AFIP
}
```

## Generic Web Service

For web services not directly implemented:

```javascript
const ws = afip.WebService('wsfe', {
  // Web service options
});

// Call any method
const result = await ws.FECAESolicitar({ ... });
```

## TypeScript Support

Types are included in the package:

```typescript
import Afip from '@afipsdk/afip.js';

const afip = new Afip({
  CUIT: 20111111111,
  cert: process.env.AFIP_CERT!,
  key: process.env.AFIP_KEY!,
  production: true
});
```

## Certificate Management

### Create Certificate (Deprecated - use CreateAutomation)

```javascript
const result = await afip.CreateAutomation('create_cert', {
  username: 'your_afip_user',
  password: 'your_afip_pass',
  alias: 'my_cert'
}, true);
```

### Authorize Web Service (Deprecated - use CreateAutomation)

```javascript
const result = await afip.CreateAutomation('authorize_ws', {
  username: 'your_afip_user',
  password: 'your_afip_pass',
  alias: 'my_cert',
  wsid: 'wsfe'
}, true);
```

## External Resources

- **Documentation**: https://docs.afipsdk.com
- **GitHub**: https://github.com/AfipSDK/afip.js
- **Community**: https://discord.gg/A6TuHEyAZm
- **NPM**: https://www.npmjs.com/package/@afipsdk/afip.js
