import axios from "axios";

const api = axios.create({
  baseURL: "/adafruit/",
  timeout: 10000,
  headers: {
    accept: "application/json",
    "Content-Type": "application/json",
  },
});

const adafruitApi = {
  toggleLED: (stateLED) => api.post("estadoled/data", stateLED),
  getLED: () => api.get("estadoled/data/last"),
  getLuminosidade: () => api.get("luminosidade/data/last"),
  // DESAFIO FINAL - feeds novos
  getModoAutomatico: () => api.get("modoautomatico/data/last"),
  publicarModoAutomatico: (ativo) => api.post("modoautomatico/data", { value: ativo ? "true" : "false" }),
  getLimiteLuz: () => api.get("limiteluz/data/last"),
  publicarLimiteLuz: (valor) => api.post("limiteluz/data", { value: valor }),
};

export default adafruitApi;