#!/usr/bin/env node
import { initAfip, listInvoiceTypes, loadFullConfig } from './lib.js';
import {
  constatarComprobante,
  listarComprobantesRango,
  calcularFacturacionPeriodo,
  formatearMoneda,
  formatearNumero
} from './constatacion.js';
import { createInvoice, formatInvoiceForDisplay } from './facturacion.js';

const args = process.argv.slice(2);
const command = args[0];

function showHelp() {
  console.log('Uso: arca-cli <comando> [opciones]');
  console.log('');
  console.log('Comandos:');
  console.log('  puntos-venta                          Lista puntos de venta habilitados');
  console.log('  ultimo <pv> <tipo>                    Obtiene último número de comprobante');
  console.log('  info <pv> <tipo> <nro>                Obtiene información de un comprobante');
  console.log('  tipos                                 Lista tipos de comprobante');
  console.log('  status                                Ver estado de servidores ARCA');
  console.log('  config                                Ver configuración actual');
  console.log('  listar <pv> <tipo> <desde> [hasta]    Lista comprobantes en un rango');
  console.log('  facturacion <pv> <tipo> <desde> <hasta>  Calcula facturación en un período');
  console.log('  emitir <pv> <tipo> <concepto> <importe> [descripcion]  Crea una factura');
  console.log('  constatar <pv> <tipo> <nro> <fecha> <importe> <cae> <doc>  Constata un comprobante');
  console.log('');
  console.log('Ejemplos:');
  console.log('  arca-cli puntos-venta');
  console.log('  arca-cli ultimo 3 11                      # PV 3, Factura C');
  console.log('  arca-cli info 3 11 1                      # PV 3, Factura C, número 1');
  console.log('  arca-cli listar 3 11 1 100                # Lista comprobantes 1 a 100');
  console.log('  arca-cli facturacion 3 11 2025-01-01 2025-01-31');
  console.log('  arca-cli emitir 3 11 1 1000 "Servicios"   # Factura C, consumidor final, $1000');
  console.log('  arca-cli constatar 3 11 1 20250115 12100 60428000005029 20123456789');
}

