import Afip from '@afipsdk/afip.js';
import { loadFullConfig } from './config.js';

interface InvoiceType {
  code: number;
  name: string;
}

const INVOICE_TYPES: InvoiceType[] = [
  { code: 1, name: 'Factura A' },
  { code: 2, name: 'Nota de Débito A' },
  { code: 3, name: 'Nota de Crédito A' },
  { code: 6, name: 'Factura B' },
  { code: 7, name: 'Nota de Débito B' },
  { code: 8, name: 'Nota de Crédito B' },
  { code: 11, name: 'Factura C' },
  { code: 12, name: 'Nota de Débito C' },
  { code: 13, name: 'Nota de Crédito C' },
  { code: 51, name: 'Factura M' },
  { code: 52, name: 'Nota de Débito M' },
  { code: 53, name: 'Nota de Crédito M' },
];

export async function initAfip() {
  const config = loadFullConfig();
  
  return new Afip({
    CUIT: config.CUIT,
    cert: config.cert,
    key: config.key,
    access_token: config.access_token,
    production: config.production
  });
}

export function getInvoiceTypeName(code: number): string {
  return INVOICE_TYPES.find(t => t.code === code)?.name || `Tipo ${code}`;
}

export function listInvoiceTypes(): void {
  console.log('Tipos de comprobante disponibles:');
  INVOICE_TYPES.forEach(t => {
    console.log(`  ${t.code}: ${t.name}`);
  });
}

export { loadFullConfig };
