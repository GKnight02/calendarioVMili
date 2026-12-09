/**
 * Maneja Edge o Chrome sin ventana por el protocolo de DevTools (CDP), con el WebSocket de Node.
 * Sin dependencias: los clics, teclas y arrastres son eventos reales del navegador.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const RUTAS = [
  process.env.NAVEGADOR,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean) as string[];

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Pendiente = { ok: (v: any) => void; mal: (e: Error) => void; metodo: string };

export class Navegador {
  private ws!: WebSocket;
  private n = 0;
  private pendientes = new Map<number, Pendiente>();
  private oyentes: ((m: { method: string; params: any; sessionId?: string }) => void)[] = [];
  private constructor(
    private proceso: ChildProcess,
    private carpeta: string,
  ) {}

  static async abrir(): Promise<Navegador> {
    const exe = RUTAS.find((r) => existsSync(r));
    if (!exe) throw new Error('No encontré Edge ni Chrome. Pon su ruta en la variable NAVEGADOR.');
    const carpeta = mkdtempSync(join(tmpdir(), 'calendario-e2e-'));
    const proceso = spawn(
      exe,
      [
        '--headless=new',
        '--remote-debugging-port=0',
        `--user-data-dir=${carpeta}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--mute-audio',
        '--autoplay-policy=no-user-gesture-required',
        '--disable-extensions',
        'about:blank',
      ],
      { stdio: 'ignore' },
    );
    const archivo = join(carpeta, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !existsSync(archivo); i++) await espera(100);
    const [puerto, ruta] = readFileSync(archivo, 'utf8').trim().split('\n');
    const nav = new Navegador(proceso, carpeta);
    nav.ws = new WebSocket(`ws://127.0.0.1:${puerto}${ruta}`);
    await new Promise((ok, mal) => {
      nav.ws.onopen = ok;
      nav.ws.onerror = mal;
    });
    nav.ws.onmessage = (e) => {
      const m = JSON.parse(String(e.data));
      if (m.id !== undefined) {
        const p = nav.pendientes.get(m.id);
        nav.pendientes.delete(m.id);
        if (m.error) p?.mal(new Error(`${p.metodo}: ${m.error.message}`));
        else p?.ok(m.result);
      } else nav.oyentes.forEach((f) => f(m));
    };
    return nav;
  }

  enviar(metodo: string, params: object = {}, sessionId?: string): Promise<any> {
    const id = ++this.n;
    this.ws.send(JSON.stringify({ id, method: metodo, params, sessionId }));
    return new Promise((ok, mal) => this.pendientes.set(id, { ok, mal, metodo }));
  }

  escuchar(f: (m: { method: string; params: any; sessionId?: string }) => void) {
    this.oyentes.push(f);
  }

  async pestana(ancho: number, alto: number, movil: boolean): Promise<Pagina> {
    const { targetId } = await this.enviar('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await this.enviar('Target.attachToTarget', { targetId, flatten: true });
    const p = new Pagina(this, sessionId);
    await p.cdp('Page.enable');
    await p.cdp('Runtime.enable');
    await p.cdp('Log.enable');
    await p.cdp('Network.enable');
    await p.cdp('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: movil ? 2 : 1, mobile: movil });
    this.escuchar((m) => m.sessionId === sessionId && p.alEvento(m.method, m.params));
    return p;
  }

  async cerrar() {
    try {
      await this.enviar('Browser.close');
    } catch {
      /* ya cerrado */
    }
    this.proceso.kill();
    await espera(300);
    try {
      rmSync(this.carpeta, { recursive: true, force: true });
    } catch {
      /* Windows a veces tarda en soltar la carpeta */
    }
  }
}

type Punto = { x: number; y: number };

export class Pagina {
  /** Errores de la página: excepciones, console.error y respuestas 5xx. */
  errores: string[] = [];
  constructor(
    private nav: Navegador,
    private sesion: string,
  ) {}

  cdp(metodo: string, params: object = {}) {
    return this.nav.enviar(metodo, params, this.sesion);
  }

  alEvento(metodo: string, p: any) {
    if (metodo === 'Runtime.exceptionThrown') this.errores.push(`excepción: ${p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text}`);
    if (metodo === 'Runtime.consoleAPICalled' && p.type === 'error')
      this.errores.push(`console.error: ${p.args?.map((a: any) => a.value ?? a.description).join(' ')}`);
    if (metodo === 'Log.entryAdded' && p.entry.level === 'error' && !/favicon/.test(p.entry.url ?? ''))
      this.errores.push(`log: ${p.entry.text} ${p.entry.url ?? ''}`);
    if (metodo === 'Network.responseReceived' && p.response.status >= 500) this.errores.push(`HTTP ${p.response.status} ${p.response.url}`);
  }

  async ir(url: string) {
    await this.cdp('Page.navigate', { url });
    await this.esperar('document.readyState === "complete"', 15000, 'cargar la página');
  }

