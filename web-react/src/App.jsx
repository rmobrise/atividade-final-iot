import { useEffect, useRef, useState } from "react";
import api from "./api/adafruitApi";
import "./App.css";

function App() {
  const [estadoLed, setEstadoLed] = useState(null);
  const [luminosidade, setLuminosidade] = useState(null);
  const [modoAutomatico, setModoAutomatico] = useState(false);
  const [limiteLuz, setLimiteLuz] = useState(50);
  const [mensagem, setMensagem] = useState("Sincronizando...");
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);

  async function atualizarDados() {
    if (ocupado.current) return;
    ocupado.current = true;

    try {
      const [respostaLED, respostaLDR, respostaModo, respostaLimite] = await Promise.all([
        api.getLED(),
        api.getLuminosidade(),
        api.getModoAutomatico(),
        api.getLimiteLuz(),
      ]);
      const valorLED = String(respostaLED.data.value).trim().toLowerCase();
      const valorLDR = Number(respostaLDR.data.value);
      const valorModo = String(respostaModo.data.value).trim().toLowerCase();
      const valorLimite = Number(respostaLimite.data.value);

      if (valorLED === "true" || valorLED === "false") {
        setEstadoLed(valorLED === "true");
      }
      if (Number.isFinite(valorLDR) && valorLDR >= 0 && valorLDR <= 100) {
        setLuminosidade(valorLDR);
      }
      if (valorModo === "true" || valorModo === "false") {
        setModoAutomatico(valorModo === "true");
      }
      if (Number.isFinite(valorLimite) && valorLimite >= 0 && valorLimite <= 100) {
        setLimiteLuz(valorLimite);
      }
      setMensagem("Dados sincronizados");
    } catch (error) {
      setMensagem("Não foi possível consultar os feeds.");
    } finally {
      ocupado.current = false;
    }
  }

  useEffect(() => {
    atualizarDados();
    const intervalo = setInterval(atualizarDados, 3000);
    return () => clearInterval(intervalo);
  }, []);

  async function alternarLed() {
    if (ocupado.current || estadoLed === null) return;
    ocupado.current = true;
    setEnviando(true);
    const novoEstado = !estadoLed;

    try {
      await api.toggleLED({ value: String(novoEstado) });
      setEstadoLed(novoEstado);
      setMensagem("Comando enviado");
    } catch (error) {
      setMensagem("Não foi possível enviar o comando.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  async function toggleModoAutomatico() {
    if (ocupado.current) return;
    ocupado.current = true;
    setEnviando(true);
    const novoModo = !modoAutomatico;

    try {
      await api.publicarModoAutomatico(novoModo);
      setModoAutomatico(novoModo);
      setMensagem(novoModo ? "Modo automático ativado" : "Modo manual retomado");
    } catch (error) {
      setMensagem("Não foi possível alterar o modo.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  function handleAjusteLimite(valor) {
    setLimiteLuz(valor);
    api.publicarLimiteLuz(valor).catch(() => {
      // Ignorar erros de publicação aqui, apenas atualizar o UI
    });
  }

  return (
    <>
      <a className="atalho" href="#conteudo">Ir para o conteúdo principal</a>

      <header className="topo">
        <h1>Controle de iluminação IoT</h1>
        <p>Controle do LED e monitoramento da luminosidade.</p>
      </header>

      <main id="conteudo" className="conteudo" tabIndex={-1}>
        <section className="card" aria-labelledby="secao-led">
          <h2 id="secao-led">Controle do LED</h2>

          {/* A mudança de estado pode ser anunciada pelo leitor de tela */}
          <p role="status" aria-live="polite">
            Estado atual: <strong>{estadoLed === null ? "Aguardando leitura" : estadoLed ? "Ligado" : "Desligado"}</strong>
          </p>

          {/* Rótulo fixo, com estado pressionado indicado pelo aria-pressed */}
          <button
            type="button"
            onClick={alternarLed}
            aria-pressed={estadoLed === true}
            disabled={enviando || estadoLed === null || modoAutomatico}
            className="botao-principal"
          >
            {modoAutomatico ? "Modo Automático" : "Alternar LED"}
          </button>
          <p>{modoAutomatico ? "Modo automático ativo: comandos manuais indisponíveis." : estadoLed ? "Pressione para desligar." : "Pressione para ligar."}</p>
        </section>

        <section className="card" aria-labelledby="secao-ldr">
          <h2 id="secao-ldr">Luminosidade</h2>
          <p>
            Valor atual: <strong>{luminosidade === null ? "Aguardando leitura" : `${luminosidade}%`}</strong>
          </p>
          <p>
            Ambiente: <strong>{luminosidade === null ? "Não identificado" : luminosidade < 30 ? "Escuro" : "Claro"}</strong>
          </p>
        </section>

        {/* DESAFIO FINAL: Controle do modo automático e limite de luz */}
        <section className="card" aria-labelledby="secao-modo">
          <h2 id="secao-modo">Modo Automático</h2>
          <p>
            {modoAutomatico ? "Modo automático ativo" : "Modo manual"}
          </p>
          <p>
            Limite de luminosidade: <strong>{limiteLuz}</strong>
          </p>
          <input
            type="range"
            min="0"
            max="100"
            value={limiteLuz}
            onChange={(e) => handleAjusteLimite(parseInt(e.target.value))}
            style={{ width: '100%', margin: '8px 0' }}
            aria-label="Limite de luminosidade (0 a 100)"
          />
          {modoAutomatico && (
            <p style={{ color: 'red', margin: '8px 0' }}>
              Comandos manuais bloqueados no modo automático
            </p>
          )}
          <button
            type="button"
            onClick={toggleModoAutomatico}
            disabled={enviando}
            aria-pressed={modoAutomatico}
            className="botao-principal"
          >
            {modoAutomatico ? "Retomar modo manual" : "Ativar modo automático"}
          </button>
        </section>

        <p className="mensagem" role="status" aria-live="polite">{mensagem}</p>
      </main>
    </>
  );
}

export default App;