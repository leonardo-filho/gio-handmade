import Link from "next/link";
import Card from "@/components/v3/Card";
import { BOTAO_PRINCIPAL } from "@/components/v3/estrutura/estilo";
import { produtos, type Produto } from "@/data/produtos";

// Peças da home (proposta de 01/12/2026): logo abaixo do topo, uma grade só
// de fotos com modelo, no fundo cinza claro do estúdio, como nas lojas que a
// Gio usa de referência (ALOE, Sinaptica e AL.TER). São as peças da coleção
// Solaris, as únicas fotografadas assim; as fotos do Top Maya vestido são da
// própria Gio e ficam fora da home. Celular: 2 colunas; computador: 3.
// A ordem alterna peças claras e escuras.
const ESCOLHA = [
  "solaris-top-perla",
  "solaris-top-aurora",
  "solaris-top-solaris",
  "solaris-top-noir",
  "solaris-top-lumina",
  "solaris-headpiece-lumina",
];

const porId = new Map(produtos.map((p) => [p.id, p]));

const PECAS: Produto[] = ESCOLHA.flatMap((id) => {
  const p = porId.get(id);
  return p ? [p] : [];
});

export default function Pecas() {
  if (PECAS.length === 0) return null;

  return (
    <section aria-label="Peças" className="px-4 pt-6 pb-14 md:px-8 md:pt-10">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-5">
        {PECAS.map((p) => (
          <Card key={p.id} produto={p} />
        ))}
      </div>
      <div className="mx-auto mt-10 max-w-sm">
        <Link href="/loja" className={BOTAO_PRINCIPAL}>
          Ver todas as peças
        </Link>
      </div>
    </section>
  );
}