  /** Evalúa JS en la página y devuelve el valor (espera promesas). */
  async js<T = any>(expresion: string): Promise<T> {
    const r = await this.cdp('Runtime.evaluate', { expression: expresion, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`JS: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}\n${expresion.slice(0, 200)}`);
    return r.result.value as T;
  }

  /** Espera hasta que la expresión sea verdadera. */
  async esperar(expresion: string, ms = 8000, que = expresion): Promise<any> {
    const fin = Date.now() + ms;
    let ultimo: unknown;
    while (Date.now() < fin) {
      try {
        ultimo = await this.js(`(() => { const v = (${expresion}); return v instanceof Node ? true : v; })()`);
        if (ultimo) return ultimo;
      } catch (e) {
        ultimo = e;
      }
      await espera(80);
    }
    throw new Error(`Se agotó el tiempo esperando: ${que} (último: ${String(ultimo)})`);
  }

  pausa(ms: number) {
    return espera(ms);
  }

  /**
   * Centro (en px de la ventana) del elemento que devuelve la expresión; lo trae a la vista
   * y espera a que deje de moverse (las entradas animadas corren los botones unos píxeles).
   */
  async centro(elemento: string): Promise<Punto> {
    const medir = () =>
      this.js<Punto | null>(`(() => {
      const el = ${elemento};
      if (!el) return null;
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    let p = await medir();
    for (let i = 0; i < 25 && p; i++) {
      await espera(60);
      const q = await medir();
      if (q && Math.abs(q.x - p.x) < 0.5 && Math.abs(q.y - p.y) < 0.5) break;
      p = q;
    }
    if (!p) throw new Error(`No encontré el elemento: ${elemento}`);
    return p;
  }

  /** Centros de varios elementos medidos de una vez (primero centra `vista` en la pantalla, sin moverla después). */
  async centros(elementos: string[], vista = elementos[0]): Promise<Punto[]> {
    const ps = await this.js<(Punto | null)[]>(`(() => {
      (${vista})?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      return [${elementos.join(',')}].map((el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
    })()`);
    ps.forEach((p, i) => {
      if (!p) throw new Error(`No encontré el elemento: ${elementos[i]}`);
    });
    return ps as Punto[];
  }

  /** Punto dentro del elemento, en fracciones de su ancho y alto (0..1). */
  async puntoEn(elemento: string, fx: number, fy: number): Promise<Punto> {
    const p = await this.js<Punto | null>(`(() => {
      const el = ${elemento};
      if (!el) return null;
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width * ${fx}, y: r.top + r.height * ${fy} };
    })()`);
    if (!p) throw new Error(`No encontré el elemento: ${elemento}`);
    return p;
  }

  async raton(tipo: 'mousePressed' | 'mouseReleased' | 'mouseMoved', p: Punto, apretado = false) {
    await this.cdp('Input.dispatchMouseEvent', {
      type: tipo,
      x: p.x,
      y: p.y,
      button: tipo === 'mouseMoved' && !apretado ? 'none' : 'left',
      buttons: apretado || tipo === 'mousePressed' ? 1 : 0,
      clickCount: tipo === 'mouseMoved' ? 0 : 1,
      pointerType: 'mouse',
    });
  }

  async clicEn(p: Punto) {
    await this.raton('mouseMoved', p);
    await this.raton('mousePressed', p);
    await this.raton('mouseReleased', p);
  }

  /** Clic real en el centro del elemento. */
  async clic(elemento: string) {
    await this.clicEn(await this.centro(elemento));
  }

  /** Clic en el botón (o elemento) visible cuyo texto coincide. */
  async clicTexto(texto: string | RegExp, selector = 'button') {
    const re = typeof texto === 'string' ? `/^\\s*${escapar(texto)}\\s*$/i` : String(texto);
    await this.esperar(`!!${botonCon(selector, re)} && !${botonCon(selector, re)}.disabled`, 8000, `botón "${texto}"`);
    await this.clic(botonCon(selector, re));
  }

  /** Arrastra con el botón apretado pasando por los puntos. */
  async arrastrar(puntos: Punto[], pasosEntre = 4, ms = 12) {
    await this.raton('mouseMoved', puntos[0]);
    await this.raton('mousePressed', puntos[0]);
    for (let i = 1; i < puntos.length; i++) {
      const a = puntos[i - 1];
      const b = puntos[i];
      for (let k = 1; k <= pasosEntre; k++) {
        await this.raton('mouseMoved', { x: a.x + ((b.x - a.x) * k) / pasosEntre, y: a.y + ((b.y - a.y) * k) / pasosEntre }, true);
        if (ms) await espera(ms);
      }
    }
    await this.raton('mouseReleased', puntos[puntos.length - 1]);
  }

  async escribir(texto: string) {
    await this.cdp('Input.insertText', { text: texto });
  }

  async tecla(key: string) {
    const codigos: Record<string, [string, number]> = {
      ArrowUp: ['ArrowUp', 38],
      ArrowDown: ['ArrowDown', 40],
      ArrowLeft: ['ArrowLeft', 37],
      ArrowRight: ['ArrowRight', 39],
      Enter: ['Enter', 13],
    };
    const [code, vk] = codigos[key] ?? [`Key${key.toUpperCase()}`, key.toUpperCase().charCodeAt(0)];
    const base = { key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
    await this.cdp('Input.dispatchKeyEvent', { type: key.length === 1 ? 'keyDown' : 'rawKeyDown', ...base, text: key.length === 1 ? key : undefined });
    await this.cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  }

  async captura(archivo: string) {
    const { data } = await this.cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    mkdirSync(join(archivo, '..'), { recursive: true });
    writeFileSync(archivo, Buffer.from(data, 'base64'));
  }

  /** Texto visible de la página (para buscar mensajes). */
  texto(): Promise<string> {
    return this.js('document.body.innerText');
  }
}

export function escapar(t: string) {
  return t.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

/** Expresión JS: el primer elemento visible del selector cuyo texto cumple la regex. */
export function botonCon(selector: string, regex: string) {
  return `[...document.querySelectorAll(${JSON.stringify(selector)})].find((b) => ${regex}.test(b.innerText.trim()) && b.getClientRects().length)`;
}
