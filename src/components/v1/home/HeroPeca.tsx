"use client";

// Topo da home da versão 1 (proposta de 01/12/2026). A Gio gostou da v1, mas
// achou que faltava uma apresentação no topo, e a foto dela vestindo o Top
// Maya incomodava. Agora o topo apresenta a marca em duas linhas (o mesmo
// texto do hero "Ponto a ponto": "100% artesanal · Belém · PA" e "Bordado à
// mão, um a um.") e, ao lado, o Top Maya feito das próprias miçangas em 3D,
// flutuando: balança pouco e devagar, sobe e desce, e a pessoa gira um pouco
// com o dedo ou o mouse (e ela volta de frente).
//
// A cena é a mesma do hero antigo (hero3d/Cena e o motor), parada na peça
// montada. Só baixa com WebGL e sem pedido de menos movimento; sem isso, ou se
// a cena falhar, fica a foto do Top Maya no manequim.

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { Component, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { criarPonte, type Ponte } from "@/components/home/hero3d/ponte";
import { BOTAO_PRINCIPAL } from "@/components/v3/estrutura/estilo";
import s from "./heroPeca.module.css";

const Cena = dynamic(() => import("@/components/home/hero3d/Cena"), { ssr: false, loading: () => null });

/**
 * As miçangas saem da foto de frente do manequim (top-maya-4.jpg, por
 * scripts/gerar-pontos-maya-frente.mjs). A do hero antigo vinha da foto de
 * lado e, de frente, deixava a peça torta (Leo, 01/12/2026).
 */
const ARQUIVO_MICANGAS = "/3d/top-maya-frente.bin";

/** A mesma foto de frente, para quem fica sem 3D. */
const FOTO_ESTATICA = "/colecao/top-maya-4.jpg";

/**
 * A peça de miçangas é um relevo tirado de uma foto: girada demais, parece
 * deformada. Por isso o balanço é curto (cerca de 10 graus para cada lado,
 * ida e volta em 8 s), o arraste da pessoa vai no máximo a cerca de 30 graus
 * e volta sozinho.
 */
const BALANCO = 0.17;
const PERIODO = 8;
const GIRO_MAXIMO = 0.55;
/** O motor vira a peça montada 0,3 rad de lado; aqui ela volta para a frente. */
const DE_FRENTE = 0.3;

// ------------------------------------------------------------ 3D ou foto

type Modo = "3d" | "estatico";

let modoGuardado: Modo | null = null;

function detectarModo(): Modo {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "estatico";
  const conexao = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conexao?.saveData) return "estatico";
  try {
    const teste = document.createElement("canvas");
    const gl = teste.getContext("webgl2") ?? teste.getContext("webgl");
    if (!gl) return "estatico";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    return "estatico";
  }
  return "3d";
}

function assinarModo(avisar: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mudou = () => {
    modoGuardado = null;
    avisar();
  };
  mq.addEventListener("change", mudou);
  return () => mq.removeEventListener("change", mudou);
}

const lerModo = () => (modoGuardado ??= detectarModo());

const CONSULTA_COMPACTO = "(max-width: 767.98px), (pointer: coarse)";
const lerCompacto = () => window.matchMedia(CONSULTA_COMPACTO).matches;
function assinarCompacto(avisar: () => void) {
  const mq = window.matchMedia(CONSULTA_COMPACTO);
  mq.addEventListener("change", avisar);
  return () => mq.removeEventListener("change", avisar);
}
const modoDoServidor = (): Modo => "3d";

/** Se a cena quebrar (WebGL perdido, arquivo que não chega), fica a foto. */
class Guarda extends Component<{ aoFalhar: () => void; children: ReactNode }, { erro: boolean }> {
  state = { erro: false };
  static getDerivedStateFromError() {
    return { erro: true };
  }
  componentDidCatch() {
    this.props.aoFalhar();
  }
  render() {
    return this.state.erro ? null : this.props.children;
  }
}

