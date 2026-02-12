# Complete Examples - @afipsdk/afip.js

## Basic Setup with Environment Variables

Create `~/.afip/.env`:
```bash
AFIP_CUIT=20111111111
AFIP_CERT_PATH=/home/manuel/.afip/certs/cert.crt
AFIP_KEY_PATH=/home/manuel/.afip/certs/private.key
AFIP_PRODUCTION=false
```

Load configuration:
```javascript
require('dotenv').config({ path: '/home/manuel/.afip/.env' });
const fs = require('fs');
const Afip = require('@afipsdk/afip.js');

const afip = new Afip({
  CUIT: parseInt(process.env.AFIP_CUIT),
  cert: fs.readFileSync(process.env.AFIP_CERT_PATH, 'utf8'),
  key: fs.readFileSync(process.env.AFIP_KEY_PATH, 'utf8'),
  production: process.env.AFIP_PRODUCTION === 'true'
});
```

## Example 1: Simple Factura B

```javascript
const fs = require('fs');
const Afip = require('@afipsdk/afip.js');

const afip = new Afip({
  CUIT: 20111111111,
  cert: fs.readFileSync('/home/manuel/.afip/certs/cert.crt', 'utf8'),
  key: fs.readFileSync('/home/manuel/.afip/certs/private.key', 'utf8'),
  production: false
});

async function createFacturaB(puntoVenta, clienteCuit, importeNeto) {
  const date = new Date(Date.now() - ((new Date()).getTimezoneOffset() * 60000))
    .toISOString().split('T')[0];
  
  // Get last invoice number
  const lastVoucher = await afip.ElectronicBilling.getLastVoucher(puntoVenta, 6);
  
  const ivaAmount = Math.round(importeNeto * 0.21 * 100) / 100;
  const total = importeNeto + ivaAmount;
  
  const invoice = {
    CantReg: 1,
    PtoVta: puntoVenta,
    CbteTipo: 6,          // Factura B
    Concepto: 1,          // Productos
    DocTipo: 80,          // CUIT
    DocNro: clienteCuit,
    CbteDesde: lastVoucher + 1,
    CbteHasta: lastVoucher + 1,
    CbteFch: parseInt(date.replace(/-/g, '')),
    ImpTotal: total,
    ImpTotConc: 0,
    ImpNeto: importeNeto,
    ImpOpEx: 0,
    ImpIVA: ivaAmount,
    ImpTrib: 0,
    MonId: 'PES',
    MonCotiz: 1,
    Iva: [
      {
        Id: 5,            // 21%
        BaseImp: importeNeto,
        Importe: ivaAmount
      }
    ]
  };
  
  const result = await afip.ElectronicBilling.createVoucher(invoice);
  
  return {
    cae: result.CAE,
    vencimiento: result.CAEFchVto,
    numero: lastVoucher + 1,
    resultado: result.Resultado,
    total: total
  };
}

// Usage
createFacturaB(1, 30712345678, 1000.00)
  .then(result => console.log('Factura creada:', result))
  .catch(err => console.error('Error:', err));
```

## Example 2: Factura A (IVA discriminado)

```javascript
async function createFacturaA(puntoVenta, clienteCuit, importeNeto) {
  const date = new Date().toISOString().split('T')[0].replace(/-/g, '');
  
  const lastVoucher = await afip.ElectronicBilling.getLastVoucher(puntoVenta, 1);
  
  const iva = Math.round(importeNeto * 0.21 * 100) / 100;
  
  const invoice = {
    CantReg: 1,
    PtoVta: puntoVenta,
    CbteTipo: 1,          // Factura A
    Concepto: 1,
    DocTipo: 80,
    DocNro: clienteCuit,
    CbteDesde: lastVoucher + 1,
    CbteHasta: lastVoucher + 1,
    CbteFch: parseInt(date),
    ImpTotal: importeNeto + iva,
    ImpTotConc: 0,
    ImpNeto: importeNeto,
    ImpOpEx: 0,
    ImpIVA: iva,
    ImpTrib: 0,
    MonId: 'PES',
    MonCotiz: 1,
    Iva: [
      {
        Id: 5,
        BaseImp: importeNeto,
        Importe: iva
      }
    ]
  };
  
  return await afip.ElectronicBilling.createVoucher(invoice);
}
```

## Example 3: Factura de Servicios

