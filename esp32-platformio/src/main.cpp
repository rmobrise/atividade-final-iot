#include <Arduino.h>
#include "AdafruitIO_WiFi.h"
#include "secrets.h"

// Pinos do circuito
const int LED_PIN = 14;
const int BOTAO_PIN = 27;
const int LDR_PIN = 34;

// Conexão com o Adafruit IO
AdafruitIO_WiFi io(IO_USERNAME, IO_KEY, WIFI_SSID, WIFI_PASS);
AdafruitIO_Feed *feedEstadoLed = io.feed("estadoled");
AdafruitIO_Feed *feedLuminosidade = io.feed("luminosidade");
AdafruitIO_Feed *feedModoAutomatico = io.feed("modoautomatico");
AdafruitIO_Feed *feedLimiteLuz = io.feed("limiteluz");

// Estado compartilhado do LED
bool estadoLed = false;
bool modoAutomatico = false;
int limiteLuz = 50;

// Controle de debounce do botão
int ultimaLeituraBotao = HIGH;
int estadoBotaoEstavel = HIGH;
unsigned long ultimaMudancaBotao = 0;
const unsigned long TEMPO_DEBOUNCE = 50;

// Controle do envio periódico do LDR
unsigned long ultimoEnvioLdr = 0;
const unsigned long INTERVALO_LDR = 3000;
int luminosidadeAnterior = -1;

// Histerese para evitar oscilação perto do limite
int hysteresis = 5;

// Protótipos das funções
void handleEstadoLed(AdafruitIO_Data *data);
void handleModoAutomatico(AdafruitIO_Data *data);
void handleLimiteLuz(AdafruitIO_Data *data);
void atualizarLed();
void publicarEstadoLed();
void verificarBotao();
int lerLuminosidadePercentual();

void setup()
{
    Serial.begin(115200);

    pinMode(LED_PIN, OUTPUT);
    digitalWrite(LED_PIN, LOW);
    pinMode(BOTAO_PIN, INPUT_PULLUP);

    // ADC de 12 bits: valores de 0 a 4095
    analogReadResolution(12);
    pinMode(LDR_PIN, INPUT);

    // Registra as callbacks que recebe comandos remotos
    feedEstadoLed->onMessage(handleEstadoLed);
    feedModoAutomatico->onMessage(handleModoAutomatico);
    feedLimiteLuz->onMessage(handleLimiteLuz);

    Serial.println("Conectando ao Adafruit IO...");
    io.connect();

    while (io.status() < AIO_CONNECTED)
    {
        Serial.print(".");
        delay(500);
    }

    Serial.println();
    Serial.println(io.statusText());

    // Recupera o último estado armazenado no feed
    feedEstadoLed->get();
    feedModoAutomatico->get();
    feedLimiteLuz->get();
}

void loop()
{
    // Mantém a comunicação ativa e processa mensagens
    io.run();
    verificarBotao();

    // Realiza uma nova leitura a cada 3 segundos
    if (millis() - ultimoEnvioLdr >= INTERVALO_LDR)
    {
        ultimoEnvioLdr = millis();
        int luminosidadeAtual = lerLuminosidadePercentual();

        Serial.print("Luminosidade: ");
        Serial.print(luminosidadeAtual);
        Serial.println("%");

        // Publica somente quando o valor se alterar
        if (luminosidadeAtual != luminosidadeAnterior)
        {
            if (feedLuminosidade->save(luminosidadeAtual))
            {
                luminosidadeAnterior = luminosidadeAtual;
            }
        }
    }

    // Lógica do modo automático - publica estado do LED quando mudar
    if (modoAutomatico) {
      int limiteLigado = limiteLuz - hysteresis;
      int limiteDesligado = limiteLuz + hysteresis;
      bool deveriaLigar = luminosidadeAnterior < limiteLigado;
      bool deveriaDesligar = luminosidadeAnterior >= limiteDesligado;

      if (deveriaLigar && !estadoLed) {
        estadoLed = true;
        atualizarLed();
        publicarEstadoLed();
      } else if (deveriaDesligar && estadoLed) {
        estadoLed = false;
        atualizarLed();
        publicarEstadoLed();
      }
    }
}