// ------------------------------------------------------------ o palco

type Palco = { pronta: () => void; desligar: () => void };

// Tudo que mexe a cada quadro fica fora do React (como no estúdio 3D da v3):
// medidas, arraste, ponteiro, o balanço e a pausa quando o topo sai da tela.
function ligarPalco(palco: HTMLElement, ponte: Ponte): Palco {
  let arrastando: { id: number; x: number } | null = null;
  let giroDaPessoa = 0;
  let quadro = 0;
  let ultimo = 0;
  let inicio = 0;
  let pronta = false;
  let naTela = true;

  function medir() {
    const r = palco.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    ponte.tela = { w, h };
    // A peça ocupa a moldura como a foto do manequim ocuparia (cover). A
    // moldura fica menor que o palco para a peça inteira caber, com folga
    // embaixo para as franjas e em cima para as alças.
    ponte.moldura = { x: w * 0.11, y: h * 0.07, w: w * 0.78, h: h * 0.8 };
    ponte.compacto = w < 520;
    ponte.pedir();
  }

  // O balanço anda a 30 quadros por segundo e só com o topo na tela.
  function passo(agora: number) {
    quadro = requestAnimationFrame(passo);
    if (agora - ultimo < 33) return;
    ultimo = agora;
    const t = (agora - inicio) / 1000;
    // Solto o dedo, o giro da pessoa volta devagar para a frente.
    if (!arrastando) giroDaPessoa *= 0.93;
    ponte.arraste = DE_FRENTE + giroDaPessoa + BALANCO * Math.sin((t * 2 * Math.PI) / PERIODO);
    ponte.pedir();
  }

  function andar() {
    if (!pronta || !naTela || quadro) return;
    quadro = requestAnimationFrame(passo);
  }

  function parar() {
    if (quadro) cancelAnimationFrame(quadro);
    quadro = 0;
  }

  const aoApertar = (e: PointerEvent) => {
    arrastando = { id: e.pointerId, x: e.clientX };
    try {
      palco.setPointerCapture(e.pointerId);
    } catch {
      // o ponteiro já soltou
    }
  };

  const aoMover = (e: PointerEvent) => {
    const r = palco.getBoundingClientRect();
    ponte.ponteiro.x = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    ponte.ponteiro.y = -(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1);
    ponte.ponteiro.ativo = true;
    if (arrastando && arrastando.id === e.pointerId) {
      const dx = e.clientX - arrastando.x;
      arrastando.x = e.clientX;
      giroDaPessoa = Math.max(-GIRO_MAXIMO, Math.min(GIRO_MAXIMO, giroDaPessoa + (dx / Math.max(280, r.width)) * Math.PI));
    }
    ponte.pedir();
  };

  const aoSoltar = () => {
    arrastando = null;
  };

  const aoSair = () => {
    ponte.ponteiro.ativo = false;
    ponte.pedir();
  };

  palco.addEventListener("pointerdown", aoApertar);
  palco.addEventListener("pointermove", aoMover);
  palco.addEventListener("pointerup", aoSoltar);
  palco.addEventListener("pointercancel", aoSoltar);
  palco.addEventListener("pointerleave", aoSair);

  medir();
  const medidas = new ResizeObserver(medir);
  medidas.observe(palco);

  const vista = new IntersectionObserver(([e]) => {
    naTela = e.isIntersecting;
    ponte.visivel = naTela;
    if (naTela) andar();
    else parar();
  });
  vista.observe(palco);

  return {
    pronta() {
      // A peça já entra montada e com relevo (a abertura do motor fica para
      // trás) e de frente; o palco aparece num fade e o balanço segue sozinho.
      pronta = true;
      inicio = performance.now();
      ponte.p = 0;
      ponte.introInicio = inicio - 10000;
      ponte.arraste = DE_FRENTE;
      ponte.pedir();
      andar();
    },
    desligar() {
      parar();
      medidas.disconnect();
      vista.disconnect();
      palco.removeEventListener("pointerdown", aoApertar);
      palco.removeEventListener("pointermove", aoMover);
      palco.removeEventListener("pointerup", aoSoltar);
      palco.removeEventListener("pointercancel", aoSoltar);
      palco.removeEventListener("pointerleave", aoSair);
      ponte.visivel = false;
    },
  };
}