```javascript
async function createFacturaServicios(puntoVenta, clienteCuit, neto, 
                                       fechaDesde, fechaHasta, fechaVto) {
  const date = new Date().toISOString().split('T')[0].replace(/-/g, '');
  const lastVoucher = await afip.ElectronicBilling.getLastVoucher(puntoVenta, 6);
  
  const iva = Math.round(neto * 0.21 * 100) / 100;
  
  const invoice = {
    CantReg: 1,
    PtoVta: puntoVenta,
    CbteTipo: 6,
    Concepto: 2,                    // Servicios
    DocTipo: 80,
    DocNro: clienteCuit,
    CbteDesde: lastVoucher + 1,
    CbteHasta: lastVoucher + 1,
    CbteFch: parseInt(date),
    ImpTotal: neto + iva,
    ImpTotConc: 0,
    ImpNeto: neto,
    ImpOpEx: 0,
    ImpIVA: iva,
    ImpTrib: 0,
    MonId: 'PES',
    MonCotiz: 1,
    FchServDesde: fechaDesde,       // YYYYMMDD
    FchServHasta: fechaHasta,       // YYYYMMDD
    FchVtoPago: fechaVto,           // YYYYMMDD
    Iva: [
      {
        Id: 5,
        BaseImp: neto,
        Importe: iva
      }
    ]
  };
  
  return await afip.ElectronicBilling.createVoucher(invoice);
}

// Usage
createFacturaServicios(1, 30712345678, 5000, 20260101, 20260131, 20260215)
  .then(console.log)
  .catch(console.error);
```

## Example 4: Consumidor Final (sin CUIT)

```javascript
async function createFacturaCF(puntoVenta, montoTotal) {
  const date = new Date().toISOString().split('T')[0].replace(/-/g, '');
  const lastVoucher = await afip.ElectronicBilling.getLastVoucher(puntoVenta, 6);
  
  // Calculate net from total (reverse calculation)
  const neto = Math.round((montoTotal / 1.21) * 100) / 100;
  const iva = Math.round((montoTotal - neto) * 100) / 100;
  
  const invoice = {
    CantReg: 1,
    PtoVta: puntoVenta,
    CbteTipo: 6,
    Concepto: 1,
    DocTipo: 99,          // Consumidor Final
    DocNro: 0,            // Always 0 for CF
    CbteDesde: lastVoucher + 1,
    CbteHasta: lastVoucher + 1,
    CbteFch: parseInt(date),
    ImpTotal: montoTotal,
    ImpTotConc: 0,
    ImpNeto: neto,
    ImpOpEx: 0,
    ImpIVA: iva,
    ImpTrib: 0,
    MonId: 'PES',
    MonCotiz: 1,
    Iva: [
      {
        Id: 5,
        BaseImp: neto,
        Importe: iva
      }
    ]
  };
  
  return await afip.ElectronicBilling.createVoucher(invoice);
}
```

## Example 5: Nota de Crédito B

```javascript
async function createNotaCreditoB(puntoVenta, facturaOriginal, clienteCuit, neto) {
  const date = new Date().toISOString().split('T')[0].replace(/-/g, '');
  const lastVoucher = await afip.ElectronicBilling.getLastVoucher(puntoVenta, 8);
  
  const iva = Math.round(neto * 0.21 * 100) / 100;
  
  const invoice = {
    CantReg: 1,
    PtoVta: puntoVenta,
    CbteTipo: 8,          // Nota de Crédito B
    Concepto: 1,
    DocTipo: 80,
    DocNro: clienteCuit,
    CbteDesde: lastVoucher + 1,
    CbteHasta: lastVoucher + 1,
    CbteFch: parseInt(date),
    ImpTotal: neto + iva,
    ImpTotConc: 0,
    ImpNeto: neto,
    ImpOpEx: 0,
    ImpIVA: iva,
    ImpTrib: 0,
    MonId: 'PES',
    MonCotiz: 1,
    CbtesAsoc: [
      {
        Tipo: 6,          // Factura B original
        PtoVta: puntoVenta,
        Nro: facturaOriginal,
        Cuit: 20111111111  // Your CUIT
      }
    ],
    Iva: [
      {
        Id: 5,
        BaseImp: neto,
        Importe: iva
      }
    ]
  };
  
  return await afip.ElectronicBilling.createVoucher(invoice);
}
```

## Example 6: Múltiples Alícuotas de IVA

