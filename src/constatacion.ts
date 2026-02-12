import Afip from '@afipsdk/afip.js';
import { loadFullConfig } from './config.js';

export interface ComprobanteConstatado {
  CbteModo: string;
  CuitEmisor: number;
  PtoVta: number;
  CbteTipo: number;
  CbteNro: number;
  CbteFch: number;
  ImpTotal: number;
  CodAutorizacion: string;
  DocTipoReceptor: string;
  DocNroReceptor: string;
  resultado: string;
}

export interface FacturacionResumen {
  totalFacturado: number;
  totalNeto: number;
  totalIVA: number;
  cantidadComprobantes: number;
  comprobantes: ComprobanteInfo[];
}

export interface ComprobanteInfo {
  numero: number;
  fecha: string;
  tipo: string;
  tipoCodigo: number;
  puntoVenta: number;
  cliente: string;
  total: number;
  neto: number;
  iva: number;
  cae: string;
  estado: string;
}

export async function constatarComprobante(
  afip: Afip,
  puntoVenta: number,
  tipoComprobante: number,
  numero: number,
  fecha: string,
  importeTotal: number,
  cae: string,
  docReceptor: string,
  cuitEmisor?: number
): Promise<any> {
  const ws = afip.WebService('wscdc');
  const ta = await (ws as any).getTokenAuthorization();
  const config = loadFullConfig();
  
  const data = {
    'Auth': {
      'Token': ta.token,
      'Sign': ta.sign,
      'Cuit': config.CUIT
    },
    'CmpReq': {
      'CbteModo': 'CAE',
      'CuitEmisor': cuitEmisor || config.CUIT,
      'PtoVta': puntoVenta,
      'CbteTipo': tipoComprobante,
      'CbteNro': numero,
      'CbteFch': parseInt(fecha.replace(/-/g, ''), 10),
      'ImpTotal': importeTotal,
      'CodAutorizacion': cae,
      'DocTipoReceptor': '80',
      'DocNroReceptor': docReceptor
    }
  };

  return await (ws as any).executeRequest('ComprobanteConstatar', data);
}

export async function obtenerInfoComprobante(
  afip: Afip,
  puntoVenta: number,
  tipoComprobante: number,
  numero: number
): Promise<ComprobanteInfo | null> {
  try {
    const info = await afip.ElectronicBilling.getVoucherInfo(numero, puntoVenta, tipoComprobante);
    
    if (!info) return null;

    const fechaStr = String(info.CbteFch);
    const fechaFormateada = `${fechaStr.slice(6, 8)}/${fechaStr.slice(4, 6)}/${fechaStr.slice(0, 4)}`;

    const tipoNombres: Record<number, string> = {
      1: 'Factura A',
      2: 'Nota de Débito A',
      3: 'Nota de Crédito A',
      6: 'Factura B',
      7: 'Nota de Débito B',
      8: 'Nota de Crédito B',
      11: 'Factura C',
      12: 'Nota de Débito C',
      13: 'Nota de Crédito C',
      51: 'Factura M',
      52: 'Nota de Débito M',
      53: 'Nota de Crédito M'
    };

    return {
      numero,
      fecha: fechaFormateada,
      tipo: tipoNombres[tipoComprobante] || `Tipo ${tipoComprobante}`,
      tipoCodigo: tipoComprobante,
      puntoVenta,
      cliente: String(info.DocNro),
      total: info.ImpTotal || 0,
      neto: info.ImpNeto || 0,
      iva: info.ImpIVA || 0,
      cae: info.CodAutorizacion || info.CAE || '',
      estado: info.Resultado || 'A'
    };
  } catch (error: any) {
    if (error.message?.includes('502') || error.message?.includes('no existe')) {
      return null;
    }
    throw error;
  }
}

export async function listarComprobantesRango(
  afip: Afip,
  puntoVenta: number,
  tipoComprobante: number,
  desde: number,
  hasta: number
): Promise<ComprobanteInfo[]> {
  const comprobantes: ComprobanteInfo[] = [];
  
  for (let nro = desde; nro <= hasta; nro++) {
    const info = await obtenerInfoComprobante(afip, puntoVenta, tipoComprobante, nro);
    if (info) {
      comprobantes.push(info);
    }
  }
  
  return comprobantes;
}

export async function calcularFacturacionPeriodo(
  afip: Afip,
  puntoVenta: number,
  tipoComprobante: number,
  fechaDesde: string,
  fechaHasta: string
): Promise<FacturacionResumen> {
  const ultimo = await afip.ElectronicBilling.getLastVoucher(puntoVenta, tipoComprobante);
  
  const fechaDesdeNum = parseInt(fechaDesde.replace(/-/g, ''), 10);
  const fechaHastaNum = parseInt(fechaHasta.replace(/-/g, ''), 10);
  
  const comprobantes: ComprobanteInfo[] = [];
  
  const batchSize = 50;
  for (let batch = 0; batch < Math.ceil(ultimo / batchSize); batch++) {
    const desde = batch * batchSize + 1;
    const hasta = Math.min((batch + 1) * batchSize, ultimo);
    
    for (let nro = desde; nro <= hasta; nro++) {
      try {
        const info = await obtenerInfoComprobante(afip, puntoVenta, tipoComprobante, nro);
        if (info) {
          const fechaNum = parseInt(info.fecha.split('/').reverse().join(''), 10);
          if (fechaNum >= fechaDesdeNum && fechaNum <= fechaHastaNum) {
            comprobantes.push(info);
          }
        }
      } catch {
        // Continuar con el siguiente
      }
    }
  }
  
  const totalFacturado = comprobantes.reduce((sum, c) => sum + c.total, 0);
  const totalNeto = comprobantes.reduce((sum, c) => sum + c.neto, 0);
  const totalIVA = comprobantes.reduce((sum, c) => sum + c.iva, 0);
  
  return {
    totalFacturado,
    totalNeto,
    totalIVA,
    cantidadComprobantes: comprobantes.length,
    comprobantes
  };
}

export function formatearMoneda(valor: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS'
  }).format(valor);
}

export function formatearNumero(valor: number): string {
  return new Intl.NumberFormat('es-AR').format(valor);
}
