import fs from 'fs';
import path from 'path';
import os from 'os';

export const ARCA_DIR = path.join(os.homedir(), '.arca');

export interface ArcaConfig {
  CUIT: number;
  companyName: string;
  certName: string;
  cert: string;
  key: string;
  access_token: string;
  production: boolean;
  puntosVenta: number[];
}

export interface ArcaSetupConfig {
  CUIT: number;
  companyName: string;
  certName: string;
  production: boolean;
}

export function ensureArcaDir(): void {
  if (!fs.existsSync(ARCA_DIR)) {
    fs.mkdirSync(ARCA_DIR, { mode: 0o700 });
  }
}

export function loadSetupConfig(): ArcaSetupConfig | null {
  try {
    const configPath = path.join(ARCA_DIR, 'config.json');
    if (!fs.existsSync(configPath)) return null;
    
    const data = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    return {
      CUIT: data.CUIT,
      companyName: data.companyName,
      certName: data.certName,
      production: data.production ?? true
    };
  } catch {
    return null;
  }
}

export function saveSetupConfig(config: ArcaSetupConfig): void {
  ensureArcaDir();
  const configPath = path.join(ARCA_DIR, 'config.json');
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), { mode: 0o600 });
}

export function loadFullConfig(): ArcaConfig {
  ensureArcaDir();
  
  try {
    const setup = loadSetupConfig();
    if (!setup) {
      throw new Error('Configuración no encontrada. Ejecutá: npm run setup');
    }
    
    const certPath = path.join(ARCA_DIR, 'arca.crt');
    const keyPath = path.join(ARCA_DIR, 'arca.key');
    const tokenPath = path.join(ARCA_DIR, 'afipsdk_access_token.txt');
    const pvPath = path.join(ARCA_DIR, 'puntos_de_venta.txt');
    
    if (!fs.existsSync(certPath)) {
      throw new Error('Certificado no encontrado. Ejecutá: npm run setup');
    }
    if (!fs.existsSync(keyPath)) {
      throw new Error('Clave privada no encontrada. Ejecutá: npm run setup');
    }
    if (!fs.existsSync(tokenPath)) {
      throw new Error('Access token no encontrado. Ejecutá: npm run setup');
    }
    
    const cert = fs.readFileSync(certPath, 'utf8');
    const key = fs.readFileSync(keyPath, 'utf8');
    const access_token = fs.readFileSync(tokenPath, 'utf8').trim();
    
    let puntosVenta: number[] = [];
    if (fs.existsSync(pvPath)) {
      const pvContent = fs.readFileSync(pvPath, 'utf8');
      puntosVenta = pvContent
        .split('\n')
        .map(l => l.trim())
        .filter(l => l)
        .map(n => parseInt(n, 10))
        .filter(n => !isNaN(n));
    }
    
    return {
      CUIT: setup.CUIT,
      companyName: setup.companyName,
      certName: setup.certName,
      cert,
      key,
      access_token,
      production: setup.production,
      puntosVenta
    };
  } catch (error: any) {
    console.error('❌ Error cargando configuración:');
    console.error(error.message);
    console.error('');
    console.error('Asegurate de haber ejecutado: npm run setup');
    process.exit(1);
  }
}

export function saveAccessToken(token: string): void {
  ensureArcaDir();
  const tokenPath = path.join(ARCA_DIR, 'afipsdk_access_token.txt');
  fs.writeFileSync(tokenPath, token.trim(), { mode: 0o600 });
}

export function savePuntosVenta(puntos: number[]): void {
  ensureArcaDir();
  const pvPath = path.join(ARCA_DIR, 'puntos_de_venta.txt');
  const content = puntos.map(n => n.toString().padStart(5, '0')).join('\n') + '\n';
  fs.writeFileSync(pvPath, content, { mode: 0o644 });
}