// Callback: recebe um comando publicado no feed estadoled
void handleEstadoLed(AdafruitIO_Data *data)
{
    String valorRecebido = data->toString();
    valorRecebido.trim();
    valorRecebido.toLowerCase();

    if (valorRecebido == "true")
    {
        estadoLed = true;
    }
    else if (valorRecebido == "false")
    {
        estadoLed = false;
    }
    else
    {
        Serial.println("Valor recebido não reconhecido.");
        return;
    }

    // Se estiver em modo automático, ignora o comando sem alterar o estado atual
    if (modoAutomatico) {
        Serial.println("Comando manual ignorado: modo automático ativo");
        return;
    }

    // Atualiza o LED sem publicar novamente o comando recebido
    atualizarLed();
    Serial.print("Estado recebido: ");
    Serial.println(valorRecebido);
}

// Callback: recebe um comando publicado no feed modoautomatico
void handleModoAutomatico(AdafruitIO_Data *data)
{
    String valorRecebido = data->toString();
    valorRecebido.trim();
    valorRecebido.toLowerCase();

    if (valorRecebido == "true")
    {
        modoAutomatico = true;
        Serial.println("Modo automático ativado");
    }
    else if (valorRecebido == "false")
    {
        modoAutomatico = false;
        Serial.println("Modo manual retomado");
    }

    // Quando mudar o modo, resetar a última leitura para evitar estado inconsistente
    luminosidadeAnterior = -1;
}

// Callback: recebe um comando publicado no feed limiteluz
void handleLimiteLuz(AdafruitIO_Data *data)
{
    String valorRecebido = data->toString();
    valorRecebido.trim();

    if (valorRecebido.length() > 0) {
        limiteLuz = constrain(valorRecebido.toInt(), 0, 100);
        Serial.print("Limite de luz atualizado: ");
        Serial.println(limiteLuz);
    }
}

void atualizarLed()
{
    digitalWrite(LED_PIN, estadoLed ? HIGH : LOW);
}

void publicarEstadoLed()
{
    // String evita o warning de conversão de literal para char*
    String valor = estadoLed ? "true" : "false";

    if (feedEstadoLed->save(valor))
    {
        Serial.print("Estado enviado: ");
        Serial.println(valor);
    }
    else
    {
        Serial.println("Não foi possível publicar o estado.");
    }
}

void verificarBotao()
{
    int leituraAtual = digitalRead(BOTAO_PIN);

    // Registra o instante em que a leitura se alterou
    if (leituraAtual != ultimaLeituraBotao)
    {
        ultimaMudancaBotao = millis();
        ultimaLeituraBotao = leituraAtual;
    }

    // Aceita apenas alterações estáveis por 50 ms
    if (millis() - ultimaMudancaBotao >= TEMPO_DEBOUNCE)
    {
        if (leituraAtual != estadoBotaoEstavel)
        {
            estadoBotaoEstavel = leituraAtual;

            // INPUT_PULLUP: LOW indica pressionamento
            if (estadoBotaoEstavel == LOW)
            {
                // Apenas altera estado se não estiver em modo automático
                if (!modoAutomatico) {
                    estadoLed = !estadoLed;
                    atualizarLed();
                    publicarEstadoLed();
                } else {
                    Serial.println("Comando manual ignorado: modo automático ativo");
                }
            }
        }
    }
}

int lerLuminosidadePercentual()
{
    // Lê o sinal analógico do divisor de tensão
    int leitura = analogRead(LDR_PIN);

    // Converte a escala do ADC para 0 a 100
    int percentual = map(leitura, 0, 4095, 0, 100);
    return constrain(percentual, 0, 100);
}