```javascript
async function createFacturaMultipleIVA(puntoVenta, clienteCuit, items) {
  // items: [{ neto: 100, alicuota: 21 }, { neto: 200, alicuota: 10.5 }]
  
  const date = new Date().toISOString().split('T')[0].replace(/-/g, '');
  const lastVoucher = await afip.ElectronicBilling.getLastVoucher(puntoVenta, 6);
  
  // Group by IVA rate
  const ivaGroups = {};
  for (const item of items) {
    const rate = item.alicuota;
    ivaGroups[rate] = (ivaGroups[rate] || 0) + item.neto;
  }
  
  // Build IVA array
  const ivaArray = [];
  let totalIVA = 0;
  let totalNeto = 0;
  
  const ivaIdMap = { 0: 3, 10.5: 4, 21: 5, 27: 6, 5: 8, 2.5: 9 };
  
  for (const [rate, base] of Object.entries(ivaGroups)) {
    const rateNum = parseFloat(rate);
    const ivaId = ivaIdMap[rateNum] || 5;
    const importe = Math.round(base * rateNum / 100 * 100) / 100;
    
    ivaArray.push({
      Id: ivaId,
      BaseImp: base,
      Importe: importe
    });
    
    totalIVA += importe;
    totalNeto += base;
  }
  
  const invoice = {
    CantReg: 1,
    PtoVta: puntoVenta,
    CbteTipo: 6,
    Concepto: 1,
    DocTipo: 80,
    DocNro: clienteCuit,
    CbteDesde: lastVoucher + 1,
    CbteHasta: lastVoucher + 1,
    CbteFch: parseInt(date),
    ImpTotal: Math.round((totalNeto + totalIVA) * 100) / 100,
    ImpTotConc: 0,
    ImpNeto: totalNeto,
    ImpOpEx: 0,
    ImpIVA: totalIVA,
    ImpTrib: 0,
    MonId: 'PES',
    MonCotiz: 1,
    Iva: ivaArray
  };
  
  return await afip.ElectronicBilling.createVoucher(invoice);
}

// Usage
const items = [
  { neto: 100, alicuota: 21 },
  { neto: 200, alicuota: 10.5 }
];
createFacturaMultipleIVA(1, 30712345678, items)
  .then(console.log)
  .catch(console.error);
```

## Example 7: Invoice in USD

```javascript
async function createFacturaUSD(puntoVenta, clienteCuit, montoUSD, cotizacion) {
  const date = new Date().toISOString().split('T')[0].replace(/-/g, '');
  const lastVoucher = await afip.ElectronicBilling.getLastVoucher(puntoVenta, 1);
  
  const netoPesos = Math.round(montoUSD * cotizacion * 100) / 100;
  const ivaPesos = Math.round(netoPesos * 0.21 * 100) / 100;
  
  const invoice = {
    CantReg: 1,
    PtoVta: puntoVenta,
    CbteTipo: 1,          // Factura A
    Concepto: 1,
    DocTipo: 80,
    DocNro: clienteCuit,
    CbteDesde: lastVoucher + 1,
    CbteHasta: lastVoucher + 1,
    CbteFch: parseInt(date),
    ImpTotal: netoPesos + ivaPesos,
    ImpTotConc: 0,
    ImpNeto: netoPesos,
    ImpOpEx: 0,
    ImpIVA: ivaPesos,
    ImpTrib: 0,
    MonId: 'DOL',         // USD
    MonCotiz: cotizacion,
    Iva: [
      {
        Id: 5,
        BaseImp: netoPesos,
        Importe: ivaPesos
      }
    ]
  };
  
  return await afip.ElectronicBilling.createVoucher(invoice);
}
```

## Example 8: Validar CUIT en PADRON

```javascript
async function validarCliente(cuit) {
  try {
    const taxpayer = await afip.RegisterInscriptionProof.getTaxpayerDetails(cuit);
    
    return {
      valido: true,
      estado: taxpayer.datosGenerales.estadoClave,
      razonSocial: taxpayer.datosGenerales.razonSocial,
      tipoPersona: taxpayer.datosGenerales.tipoPersona,
      domicilio: taxpayer.datosGenerales.domicilio,
      impuestos: taxpayer.datosRegimenGeneral?.impuesto?.map(i => i.descripcionImpuesto) || [],
      actividades: taxpayer.datosRegimenGeneral?.actividad?.map(a => a.descripcionActividad) || []
    };
  } catch (error) {
    return {
      valido: false,
      error: error.message
    };
  }
}

// Usage
validarCliente(30712345678)
  .then(data => {
    if (data.valido) {
      console.log(`Cliente: ${data.razonSocial} - Estado: ${data.estado}`);
    } else {
      console.log(`Error: ${data.error}`);
    }
  });
```

## Example 9: Invoice Manager Class

