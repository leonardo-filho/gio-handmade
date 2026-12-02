import Header from "@/components/Header";
import Footer from "@/components/Footer";
import WhatsAppButton from "@/components/WhatsAppButton";
import HeroPeca from "@/components/v1/home/HeroPeca";
import Pecas from "@/components/v1/home/Pecas";

// Home da versão 1, "Vitrine" (proposta de 01/12/2026): o topo apresenta a
// marca com o Top Maya em 3D flutuando e, logo abaixo, as peças com modelo e
// o botão para a loja. Saíram a foto de campanha, pronta entrega, as quatro
// portas de categoria, o bordado de perto e o texto de quem faz.
export default function Home() {
  return (
    <>
      <Header />
      <main className="bg-[#EDE7D9] text-[#1B4965]">
        <HeroPeca />
        <Pecas />
      </main>
      <Footer />
      <WhatsAppButton />
    </>
  );
}
