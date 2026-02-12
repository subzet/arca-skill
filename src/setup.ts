import readline from 'readline';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { 
  ARCA_DIR, 
  ensureArcaDir, 
  saveSetupConfig, 
  saveAccessToken,
  loadSetupConfig 
} from './config.js';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function ask(question: string): Promise<string> {
  return new Promise(resolve => {
    rl.question(question, answer => resolve(answer.trim()));
  });
}

function askYN(question: string): Promise<boolean> {
  return new Promise(resolve => {
    rl.question(`${question} (s/n): `, answer => {
      resolve(answer.trim().toLowerCase() === 's');
    });
  });
}

function validateCUIT(cuit: string): boolean {
  const clean = cuit.replace(/-/g, '');
  if (!/^\d{11}$/.test(clean)) return false;
  
  const base = clean.slice(0, 10);
  const check = parseInt(clean.slice(10), 10);
  const multipliers = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(base[i], 10) * multipliers[i];
  }
  
  const remainder = sum % 11;
  const expected = remainder === 0 ? 0 : remainder === 1 ? 9 : 11 - remainder;
  
  return check === expected;
}

async function setup() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║          ARCA Invoicing - Configuración Inicial            ║');
  console.log('╚════════════════════════════════════════════════════════════╝');
  console.log('');
  
  ensureArcaDir();
  
  // Check if already configured
  const existing = loadSetupConfig();
  if (existing) {
    console.log(`ℹ️  Configuración existente encontrada:`);
    console.log(`   CUIT: ${existing.CUIT}`);
    console.log(`   Empresa: ${existing.companyName}`);
    console.log(`   Certificado: ${existing.certName}`);
    console.log(`   Ambiente: ${existing.production ? 'PRODUCCIÓN' : 'HOMOLOGACIÓN'}`);
    console.log('');
    
    const reconfigure = await askYN('¿Querés reconfigurar?');
    if (!reconfigure) {
      console.log('');
      console.log('✅ Configuración actual mantenida.');
      rl.close();
      return;
    }
    console.log('');
  }
  
  // 1. Ask for environment
  console.log('--- 1. Ambiente ---');
  const useProd = await askYN('¿Usar ambiente de PRODUCCIÓN? (s=producción, n=homologación/testing)');
  console.log(`   → Ambiente: ${useProd ? 'PRODUCCIÓN' : 'HOMOLOGACIÓN'}`);
  console.log('');
  
  // 2. Ask for CUIT
  console.log('--- 2. Datos del Contribuyente ---');
  let cuit: string;
  while (true) {
    cuit = await ask('Ingresá tu CUIT (11 dígitos, sin guiones): ');
    if (validateCUIT(cuit)) break;
    console.log('❌ CUIT inválido. Verificá el número.');
  }
  console.log(`   → CUIT: ${cuit}`);
  
  // 3. Ask for company name
  const companyName = await ask('Nombre de la empresa/razón social: ');
  console.log(`   → Empresa: ${companyName}`);
  
  // 4. Ask for certificate name
  const defaultCertName = 'arca-cli';
  const certNameInput = await ask(`Nombre para el certificado [${defaultCertName}]: `);
  const certName = certNameInput || defaultCertName;
  console.log(`   → Certificado: ${certName}`);
  console.log('');
  
  // 5. Generate key and CSR
  console.log('--- 3. Generando clave y CSR ---');
  
  const keyPath = path.join(ARCA_DIR, 'arca.key');
  const csrPath = path.join(ARCA_DIR, 'arca.csr');
  
  try {
    // Check if key already exists
    if (fs.existsSync(keyPath)) {
      const overwrite = await askYN('Ya existe una clave privada. ¿Sobreescribir?');
      if (!overwrite) {
        console.log('   → Manteniendo clave existente.');
      } else {
        console.log('   → Generando nueva clave privada (2048 bits)...');
        execSync(`openssl genrsa -out "${keyPath}" 2048`, { stdio: 'ignore' });
        fs.chmodSync(keyPath, 0o600);
        console.log('   ✅ Clave privada generada.');
      }
    } else {
      console.log('   → Generando clave privada (2048 bits)...');
      execSync(`openssl genrsa -out "${keyPath}" 2048`, { stdio: 'ignore' });
      fs.chmodSync(keyPath, 0o600);
      console.log('   ✅ Clave privada generada.');
    }
    
    // Generate CSR
    console.log('   → Generando CSR...');
    const subj = `/CN=${certName}/serialNumber=CUIT ${cuit}`;
    execSync(
      `openssl req -new -key "${keyPath}" -out "${csrPath}" -subj "${subj}"`,
      { stdio: 'ignore' }
    );
    console.log('   ✅ CSR generado.');
    
  } catch (error: any) {
    console.error('❌ Error generando clave/CSR:', error.message);
    rl.close();
    process.exit(1);
  }
  
  // 6. Save configuration
  console.log('');
  console.log('--- 4. Guardando configuración ---');
  
  saveSetupConfig({
    CUIT: parseInt(cuit, 10),
    companyName,
    certName,
    production: useProd
  });
  
  // Save CUIT to separate file for convenience
  fs.writeFileSync(path.join(ARCA_DIR, 'cuit.txt'), cuit, { mode: 0o644 });
  
  console.log('   ✅ Configuración guardada.');
  console.log('');
  
  // 7. Ask for access token
  console.log('--- 5. Access Token de Afip SDK ---');
  console.log('   Para obtener tu token gratuito:');
  console.log('   1. Andá a https://app.afipsdk.com');
  console.log('   2. Creá una cuenta gratuita');
  console.log('   3. Generá un access token');
  console.log('');
  
  const hasToken = await askYN('¿Ya tenés tu access token?');
  if (hasToken) {
    const token = await ask('Pegá tu access token: ');
    saveAccessToken(token);
    console.log('   ✅ Access token guardado.');
  } else {
    console.log('   ℹ️  Podés agregar el token después ejecutando: npm run setup');
  }
  
  console.log('');
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║              CONFIGURACIÓN COMPLETADA                      ║');
  console.log('╚════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log('Archivos generados en ~/.arca/:');
  console.log('  - arca.key        (clave privada)');
  console.log('  - arca.csr        (certificate signing request)');
  console.log('  - cuit.txt        (tu CUIT)');
  console.log('  - config.json     (configuración general)');
  if (fs.existsSync(path.join(ARCA_DIR, 'afipsdk_access_token.txt'))) {
    console.log('  - afipsdk_access_token.txt');
  }
  console.log('');
  console.log('Próximos pasos:');
  console.log('  1. Subí el CSR a https://portal.arca.gob.ar/');
  console.log('     (Administrador de Certificados Digitales)');
  console.log('  2. Descargá el certificado y guardalo como ~/.arca/arca.crt');
  console.log('  3. Autorizá el web service "Factura Electrónica"');
  console.log('  4. Creá un punto de venta habilitado para facturación');
  console.log('');
  console.log('Para verificar la configuración: npm run test-auth');
  console.log('');
  
  rl.close();
}

setup().catch(console.error);