```javascript
class ArcaInvoiceManager {
  constructor(cuit, certPath, keyPath, production = false) {
    const fs = require('fs');
    const Afip = require('@afipsdk/afip.js');
    
    this.afip = new Afip({
      CUIT: cuit,
      cert: fs.readFileSync(certPath, 'utf8'),
      key: fs.readFileSync(keyPath, 'utf8'),
      production: production
    });
    
    this.cuit = cuit;
  }
  
  async crearFactura(tipo, puntoVenta, cliente, items, concepto = 1) {
    const tipoMap = { 'A': 1, 'B': 6, 'C': 11, 'M': 51 };
    const cbteTipo = tipoMap[tipo.toUpperCase()] || 6;
    
    const lastVoucher = await this.afip.ElectronicBilling.getLastVoucher(puntoVenta, cbteTipo);
    
    // Calculate totals
    const totalNeto = items.reduce((sum, item) => sum + (item.cantidad * item.precio), 0);
    
    // Group IVA
    const ivaGroups = {};
    for (const item of items) {
      const base = item.cantidad * item.precio;
      const rate = item.iva || 21;
      ivaGroups[rate] = (ivaGroups[rate] || 0) + base;
    }
    
    const ivaArray = [];
    let totalIVA = 0;
    const ivaIdMap = { 0: 3, 10.5: 4, 21: 5, 27: 6, 5: 8, 2.5: 9 };
    
    for (const [rate, base] of Object.entries(ivaGroups)) {
      const rateNum = parseFloat(rate);
      const importe = Math.round(base * rateNum / 100 * 100) / 100;
      ivaArray.push({
        Id: ivaIdMap[rateNum] || 5,
        BaseImp: base,
        Importe: importe
      });
      totalIVA += importe;
    }
    
    const date = new Date().toISOString().split('T')[0].replace(/-/g, '');
    
    const invoice = {
      CantReg: 1,
      PtoVta: puntoVenta,
      CbteTipo: cbteTipo,
      Concepto: concepto,
      DocTipo: cliente.docTipo,
      DocNro: cliente.docNro,
      CbteDesde: lastVoucher + 1,
      CbteHasta: lastVoucher + 1,
      CbteFch: parseInt(date),
      ImpTotal: Math.round((totalNeto + totalIVA) * 100) / 100,
      ImpTotConc: 0,
      ImpNeto: totalNeto,
      ImpOpEx: 0,
      ImpIVA: totalIVA,
      ImpTrib: 0,
      MonId: 'PES',
      MonCotiz: 1,
      Iva: ivaArray
    };
    
    const result = await this.afip.ElectronicBilling.createVoucher(invoice);
    
    return {
      exito: result.Resultado === 'A',
      cae: result.CAE,
      vencimiento: result.CAEFchVto,
      numero: lastVoucher + 1,
      tipo: tipo,
      puntoVenta: puntoVenta,
      total: invoice.ImpTotal,
      neto: invoice.ImpNeto,
      iva: invoice.ImpIVA
    };
  }
  
  async validarCliente(cuit) {
    return this.afip.RegisterInscriptionProof.getTaxpayerDetails(cuit);
  }
  
  async estadoServidor() {
    return this.afip.ElectronicBilling.getServerStatus();
  }
}

// Usage
const manager = new ArcaInvoiceManager(
  20111111111,
  '/home/manuel/.afip/certs/cert.crt',
  '/home/manuel/.afip/certs/private.key',
  true
);

manager.crearFactura('B', 1, 
  { docTipo: 80, docNro: 30712345678 },
  [{ cantidad: 1, precio: 1000, iva: 21 }]
)
  .then(console.log)
  .catch(console.error);
```

## Example 10: CLI Script

The CLI tool is now available as `scripts/arca-invoice.js` (refactored from Python to JavaScript using `@afipsdk/afip.js`).

### Setup

```bash
cd scripts
npm install
```

### Basic Usage

```bash
# Create invoice
node arca-invoice.js --cuit 20111111111 --cert cert.crt --key key.pem create 1 --doc-nro 30712345678 --neto 1000

# Get last invoice number
node arca-invoice.js --cuit 20111111111 --cert cert.crt --key key.pem last 1 --tipo B

# Check server status
node arca-invoice.js --cuit 20111111111 --cert cert.crt --key key.pem status

# Validate CUIT
node arca-invoice.js --cuit 20111111111 --cert cert.crt --key key.pem validate 30712345678
```

### Using Environment Variables

Create a `.env` file:
```bash
AFIP_CUIT=20111111111
AFIP_CERT_PATH=/home/manuel/.afip/certs/cert.crt
AFIP_KEY_PATH=/home/manuel/.afip/certs/private.key
```

Then use:
```bash
node arca-invoice.js --cuit $AFIP_CUIT --cert $AFIP_CERT_PATH --key $AFIP_KEY_PATH create 1 --doc-nro 30712345678 --neto 1000
```
