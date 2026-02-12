import Afip from '@afipsdk/afip.js';
import { loadFullConfig } from './config.js';

export interface InvoiceItem {
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
}

export interface CreateInvoiceParams {
  puntoVenta: number;
  tipoComprobante: number;
  concepto: number;
  docTipo: number;
  docNro: number;
  items: InvoiceItem[];
  fecha?: string;
}

export interface InvoiceResult {
  CAE: string;
  CAEFchVto: string;
  Resultado: string;
  CbteDesde: number;
  CbteHasta: number;
}

export async function createInvoice(
  afip: Afip,
  params: CreateInvoiceParams
): Promise<InvoiceResult> {
  const config = loadFullConfig();
  
  const {
    puntoVenta,
    tipoComprobante,
    concepto,
    docTipo,
    docNro,
    items,
    fecha
  } = params;
  
  // Get last voucher number
  const lastVoucher = await afip.ElectronicBilling.getLastVoucher(puntoVenta, tipoComprobante);
  const nextVoucher = lastVoucher + 1;
  
  // Calculate totals - round to 2 decimals
  const totalNetoRaw = items.reduce((sum, item) => sum + (item.cantidad * item.precioUnitario), 0);
  const totalNeto = Math.round(totalNetoRaw * 100) / 100;
  
  // Factura C (tipo 11) has no IVA - it's included in the price
  const isFacturaC = tipoComprobante === 11;
  const totalIVA = isFacturaC ? 0 : Math.round(totalNeto * 0.21 * 100) / 100;
  const total = isFacturaC ? totalNeto : Math.round((totalNeto + totalIVA) * 100) / 100;
  
  // Format date
  const dateStr = fecha || new Date().toISOString().split('T')[0].replace(/-/g, '');
  
  // Build invoice data
  const invoiceData: any = {
    CantReg: 1,
    PtoVta: puntoVenta,
    CbteTipo: tipoComprobante,
    Concepto: concepto,
    DocTipo: docTipo,
    DocNro: docNro,
    CbteDesde: nextVoucher,
    CbteHasta: nextVoucher,
    CbteFch: parseInt(dateStr, 10),
    ImpTotal: total,
    ImpTotConc: 0,
    ImpNeto: totalNeto,
    ImpOpEx: 0,
    ImpIVA: totalIVA,
    ImpTrib: 0,
    MonId: 'PES',
    MonCotiz: 1,
    ...(isFacturaC ? {} : {
      ImpIVA: totalIVA,
      Iva: [
        {
          Id: 5, // 21% IVA
          BaseImp: totalNeto,
          Importe: totalIVA
        }
      ]
    })
  };
  
  // Add service period if concept is service (2) or products+services (3)
  if (concepto === 2 || concepto === 3) {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    
    const formatDate = (d: Date) => d.toISOString().split('T')[0].replace(/-/g, '');
    
    invoiceData.FchServDesde = parseInt(formatDate(firstDay), 10);
    invoiceData.FchServHasta = parseInt(formatDate(lastDay), 10);
    invoiceData.FchVtoPago = parseInt(formatDate(lastDay), 10);
  }
  
  const result = await afip.ElectronicBilling.createVoucher(invoiceData);
  
  return {
    CAE: result.CAE,
    CAEFchVto: result.CAEFchVto,
    Resultado: result.Resultado,
    CbteDesde: result.CbteDesde || result.CbteHasta || 0,
    CbteHasta: result.CbteHasta || 0
  };
}

export function formatInvoiceForDisplay(result: InvoiceResult, params: CreateInvoiceParams): string {
  const tipoNombres: Record<number, string> = {
    1: 'Factura A',
    6: 'Factura B',
    11: 'Factura C',
    51: 'Factura M'
  };
  
  const docNombres: Record<number, string> = {
    80: 'CUIT',
    86: 'CUIL',
    96: 'DNI',
    99: 'Consumidor Final'
  };
  
  const tipoName = tipoNombres[params.tipoComprobante] || `Tipo ${params.tipoComprobante}`;
  const docName = docNombres[params.docTipo] || `Doc ${params.docTipo}`;
  
  const isFacturaC = params.tipoComprobante === 11;
  const totalNeto = params.items.reduce((sum, item) => sum + (item.cantidad * item.precioUnitario), 0);
  const totalIVA = isFacturaC ? 0 : totalNeto * 0.21;
  const total = isFacturaC ? totalNeto : totalNeto + totalIVA;
  
  let output = '';
  output += '═══════════════════════════════════════════════════════════════\n';
  output += '                  COMPROBANTE CREADO EXITOSAMENTE\n';
  output += '═══════════════════════════════════════════════════════════════\n';
  output += '\n';
  output += `  ${tipoName}\n`;
  output += `  Número: ${result.CbteDesde.toString().padStart(8, '0')}\n`;
  output += `  Punto de Venta: ${params.puntoVenta.toString().padStart(5, '0')}\n`;
  output += '\n';
  output += `  Cliente: ${docName}\n`;
  output += `  Documento: ${params.docNro}\n`;
  output += '\n';
  output += '  Items:\n';
  params.items.forEach(item => {
    const subtotal = item.cantidad * item.precioUnitario;
    output += `    - ${item.descripcion}\n`;
    output += `      ${item.cantidad} x $${item.precioUnitario.toFixed(2)} = $${subtotal.toFixed(2)}\n`;
  });
  output += '\n';
  if (isFacturaC) {
    output += `  (IVA incluido en el precio - Monotributo)\n`;
  } else {
    output += `  Neto:       $${totalNeto.toFixed(2)}\n`;
    output += `  IVA (21%):  $${totalIVA.toFixed(2)}\n`;
  }
  output += `  TOTAL:      $${total.toFixed(2)}\n`;
  output += '\n';
  output += `  CAE: ${result.CAE}\n`;
  output += `  Vencimiento CAE: ${result.CAEFchVto}\n`;
  output += `  Resultado: ${result.Resultado === 'A' ? 'Aprobado ✅' : result.Resultado}\n`;
  output += '\n';
  output += '═══════════════════════════════════════════════════════════════\n';
  
  return output;
}
