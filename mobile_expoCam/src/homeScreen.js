import React, { useEffect, useRef, useState } from "react";
import { View, Text, Button, Switch } from "react-native";
import { useNavigation } from "@react-navigation/native";
import api from "./axios/axios";

const HomeScreen = () => {
  const navigation = useNavigation();
  const [stateLED, setStateLED] = useState({ value: null });
  const [luminosidade, setLuminosidade] = useState(null);
  const [automaticMode, setAutomaticMode] = useState(false);
  const [limiteLuz, setLimiteLuz] = useState(50);
  const [mensagem, setMensagem] = useState("Sincronizando...");
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);

  // Consulta os dois feeds sem sobrepor requisições
  async function atualizarDados() {
    if (ocupado.current) return;
    ocupado.current = true;

    try {
      const resultados = await Promise.allSettled([
        api.getLED(),
        api.getLuminosidade(),
        api.getModoAutomatico(),
        api.getLimiteLuz(),
      ]);

      const [resultadoLED, resultadoLDR, resultadoModo, resultadoLimite] = resultados;

      if (resultadoLED.status === "fulfilled") {
        const valorLED = String(resultadoLED.value.data.value).trim().toLowerCase();
        if (valorLED === "true" || valorLED === "false") {
          setStateLED({ value: valorLED === "true" });
        }
      }

      if (resultadoLDR.status === "fulfilled") {
        const valorLDR = Number(resultadoLDR.value.data.value);
        if (Number.isFinite(valorLDR) && valorLDR >= 0 && valorLDR <= 100) {
          setLuminosidade(valorLDR);
        }
      }

      if (resultadoModo.status === "fulfilled") {
        const valorModo = String(resultadoModo.value.data.value).trim().toLowerCase();
        if (valorModo === "true" || valorModo === "false") {
          setAutomaticMode(valorModo === "true");
        }
      }

      if (resultadoLimite.status === "fulfilled") {
        const valorLimite = Number(resultadoLimite.value.data.value);
        if (Number.isFinite(valorLimite) && valorLimite >= 0 && valorLimite <= 100) {
          setLimiteLuz(valorLimite);
        }
      }

      setMensagem("Dados sincronizados");
    } catch (error) {
      setMensagem("Não foi possível consultar os feeds.");
    } finally {
      ocupado.current = false;
    }
  }

  // Consulta imediatamente e depois a cada 3 segundos
  useEffect(() => {
    atualizarDados();
    const intervalo = setInterval(atualizarDados, 3000);
    return () => clearInterval(intervalo);
  }, []);

  // Publica um novo comando apenas quando o usuário toca no botão
  async function ledToggle() {
    if (ocupado.current || automaticMode || stateLED.value === null) return;
    ocupado.current = true;
    setEnviando(true);
    const novoEstado = !stateLED.value;

    try {
      await api.toggleLED({ value: String(novoEstado) });
      setStateLED({ value: novoEstado });
      setMensagem("Comando enviado");
    } catch (error) {
      setMensagem("Não foi possível enviar o comando.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  // Alterna o modo automático
  async function toggleModoAutomatico() {
    if (ocupado.current) return;
    ocupado.current = true;
    setEnviando(true);
    const novoModo = !automaticMode;

    try {
      await api.publicarModoAutomatico(novoModo);
      setAutomaticMode(novoModo);
      setMensagem(novoModo ? "Modo automático ativado" : "Modo manual retomado");
    } catch (error) {
      setMensagem("Não foi possível alterar o modo.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <Text style={{ fontSize: 24, marginBottom: 20 }}>
        Controle de Luminosidade
      </Text>

      <Switch
        title="Modo Automático"
        value={automaticMode}
        onValueChange={toggleModoAutomatico}
        trackColor={{ false: "red", true: "green" }}
      />

      <Text>{automaticMode ? "Modo automático ativo" : "Modo manual"}</Text>

      {/* Mensagem quando comandos estão bloqueados */}
      {automaticMode && (
        <Text style={{ color: "red", marginTop: 10, marginBottom: 10 }}>
          Comandos manuais bloqueados no modo automático
        </Text>
      )}

      {/* Botões para ajustar o limite de luz */}
      <View style={{ flexDirection: "row", marginTop: 8, alignItems: "center" }}>
        <Button
          title="-10"
          onPress={async () => {
            const novoLimite = Math.max(0, limiteLuz - 10);
            setLimiteLuz(novoLimite);
            await api.publicarLimiteLuz(novoLimite);
          }}
        />
        <Text style={{ marginHorizontal: 12 }}>Limite: {limiteLuz}%</Text>
        <Button
          title="+10"
          onPress={async () => {
            const novoLimite = Math.min(100, limiteLuz + 10);
            setLimiteLuz(novoLimite);
            await api.publicarLimiteLuz(novoLimite);
          }}
        />
      </View>

      {/* Botões de LED desabilitados em modo automático */}
      <View style={{ flexDirection: "row", marginTop: 20, alignItems: "center" }}>
        <Button
          title={automaticMode ? "Modo automático ativo" : "Ligar LED"}
          onPress={automaticMode ? null : ledToggle}
          disabled={automaticMode || enviando || stateLED.value === null}
          color="#164E82"
        />
        <Button
          title={automaticMode ? "Modo automático ativo" : "Desligar LED"}
          onPress={automaticMode ? null : () => ledToggle(false)}
          disabled={automaticMode || enviando || stateLED.value === null}
          color="#164E82"
        />
      </View>

      <Button
        title="Ver Câmera"
        onPress={() => navigation.navigate("Cam")}
        color="blue"
      />
    </View>
  );
};

export default HomeScreen;