// ------------------------------------------------------------ componente

export default function HeroPeca() {
  const modoAparelho = useSyncExternalStore(assinarModo, lerModo, modoDoServidor);
  const [falhou, setFalhou] = useState(false);
  const modo: Modo = falhou ? "estatico" : modoAparelho;

  return (
    <section aria-labelledby="hero-titulo" className="overflow-hidden bg-[#EDE7D9] text-[#1B4965]">
      <div className="mx-auto grid max-w-6xl items-center px-5 pt-8 pb-6 md:grid-cols-2 md:gap-10 md:px-10 md:py-12">
        <div className="text-center md:text-left">
          <p className="text-[11px] uppercase leading-4 tracking-[0.16em] text-brand-muted">100% artesanal · Belém · PA</p>
          <h1
            id="hero-titulo"
            className="mt-3 font-[family-name:var(--font-serif)] text-[42px] font-normal leading-[1.02] md:text-[68px]"
          >
            Bordado à mão,
            <br />
            <span className="italic">um a um.</span>
          </h1>
          <div className="mt-8 hidden max-w-[280px] md:block">
            <Link href="/loja" className={BOTAO_PRINCIPAL}>
              Ver a loja
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-2 w-full max-w-[420px] md:mt-0 md:max-w-none">
          {modo === "3d" ? <Peca3D aoFalhar={() => setFalhou(true)} /> : <PecaFoto />}
        </div>

        <div className="mx-auto mt-4 w-full max-w-sm md:hidden">
          <Link href="/loja" className={BOTAO_PRINCIPAL}>
            Ver a loja
          </Link>
        </div>
      </div>
    </section>
  );
}

function Peca3D({ aoFalhar }: { aoFalhar: () => void }) {
  const palcoRef = useRef<HTMLDivElement>(null);
  const controleRef = useRef<Palco | null>(null);
  const [ponte] = useState<Ponte>(criarPonte);
  const [pronta, setPronta] = useState(false);
  // Celular: menos detalhe por miçanga e menos pixels (bateria e calor).
  const compacto = useSyncExternalStore(assinarCompacto, lerCompacto, () => false);

  useEffect(() => {
    const el = palcoRef.current;
    if (!el) return;
    const controle = ligarPalco(el, ponte);
    controleRef.current = controle;
    return () => {
      controleRef.current = null;
      controle.desligar();
    };
  }, [ponte]);

  const aoFicarPronta = useCallback(() => {
    controleRef.current?.pronta();
    setPronta(true);
  }, []);

  return (
    <div className={s.flutua}>
      <div
        ref={palcoRef}
        role="img"
        aria-label="Top Maya em 3D, feito das próprias miçangas; arraste para girar"
        className={`${s.cena} relative aspect-[4/5] w-full cursor-grab select-none touch-pan-y active:cursor-grabbing`}
        data-pronta={pronta}
      >
        <Guarda aoFalhar={aoFalhar}>
          <Suspense fallback={null}>
            <Cena ponte={ponte} compacto={compacto} aoFicarPronta={aoFicarPronta} arquivo={ARQUIVO_MICANGAS} />
          </Suspense>
        </Guarda>
      </div>
    </div>
  );
}

function PecaFoto() {
  return (
    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[4px] bg-[#1B4965]/5">
      <Image
        src={FOTO_ESTATICA}
        alt="Top Maya, bordado à mão com mais de 2.500 miçangas"
        fill
        priority
        sizes="(min-width: 768px) 50vw, 100vw"
        className="object-cover object-[50%_45%]"
      />
    </div>
  );
}