async function main() {
  if (!command || command === 'help' || command === '--help' || command === '-h') {
    showHelp();
    process.exit(0);
  }

  try {
    switch (command) {
      case 'puntos-venta': {
        const afip = await initAfip();
        const puntos = await afip.ElectronicBilling.getSalesPoints();
        
        console.log('Puntos de venta habilitados:');
        console.log('');
        
        if (puntos && puntos.length > 0) {
          puntos.forEach((pv: any) => {
            console.log(`  PV ${pv.Nro} - ${pv.EmisionTipo}`);
            console.log(`    Bloqueado: ${pv.Bloqueado === 'N' ? 'No' : 'Sí'}`);
            console.log('');
          });
        } else {
          console.log('  No se encontraron puntos de venta.');
        }
        break;
      }

      case 'ultimo': {
        const pv = parseInt(args[1], 10);
        const tipo = parseInt(args[2], 10);
        
        if (!pv || !tipo) {
          console.error('Error: Faltan argumentos');
          console.error('Uso: arca-cli ultimo <punto_venta> <tipo_comprobante>');
          process.exit(1);
        }
        
        const afip = await initAfip();
        const ultimo = await afip.ElectronicBilling.getLastVoucher(pv, tipo);
        
        console.log(`Último comprobante en PV ${pv}, tipo ${tipo}: ${ultimo}`);
        break;
      }

      case 'info': {
        const pv = parseInt(args[1], 10);
        const tipo = parseInt(args[2], 10);
        const nro = parseInt(args[3], 10);
        
        if (!pv || !tipo || !nro) {
          console.error('Error: Faltan argumentos');
          console.error('Uso: arca-cli info <punto_venta> <tipo_comprobante> <numero>');
          process.exit(1);
        }
        
        const afip = await initAfip();
        const info = await afip.ElectronicBilling.getVoucherInfo(nro, pv, tipo);
        
        const fecha = String(info.CbteFch).replace(/(\d{4})(\d{2})(\d{2})/, '$3/$2/$1');
        
        console.log(`Comprobante ${nro} (PV ${pv}, Tipo ${tipo}):`);
        console.log(`  Fecha: ${fecha}`);
        console.log(`  Cliente: ${info.DocNro}`);
        console.log(`  Total: $${info.ImpTotal?.toFixed(2)}`);
        console.log(`  Neto: $${info.ImpNeto?.toFixed(2)}`);
        console.log(`  IVA: $${info.ImpIVA?.toFixed(2)}`);
        console.log(`  CAE: ${info.CodAutorizacion || info.CAE}`);
        break;
      }

      case 'tipos': {
        listInvoiceTypes();
        break;
      }

      case 'status': {
        const afip = await initAfip();
        const status = await afip.ElectronicBilling.getServerStatus();
        
        console.log('Estado de servidores ARCA:');
        console.log(`  App Server:  ${status.AppServer}`);
        console.log(`  DB Server:   ${status.DbServer}`);
        console.log(`  Auth Server: ${status.AuthServer}`);
        break;
      }

      case 'config': {
        const config = loadFullConfig();
        
        console.log('Configuración:');
        console.log(`  CUIT: ${config.CUIT}`);
        console.log(`  Empresa: ${config.companyName}`);
        console.log(`  Certificado: ${config.certName}`);
        console.log(`  Ambiente: ${config.production ? 'Producción' : 'Homologación'}`);
        console.log(`  Puntos de venta: ${config.puntosVenta.join(', ') || 'Ninguno configurado'}`);
        break;
      }

      case 'listar': {
        const pv = parseInt(args[1], 10);
        const tipo = parseInt(args[2], 10);
        const desde = parseInt(args[3], 10);
        const hasta = args[4] ? parseInt(args[4], 10) : desde + 99;
        
        if (!pv || !tipo || !desde) {
          console.error('Error: Faltan argumentos');
          console.error('Uso: arca-cli listar <punto_venta> <tipo_comprobante> <desde> [hasta]');
          process.exit(1);
        }
        
        console.log(`Buscando comprobantes ${desde} a ${hasta} (PV ${pv}, Tipo ${tipo})...`);
        console.log('');
        
        const afip = await initAfip();
        const comprobantes = await listarComprobantesRango(afip, pv, tipo, desde, hasta);
        
        if (comprobantes.length === 0) {
          console.log('No se encontraron comprobantes en ese rango.');
        } else {
          console.log(`Encontrados ${comprobantes.length} comprobantes:`);
          console.log('');
          console.log('Número     Fecha       Cliente              Total       Neto        IVA         CAE');
          console.log('---------- ----------- -------------------- ----------- ----------- ----------- ----------------');
          
          comprobantes.forEach(c => {
            const num = c.numero.toString().padStart(10);
            const fec = c.fecha.padEnd(11);
            const cli = c.cliente.padEnd(20);
            const tot = formatearMoneda(c.total).padStart(11);
            const net = formatearMoneda(c.neto).padStart(11);
            const iva = formatearMoneda(c.iva).padStart(11);
            const cae = c.cae;
            console.log(`${num} ${fec} ${cli} ${tot} ${net} ${iva} ${cae}`);
          });
        }
        break;
      }

      case 'facturacion': {
        const pv = parseInt(args[1], 10);
        const tipo = parseInt(args[2], 10);
        const fechaDesde = args[3];
        const fechaHasta = args[4];
        
        if (!pv || !tipo || !fechaDesde || !fechaHasta) {
          console.error('Error: Faltan argumentos');
          console.error('Uso: arca-cli facturacion <punto_venta> <tipo_comprobante> <fecha_desde> <fecha_hasta>');
          console.error('Formato de fecha: YYYY-MM-DD');
          process.exit(1);
        }
        
        console.log(`Calculando facturación desde ${fechaDesde} hasta ${fechaHasta}...`);
        console.log(`Punto de venta: ${pv}, Tipo: ${tipo}`);
        console.log('');
        
        const afip = await initAfip();
        const resumen = await calcularFacturacionPeriodo(afip, pv, tipo, fechaDesde, fechaHasta);
        
        console.log('═══════════════════════════════════════════════════════════════');
        console.log('                    RESUMEN DE FACTURACIÓN');
        console.log('═══════════════════════════════════════════════════════════════');
        console.log('');
        console.log(`  Período: ${fechaDesde} al ${fechaHasta}`);
        console.log(`  Comprobantes emitidos: ${formatearNumero(resumen.cantidadComprobantes)}`);
        console.log('');
        console.log(`  💰 Total Facturado: ${formatearMoneda(resumen.totalFacturado)}`);
        console.log(`  📊 Total Neto:      ${formatearMoneda(resumen.totalNeto)}`);
        console.log(`  📈 Total IVA:       ${formatearMoneda(resumen.totalIVA)}`);
        console.log('');
        console.log('═══════════════════════════════════════════════════════════════');
        
        if (resumen.comprobantes.length > 0) {
          console.log('');
          console.log('Detalle de comprobantes:');
          console.log('');
          console.log('Número     Fecha       Cliente              Total');
          console.log('---------- ----------- -------------------- -----------');
          
          resumen.comprobantes.forEach(c => {
            const num = c.numero.toString().padStart(10);
            const fec = c.fecha.padEnd(11);
            const cli = c.cliente.padEnd(20);
            const tot = formatearMoneda(c.total).padStart(11);
            console.log(`${num} ${fec} ${cli} ${tot}`);
          });
        }
        break;
      }

      case 'constatar': {
        const pv = parseInt(args[1], 10);
        const tipo = parseInt(args[2], 10);
        const nro = parseInt(args[3], 10);
        const fecha = args[4];
        const importe = parseFloat(args[5]) / 100;
        const cae = args[6];
        const docReceptor = args[7];
        
        if (!pv || !tipo || !nro || !fecha || !importe || !cae || !docReceptor) {
          console.error('Error: Faltan argumentos');
          console.error('Uso: arca-cli constatar <pv> <tipo> <nro> <fecha> <importe_cents> <cae> <doc_receptor>');
          console.error('  fecha: YYYYMMDD');
          console.error('  importe_cents: importe en centavos (ej: 12100 para $121.00)');
          process.exit(1);
        }
        
        const afip = await initAfip();
        const resultado = await constatarComprobante(
          afip, pv, tipo, nro, fecha, importe, cae, docReceptor
        );
        
        console.log('Resultado de constatación:');
        console.log(JSON.stringify(resultado, null, 2));
        break;
      }

      case 'emitir': {
        const pv = parseInt(args[1], 10);
        const tipo = parseInt(args[2], 10);
        const concepto = parseInt(args[3], 10);
        const importe = parseFloat(args[4]);
        const descripcion = args[5] || 'Servicios profesionales';
        
        if (!pv || !tipo || !concepto || !importe) {
          console.error('Error: Faltan argumentos');
          console.error('Uso: arca-cli emitir <punto_venta> <tipo> <concepto> <importe> [descripcion]');
          console.error('');
          console.error('Tipos de comprobante:');
          console.error('  1 = Factura A');
          console.error('  6 = Factura B');
          console.error('  11 = Factura C');
          console.error('');
          console.error('Conceptos:');
          console.error('  1 = Productos');
          console.error('  2 = Servicios');
          console.error('  3 = Productos y Servicios');
          console.error('');
          console.error('Ejemplo:');
          console.error('  arca-cli emitir 3 11 2 1500 "Desarrollo web"');
          process.exit(1);
        }
        
        // For "consumidor final", use docTipo 99 and docNro 0
        const docTipo = tipo === 11 ? 99 : 80; // 99 = Consumidor Final (only for Factura C)
        const docNro = tipo === 11 ? 0 : 0;    // 0 for consumidor final
        
        console.log('Creando factura...');
        console.log(`  Punto de venta: ${pv}`);
        console.log(`  Tipo: ${tipo === 11 ? 'Factura C' : tipo}`);
        console.log(`  Concepto: ${concepto === 1 ? 'Productos' : concepto === 2 ? 'Servicios' : 'Productos y Servicios'}`);
        console.log(`  Importe total: $${importe.toFixed(2)}`);
        console.log(`  Descripción: ${descripcion}`);
        console.log('');
        
        const afip = await initAfip();
        
        // For Factura C, no IVA calculation - price is total (IVA included in monotributo)
        const isFacturaC = tipo === 11;
        const precioUnitario = isFacturaC ? importe : importe / 1.21;
        
        const result = await createInvoice(afip, {
          puntoVenta: pv,
          tipoComprobante: tipo,
          concepto,
          docTipo,
          docNro,
          items: [{
            descripcion,
            cantidad: 1,
            precioUnitario
          }]
        });
        
        console.log(formatInvoiceForDisplay(result, {
          puntoVenta: pv,
          tipoComprobante: tipo,
          concepto,
          docTipo,
          docNro,
          items: [{
            descripcion,
            cantidad: 1,
            precioUnitario
          }]
        }));
        break;
      }

      default: {
        console.error(`Comando desconocido: ${command}`);
        showHelp();
        process.exit(1);
      }
    }
  } catch (error: any) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

main();
