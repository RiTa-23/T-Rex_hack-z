#include <Arduino.h>
#include "M5Capsule.h"
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#include <string.h>

constexpr uint8_t inputPin = 3;
constexpr uint8_t ledPin = 15;
constexpr unsigned long ledDurationMs = 100;
constexpr uint8_t powerHoldPin = 46;
constexpr uint8_t triangleId = 3;
constexpr uint8_t wifiChannel = 1;
constexpr unsigned long contactQuietMs = 70;
const uint8_t broadcastMac[] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};

TaskHandle_t senderTask = nullptr;
bool ledActive = false;
unsigned long ledStartMs = 0;

void IRAM_ATTR onContactRise() {
    static bool hasEdge = false;
    static TickType_t lastEdge = 0;
    const TickType_t now = xTaskGetTickCountFromISR();
    // 接点が細かく断続する間は、最後の立ち上がりから待ち直す。
    const bool repeatedEdge = hasEdge && now - lastEdge < pdMS_TO_TICKS(contactQuietMs);
    hasEdge = true;
    lastEdge = now;
    if (repeatedEdge) {
        return;
    }
    BaseType_t taskWoken = pdFALSE;
    vTaskNotifyGiveFromISR(senderTask, &taskWoken);
    if (taskWoken == pdTRUE) {
        portYIELD_FROM_ISR();
    }
}

void setup() {
    // バッテリー駆動時に CAPSULE の電源を保持する
    pinMode(powerHoldPin, OUTPUT);
    digitalWrite(powerHoldPin, HIGH);

    Serial.begin(115200);
    auto cfg = M5.config();
    cfg.internal_imu = false;
    cfg.internal_mic = false;
    cfg.internal_spk = false;
    M5Capsule.begin(cfg);

    pinMode(inputPin, INPUT);  // 外付けプルダウン抵抗を使用
    pinMode(ledPin, OUTPUT);
    digitalWrite(ledPin, LOW);

    if (!WiFi.mode(WIFI_STA) ||
        esp_wifi_set_channel(wifiChannel, WIFI_SECOND_CHAN_NONE) != ESP_OK ||
        esp_now_init() != ESP_OK) {
        Serial.println("ESP-NOW initialization failed.");
        return;
    }

    esp_now_peer_info_t peer{};
    memcpy(peer.peer_addr, broadcastMac, sizeof(broadcastMac));
    peer.channel = wifiChannel;
    peer.ifidx = WIFI_IF_STA;

    if (esp_now_add_peer(&peer) != ESP_OK) {
        Serial.println("Failed to register ESP-NOW broadcast peer.");
        return;
    }

    senderTask = xTaskGetCurrentTaskHandle();
    attachInterrupt(digitalPinToInterrupt(inputPin), onContactRise, RISING);
}

void loop() {
    const uint32_t pending = ulTaskNotifyTake(pdFALSE, pdMS_TO_TICKS(5));
    if (ledActive && millis() - ledStartMs >= ledDurationMs) {
        digitalWrite(ledPin, LOW);
        ledActive = false;
    }
    if (pending == 0) {
        return;
    }
    const esp_err_t result = esp_now_send(broadcastMac, &triangleId, sizeof(triangleId));
    if (result == ESP_OK) {
        digitalWrite(ledPin, HIGH);
        ledStartMs = millis();
        ledActive = true;
        Serial.println("TRIANGLE GPIO3 HIGH: ESP-NOW event 3 queued.");
    } else {
        Serial.printf("ESP-NOW send error: %d\n", static_cast<int>(result));
    }
}
